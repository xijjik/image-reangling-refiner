<script lang="ts">
  import { onMount, onDestroy } from "svelte";
  import * as THREE from "three";
  import { OrbitControls } from "three/addons/controls/OrbitControls.js";
  import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
  import { ViewportGizmo } from "three-viewport-gizmo";
  import { cameraState } from "./cameraStore.svelte";

  let canvas: HTMLCanvasElement;
  let renderer: THREE.WebGLRenderer;
  let scene: THREE.Scene;
  let camera: THREE.PerspectiveCamera;
  let controls: OrbitControls;
  let gizmo: ViewportGizmo;
  let isUpdatingFromOrbit = false;

  $effect(() => {
    // Read properties so Svelte tracks them
    const currentAzimuth = cameraState.azimuth;
    const currentElevation = cameraState.elevation;
    const currentDistance = cameraState.distance;

    // Only update if changes came from outside (not from OrbitControls dragging)
    if (camera && controls && !isUpdatingFromOrbit) {
      const azRad = THREE.MathUtils.degToRad(currentAzimuth);
      const elRad = THREE.MathUtils.degToRad(currentElevation);

      // Map 0, 1, 2 to roughly 2.5, 5.0, 7.5 in 3D scene
      const mappedDist = 2.5 + currentDistance * 2.5;

      // Spherical to Cartesian
      const x = mappedDist * Math.cos(elRad) * Math.sin(azRad);
      const y = mappedDist * Math.sin(elRad);
      const z = mappedDist * Math.cos(elRad) * Math.cos(azRad);

      camera.position.set(x, y, z);
      camera.lookAt(controls.target);
      controls.update();
    }
  });

  onMount(() => {
    // 1. Setup Scene
    scene = new THREE.Scene();
    scene.background = new THREE.Color("#1f2937"); // tailwind gray-800

    // 2. Setup Camera
    const aspect = canvas.clientWidth / canvas.clientHeight;
    camera = new THREE.PerspectiveCamera(45, aspect, 0.1, 100);

    // 3. Setup Renderer
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
    renderer.setSize(canvas.clientWidth, canvas.clientHeight);
    renderer.setPixelRatio(window.devicePixelRatio);

    // 4. Lights
    const ambientLight = new THREE.AmbientLight(0xffffff, 0.6);
    scene.add(ambientLight);

    const dirLight = new THREE.DirectionalLight(0xffffff, 0.8);
    dirLight.position.set(5, 10, 5);
    scene.add(dirLight);

    // 5. Grid Helpers
    const gridHelper = new THREE.GridHelper(10, 10, "#374151", "#374151");
    scene.add(gridHelper);

    // 6. Load Target Object
    const loader = new GLTFLoader();
    loader.load(
      "/figure.glb",
      (gltf) => {
        const model = gltf.scene;

        // Auto-scale model to fit within 2 units
        const box = new THREE.Box3().setFromObject(model);
        const size = box.getSize(new THREE.Vector3());
        const maxDim = Math.max(size.x, size.y, size.z);
        if (maxDim > 0) {
          const scale = 2 / maxDim;
          model.scale.setScalar(scale);
        }

        // Center the model
        const scaledBox = new THREE.Box3().setFromObject(model);
        const center = scaledBox.getCenter(new THREE.Vector3());
        model.position.sub(center);
        model.rotateY(1.5 * Math.PI);

        scene.add(model);
      },
      undefined,
      (error) => {
        console.error("An error happened while loading the model:", error);
      },
    );

    // Initial position from store
    const azRad = THREE.MathUtils.degToRad(cameraState.azimuth);
    const elRad = THREE.MathUtils.degToRad(cameraState.elevation);
    const mappedDist = 2.5 + cameraState.distance * 2.5;
    const x = mappedDist * Math.cos(elRad) * Math.sin(azRad);
    const y = mappedDist * Math.sin(elRad);
    const z = mappedDist * Math.cos(elRad) * Math.cos(azRad);
    camera.position.set(x, y, z);
    camera.lookAt(0, 0, 0);

    // 7. Setup Controls & Gizmo
    controls = new OrbitControls(camera, renderer.domElement);
    controls.enablePan = false; // keep centered on object
    controls.enableZoom = false; // Zoom is handled strictly by the slider options

    // Listen for changes
    controls.addEventListener("change", () => {
      // Mark flag so $effect doesn't overwrite
      isUpdatingFromOrbit = true;

      // Distance remains controlled by slider, only extract angles

      // Extract angles
      const dir = new THREE.Vector3()
        .subVectors(camera.position, controls.target)
        .normalize();

      const elRad = Math.asin(dir.y);
      cameraState.elevation = THREE.MathUtils.radToDeg(elRad);

      let azRad = Math.atan2(dir.x, dir.z);
      let azDeg = THREE.MathUtils.radToDeg(azRad);
      if (azDeg < 0) azDeg += 360;
      cameraState.azimuth = azDeg;

      // Unflag at end of JS cycle
      setTimeout(() => {
        isUpdatingFromOrbit = false;
      }, 0);
    });

    // three-viewport-gizmo defaults
    gizmo = new ViewportGizmo(camera, renderer);
    gizmo.attachControls(controls);

    // 8. Animation Loop
    let animationFrameId: number;
    const animate = () => {
      animationFrameId = requestAnimationFrame(animate);
      renderer.render(scene, camera);
      gizmo.render(); // draw gizmo over top
    };
    animate();

    // 9. Resize handler
    const handleResize = () => {
      if (!canvas || !renderer || !camera) return;
      const width = canvas.clientWidth;
      const height = canvas.clientHeight;

      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();

      if (gizmo.update) gizmo.update();
    };

    window.addEventListener("resize", handleResize);

    return () => {
      window.removeEventListener("resize", handleResize);
      cancelAnimationFrame(animationFrameId);

      if (gizmo.dispose) gizmo.dispose();
      controls.dispose();
      renderer.dispose();
      scene.clear();
    };
  });
</script>

<div
  class="w-full h-full min-h-100 rounded-xl overflow-hidden border border-slate-700 shadow-2xl relative bg-slate-800"
>
  <canvas bind:this={canvas} class="w-full h-full block touch-none outline-none"
  ></canvas>

  <div
    class="absolute bottom-4 left-4 bg-slate-900/80 backdrop-blur-md px-4 py-2 rounded-lg text-xs font-mono text-slate-300 border border-slate-700 shadow-lg pointer-events-none"
  >
    <div>Azimuth: {cameraState.azimuth.toFixed(1)}°</div>
    <div>Elevation: {cameraState.elevation.toFixed(1)}°</div>
    <div>Distance Option: {cameraState.distance}</div>
  </div>
</div>
