<script lang="ts">
  import { enhance } from "$app/forms";
  import CameraViewportOrbit from "$lib/CameraViewportOrbit.svelte";
  import { cameraState } from "$lib/cameraStore.svelte";
  import {
    Upload,
    Camera,
    Settings2,
    Image as ImageIcon,
    Sparkles,
    Loader2,
    ArrowRight,
    Download,
  } from "lucide-svelte";

  let { form } = $props(); // Form result populated by SvelteKit actions
  let loading = $state(false);
  let loadingFinal = $state(false);

  // State
  let showAdditionalPrompt = $state(false);
  let angleImage: string | null = $state(null);
  let finalImage: string | null = $state(null);
  let nanobananaPrompt = $state("");
  let additionalPrompt = $state("");
  let imageFile: File | null = $state(null);
  let imageUrl: string | null = $state(null);

  let fileInput: HTMLInputElement;

  function handleImageUpload(e: Event) {
    const input = e.target as HTMLInputElement;
    if (input.files && input.files.length > 0) {
      imageFile = input.files[0];
      imageUrl = URL.createObjectURL(imageFile);
    }
  }

  function handleDrop(e: DragEvent) {
    e.preventDefault();
    if (e.dataTransfer && e.dataTransfer.files.length > 0) {
      imageFile = e.dataTransfer.files[0];
      imageUrl = URL.createObjectURL(imageFile);
    }
  }

  function handleDragOver(e: DragEvent) {
    e.preventDefault();
  }

  function clampHorizontal(a: number) {
    const normalized = ((a % 360) + 360) % 360;
    const signed = normalized > 180 ? normalized - 360 : normalized;
    return Math.max(-90, Math.min(90, Math.round(signed)));
  }
</script>

<div
  class="min-h-screen bg-slate-950 text-slate-100 font-sans font-light selection:bg-emerald-500/30"
>
  <!-- Header -->
  <header
    class="border-b border-slate-800/60 bg-slate-900/50 backdrop-blur-md sticky top-0 z-50"
  >
    <div class="max-w-7xl mx-auto px-6 py-4 flex items-center gap-3">
      <div
        class="bg-linear-to-br from-emerald-400 to-cyan-500 p-2 rounded-xl text-slate-950 shadow-lg shadow-emerald-500/20"
      >
        <Camera size={24} strokeWidth={2.5} />
      </div>
      <div>
        <h1 class="text-xl font-semibold tracking-tight text-white">
          AngleCraft
        </h1>
        <p class="text-xs text-slate-400 font-medium">
          Virtual Camera Positioning
        </p>
      </div>
    </div>
  </header>

  <main class="max-w-7xl mx-auto px-6 py-8">
    <div class="grid lg:grid-cols-2 gap-8">
      <!-- Panel 1: Image Upload -->
      <section class="flex flex-col gap-6">
        <div class="flex items-center gap-2">
          <ImageIcon class="text-emerald-400" size={20} />
          <h2 class="text-lg font-medium">Subject Image</h2>
        </div>

        <button
          class="flex-1 min-h-100 border-2 border-dashed rounded-2xl transition-all duration-300 flex items-center justify-center relative overflow-hidden group
                 {imageUrl
            ? 'border-slate-700 bg-slate-900/40'
            : 'border-slate-800 bg-slate-900/20 hover:border-emerald-500/50 hover:bg-slate-900/60'}"
          ondrop={handleDrop}
          ondragover={handleDragOver}
          onclick={() => fileInput.click()}
        >
          {#if imageUrl}
            <img
              src={imageUrl}
              alt="Uploaded Subject"
              class="absolute inset-0 w-full h-full object-contain p-4 transition-transform duration-700 group-hover:scale-[1.02]"
            />
            <!-- Overlay for changing image -->
            <div
              class="absolute inset-0 bg-slate-950/60 opacity-0 group-hover:opacity-100 transition-opacity duration-300 flex items-center justify-center backdrop-blur-sm"
            >
              <div
                class="text-white flex items-center gap-2 font-medium bg-slate-800/80 px-4 py-2 rounded-full border border-slate-700/50 shadow-xl"
              >
                <Upload size={16} /> Change Image
              </div>
            </div>
          {:else}
            <div class="text-center p-8 space-y-4">
              <div
                class="w-16 h-16 bg-slate-800 rounded-full flex items-center justify-center mx-auto text-slate-400 group-hover:text-emerald-400 group-hover:bg-emerald-500/10 transition-colors duration-300"
              >
                <Upload size={28} />
              </div>
              <div>
                <p class="text-slate-200 font-medium">
                  Click to upload or drag & drop
                </p>
                <p class="text-slate-500 text-sm mt-1">
                  PNG, JPG or WEBP (max. 10MB)
                </p>
              </div>
            </div>
          {/if}
          <input
            type="file"
            accept="image/*"
            class="hidden"
            bind:this={fileInput}
            onchange={handleImageUpload}
          />
        </button>
      </section>

      <!-- Panel 2: Camera Controls -->
      <section class="flex flex-col gap-6">
        <div class="flex items-center justify-between">
          <div class="flex items-center gap-2">
            <Settings2 class="text-cyan-400" size={20} />
            <h2 class="text-lg font-medium">Camera Alignment</h2>
          </div>
          <div
            class="px-3 py-1.5 bg-slate-800/80 rounded-full border border-slate-700/80 text-xs font-medium text-emerald-400 shadow-sm backdrop-blur-sm capitalize tracking-wide"
          >
            {cameraState.textDescription}
          </div>
        </div>

        <div
          class="w-full h-100 relative rounded-2xl overflow-hidden ring-1 ring-slate-800 shadow-2xl"
        >
          <CameraViewportOrbit />
        </div>

        <div>
          <form
            method="POST"
            enctype="multipart/form-data"
            action="?/generateAngleImage"
            use:enhance={({ formData, cancel }) => {
              if (!imageFile) {
                alert("Please upload an image!");
                cancel();
                return;
              }

              loading = true;

              formData.set("image", imageFile);
              formData.set(
                "horizontal_angle",
                Math.round(cameraState.azimuth).toString(),
              );
              if (Math.abs(cameraState.elevation) > 60) {
                cameraState.elevation = 60;
              }
              formData.set(
                "vertical_angle",
                Math.round(cameraState.elevation).toString(),
              );
              formData.set(
                "distance",
                Math.round(cameraState.distance).toString(),
              );

              console.log("Submitting Qwen request:", {
                horizontal_angle: cameraState.azimuth,
                vertical_angle: cameraState.elevation,
                distance: cameraState.distance,
              });

              return async ({ result, update }) => {
                console.log("Received angle image response:", result);

                if (result.type === "success") {
                  angleImage = result.data?.image as string;
                } else if (
                  result.type === "error" ||
                  result.type === "failure"
                ) {
                  console.error("Form action failed:", result);
                }

                await update({ reset: false });
                loading = false;
              };
            }}
          >
            <div class="flex flex-col gap-3 mb-6">
              <button
                type="button"
                class="flex items-center gap-2 text-sm text-slate-400 hover:text-emerald-400 font-medium transition-colors w-fit"
                onclick={() => (showAdditionalPrompt = !showAdditionalPrompt)}
              >
                <ArrowRight
                  size={16}
                  class="transition-transform duration-300 {showAdditionalPrompt
                    ? 'rotate-90 text-emerald-400'
                    : ''}"
                />
                Add additional text to the prompt
              </button>

              {#if showAdditionalPrompt}
                <div
                  class="animate-in slide-in-from-top-2 fade-in duration-200"
                >
                  <textarea
                    bind:value={additionalPrompt}
                    placeholder="Enter any specific instructions or requirements here..."
                    class="w-full bg-slate-900/40 border border-slate-700/80 rounded-xl p-4 text-sm text-slate-200 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/50 focus:border-emerald-500/50 transition-all resize-none h-24 shadow-inner"
                  ></textarea>
                </div>
              {/if}
            </div>

            <button
              type="submit"
              disabled={loading}
              class="w-full bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold py-4 rounded-xl shadow-[0_0_20px_rgba(16,185,129,0.2)] transition-all flex justify-center items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed group"
            >
              {#if loading}
                <Loader2 class="animate-spin text-slate-900" size={20} />
                <span>Generating with Qwen...</span>
              {:else}
                <Sparkles
                  class="group-hover:-translate-y-0.5 transition-transform"
                  size={20}
                />
                <span>Generate Angle (Qwen)</span>
              {/if}
            </button>
          </form>
        </div>

        <!-- Sliders Dashboard -->
        <div
          class="bg-slate-900/50 border border-slate-800/80 rounded-2xl p-6 backdrop-blur-xl shadow-xl space-y-8"
        >
          <!-- Azimuth -->
          <div class="space-y-4">
            <div class="flex justify-between items-center">
              <label for="azimuth" class="text-sm font-medium text-slate-300"
                >Azimuth Angle</label
              >
              <span
                class="text-xs font-mono font-medium text-cyan-400 bg-cyan-400/10 px-2 py-1 rounded-md"
                >{cameraState.azimuth.toFixed(0)}°</span
              >
            </div>
            <input
              id="azimuth"
              type="range"
              bind:value={cameraState.azimuth}
              min="0"
              max="360"
              step="1"
              class="w-full accent-cyan-500 cursor-grab active:cursor-grabbing hover:opacity-80 transition-opacity"
            />
            <div
              class="flex justify-between text-[10px] text-slate-500 uppercase tracking-widest font-semibold"
            >
              <span>0° (Front)</span>
              <span>180° (Back)</span>
              <span>360°</span>
            </div>
          </div>

          <!-- Elevation -->
          <div class="space-y-4">
            <div class="flex justify-between items-center">
              <label for="elevation" class="text-sm font-medium text-slate-300"
                >Elevation Angle</label
              >
              <span
                class="text-xs font-mono font-medium text-emerald-400 bg-emerald-400/10 px-2 py-1 rounded-md"
                >{cameraState.elevation.toFixed(0)}°</span
              >
            </div>
            <input
              id="elevation"
              type="range"
              bind:value={cameraState.elevation}
              min="-90"
              max="90"
              step="1"
              class="w-full accent-emerald-500 cursor-grab active:cursor-grabbing hover:opacity-80 transition-opacity"
            />
            <div
              class="flex justify-between text-[10px] text-slate-500 uppercase tracking-widest font-semibold"
            >
              <span>-90° (Bottom)</span>
              <span>0° (Level)</span>
              <span>+90° (Top)</span>
            </div>
          </div>

          <!-- Distance -->
          <div class="space-y-4">
            <div class="flex justify-between items-center">
              <label for="distance" class="text-sm font-medium text-slate-300"
                >Distance / Zoom Level</label
              >
              <span
                class="text-xs font-mono font-medium text-violet-400 bg-violet-400/10 px-2 py-1 rounded-md"
                >{cameraState.distance}</span
              >
            </div>
            <input
              id="distance"
              type="range"
              bind:value={cameraState.distance}
              min="0"
              max="2"
              step="1"
              class="w-full accent-violet-500 cursor-grab active:cursor-grabbing hover:opacity-80 transition-opacity"
            />
            <div
              class="flex justify-between text-[10px] text-slate-500 uppercase tracking-widest font-semibold"
            >
              <span>Close (0)</span>
              <span>Med (1)</span>
              <span>Wide (2)</span>
            </div>
          </div>
        </div>
      </section>
    </div>

    <!-- Qwen Output -->
    {#if angleImage}
      <section
        class="mt-12 space-y-8 animate-in fade-in slide-in-from-bottom-8 duration-700"
      >
        <div class="flex items-center gap-2 justify-center">
          <Sparkles class="text-emerald-400" size={24} />
          <h2 class="text-2xl font-medium">Alternate Angle (Qwen)</h2>
        </div>

        <div class="max-w-4xl mx-auto grid md:grid-cols-2 gap-8 items-start">
          <div
            class="bg-slate-900/40 border border-slate-800 rounded-3xl p-4 shadow-2xl backdrop-blur-sm"
          >
            <div class="relative group rounded-2xl overflow-hidden shadow-inner border border-slate-800">
              <img
                src={angleImage}
                alt="Generated View"
                class="w-full h-auto block"
              />
              <div class="absolute inset-0 bg-slate-950/40 opacity-0 group-hover:opacity-100 transition-opacity duration-300 flex items-center justify-center backdrop-blur-[2px]">
                <a
                  href={angleImage}
                  download="qwen-angle.jpg"
                  class="flex items-center gap-2 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold px-5 py-2.5 rounded-full transition-all hover:scale-105 shadow-[0_0_20px_rgba(16,185,129,0.3)]"
                >
                  <Download size={18} strokeWidth={2.5} />
                  Download
                </a>
              </div>
            </div>
          </div>

          <form
            method="POST"
            action="?/generateFinalImage"
            class="bg-slate-900/50 border border-slate-800/80 rounded-2xl p-6 backdrop-blur-xl shadow-xl flex flex-col gap-4"
            use:enhance={({ formData }) => {
              if (!angleImage) {
                console.error("No angle image available");
                return;
              }
              loadingFinal = true;
              const cleanBase64 = angleImage.replace(
                /^data:image\/\w+;base64,/,
                "",
              );
              formData.set("image", cleanBase64);
              return async ({ result, update }) => {
                if (result.type === "success") {
                  finalImage = result.data?.image as string;
                }
                await update({ reset: false });
                loadingFinal = false;
              };
            }}
          >
            <div>
              <label
                for="nanobananaPrompt"
                class="text-sm font-medium text-slate-300 block mb-2"
                >Instructions for Nanobanana</label
              >
              <textarea
                id="nanobananaPrompt"
                name="prompt"
                bind:value={nanobananaPrompt}
                placeholder="What should nanobanana do with this angle?"
                required
                class="w-full bg-slate-900/40 border border-slate-700/80 rounded-xl p-4 text-sm text-slate-200 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/50 focus:border-emerald-500/50 transition-all resize-none h-32 shadow-inner"
              ></textarea>
            </div>

            <button
              type="submit"
              disabled={loadingFinal}
              class="w-full bg-violet-500 hover:bg-violet-400 text-slate-950 font-semibold py-4 rounded-xl shadow-[0_0_20px_rgba(139,92,246,0.2)] transition-all flex justify-center items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed group"
            >
              {#if loadingFinal}
                <Loader2 class="animate-spin text-slate-900" size={20} />
                <span>Sending to Nanobanana...</span>
              {:else}
                <ArrowRight
                  class="group-hover:-translate-y-0.5 transition-transform"
                  size={20}
                />
                <span>Send to Nanobanana</span>
              {/if}
            </button>
          </form>
        </div>
      </section>
    {/if}

    <!-- Final Result -->
    {#if finalImage}
      <section
        class="mt-12 space-y-6 animate-in fade-in slide-in-from-bottom-8 duration-700 border-t border-slate-800/60 pt-12"
      >
        <div class="flex items-center gap-2 justify-center">
          <Sparkles class="text-violet-400" size={24} />
          <h2 class="text-2xl font-medium">Final Result (Nanobanana)</h2>
        </div>
        <div
          class="max-w-2xl mx-auto bg-slate-900/40 border border-slate-800 rounded-3xl p-4 shadow-2xl backdrop-blur-sm"
        >
          <div class="relative group rounded-2xl overflow-hidden shadow-inner border border-slate-800">
            <img
              src={`data:image/jpeg;base64,${finalImage}`}
              alt="Final Generated Result"
              class="w-full h-auto block"
            />
            <div class="absolute inset-0 bg-slate-950/40 opacity-0 group-hover:opacity-100 transition-opacity duration-300 flex items-center justify-center backdrop-blur-[2px]">
              <a
                href={`data:image/jpeg;base64,${finalImage}`}
                download="nanobanana-result.jpg"
                class="flex items-center gap-2 bg-violet-500 hover:bg-violet-400 text-slate-950 font-semibold px-5 py-2.5 rounded-full transition-all hover:scale-105 shadow-[0_0_20px_rgba(139,92,246,0.3)]"
              >
                <Download size={18} strokeWidth={2.5} />
                Download
              </a>
            </div>
          </div>
        </div>
      </section>
    {/if}
  </main>
</div>
