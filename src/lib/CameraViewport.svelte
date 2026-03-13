<script lang="ts">
  import { onMount, onDestroy } from "svelte";
  import * as THREE from "three";

  let {
    azimuth = 0,
    elevation = 30,
    distance = 5,
  } = $props<{
    azimuth?: number;
    elevation?: number;
    distance?: number;
  }>();

  let canvas: HTMLCanvasElement;
  let renderer: THREE.WebGLRenderer;
  let scene: THREE.Scene;
  let viewerCamera: THREE.PerspectiveCamera;

  // Scene objects that need updating
  let virtualCameraGroup: THREE.Group;
  let virtualCameraMesh: THREE.Mesh;
  let frustumHelper: THREE.CameraHelper;

  $effect(() => {
    // Read reactive properties unconditionally so Svelte 5 tracks them
    // even if virtualCameraGroup is not yet initialized.
    const currentAzimuth = azimuth;
    const currentElevation = elevation;
    const currentDistance = distance;

    // Update virtual camera position when controls change
    if (virtualCameraGroup && scene) {
      const azRad = THREE.MathUtils.degToRad(currentAzimuth);
      const elRad = THREE.MathUtils.degToRad(currentElevation);

      // Calculate spherical position
      const x = currentDistance * Math.cos(elRad) * Math.sin(azRad);
      const y = currentDistance * Math.sin(elRad);
      const z = currentDistance * Math.cos(elRad) * Math.cos(azRad);

      virtualCameraGroup.position.set(x, y, z);
      virtualCameraGroup.lookAt(0, 0, 0);

      // Make sure the child camera's world matrix is updated before the helper uses it
      virtualCameraGroup.updateMatrixWorld(true);

      if (frustumHelper) {
        frustumHelper.update();
      }
    }
  });

  onMount(() => {
    // 1. Setup Scene
    scene = new THREE.Scene();
    scene.background = new THREE.Color("#1f2937"); // tailwind gray-800

    // 2. Setup Viewer Camera (Fixed Isometric-ish view of the setup)
    const aspect = canvas.clientWidth / canvas.clientHeight;
    viewerCamera = new THREE.PerspectiveCamera(45, aspect, 0.1, 100);
    viewerCamera.position.set(10, 8, 10);
    viewerCamera.lookAt(0, 0, 0);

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

    // 5. Grid and Helpers
    const gridHelper = new THREE.GridHelper(10, 10, "#374151", "#374151");
    scene.add(gridHelper);

    // Add axes helper just around the center
    const axesHelper = new THREE.AxesHelper(1);
    scene.add(axesHelper);

    // 6. Center Target Object
    const targetGeo = new THREE.BoxGeometry(1, 1, 1);
    const targetMat = new THREE.MeshStandardMaterial({
      color: "#3b82f6",
      roughness: 0.2,
    });
    const targetMesh = new THREE.Mesh(targetGeo, targetMat);
    scene.add(targetMesh);

    // 7. Virtual Camera Representation
    virtualCameraGroup = new THREE.Group();

    // Make the virtual camera look like a camera box
    const camGeo = new THREE.BoxGeometry(0.4, 0.3, 0.5);
    const camMat = new THREE.MeshStandardMaterial({ color: "#f59e0b" });
    virtualCameraMesh = new THREE.Mesh(camGeo, camMat);
    virtualCameraMesh.rotation.x = Math.PI; // Flip to face the opposite way

    // Lens
    const lensGeo = new THREE.CylinderGeometry(0.15, 0.15, 0.2, 16);
    // Rotate to face forward (-z in threejs local space)
    lensGeo.rotateX(Math.PI / 2);
    const lensMat = new THREE.MeshStandardMaterial({ color: "#000000" });
    const lensMesh = new THREE.Mesh(lensGeo, lensMat);
    lensMesh.position.z = -0.3; // stick out front

    virtualCameraMesh.add(lensMesh);
    virtualCameraGroup.add(virtualCameraMesh);

    // Add Frustum helper to the virtual camera
    const frustumCam = new THREE.PerspectiveCamera(35, 1, 0.1, 3);
    frustumHelper = new THREE.CameraHelper(frustumCam);
    frustumCam.rotateX(Math.PI);

    // change standard color of frustum
    frustumHelper.material.color.setHex(0x10b981); // emerald-500
    virtualCameraGroup.add(frustumCam);
    scene.add(frustumHelper);

    scene.add(virtualCameraGroup);

    // Orbit Path Rings
    const createOrbitRing = (radius: number, color: number) => {
      const ringGeo = new THREE.RingGeometry(radius - 0.05, radius + 0.05, 64);
      ringGeo.rotateX(-Math.PI / 2); // Lay flat on XZ plane
      const ringMat = new THREE.MeshBasicMaterial({
        color,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.3,
      });
      return new THREE.Mesh(ringGeo, ringMat);
    };

    const orbitRingInner = createOrbitRing(2, 0x6b7280);
    const orbitRingOuter = createOrbitRing(10, 0x6b7280);
    scene.add(orbitRingInner);
    scene.add(orbitRingOuter);

    // Force initial placement
    const azRad = THREE.MathUtils.degToRad(azimuth);
    const elRad = THREE.MathUtils.degToRad(elevation);
    const x = distance * Math.cos(elRad) * Math.sin(azRad);
    const y = distance * Math.sin(elRad);
    const z = distance * Math.cos(elRad) * Math.cos(azRad);
    virtualCameraGroup.position.set(x, y, z);
    virtualCameraGroup.lookAt(0, 0, 0);
    frustumHelper.update();

    // 8. Animation Loop
    let animationFrameId: number;
    const animate = () => {
      animationFrameId = requestAnimationFrame(animate);
      renderer.render(scene, viewerCamera);
    };
    animate();

    // 9. Resize handler
    const handleResize = () => {
      if (!canvas || !renderer || !viewerCamera) return;
      const width = canvas.clientWidth;
      const height = canvas.clientHeight;

      renderer.setSize(width, height, false);
      viewerCamera.aspect = width / height;
      viewerCamera.updateProjectionMatrix();
    };

    window.addEventListener("resize", handleResize);

    return () => {
      window.removeEventListener("resize", handleResize);
      cancelAnimationFrame(animationFrameId);

      // Cleanup three.js memory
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
    class="absolute bottom-4 left-4 bg-slate-900/80 backdrop-blur-md px-4 py-2 rounded-lg text-xs font-mono text-slate-300 border border-slate-700 shadow-lg"
  >
    <div>Azimuth: {azimuth.toFixed(1)}°</div>
    <div>Elevation: {elevation.toFixed(1)}°</div>
    <div>Distance: {distance.toFixed(1)}m</div>
  </div>
</div>
