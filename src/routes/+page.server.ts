import { GoogleGenAI } from "@google/genai";
import { GOOGLE_API_KEY, WAVESPEED_API_KEY } from "$env/static/private";
import { fail } from "@sveltejs/kit";
import type { Actions } from "./$types";

const ai = new GoogleGenAI({ 
    apiKey: GOOGLE_API_KEY,
    httpOptions: { apiVersion: "v1beta" }, 
});

export const actions: Actions = {
  generateAngleImage: async ({ request }) => {
    const data = await request.formData();

    const horizontal_angle = Number(data.get("horizontal_angle") ?? 0);
    const vertical_angle = Number(data.get("vertical_angle") ?? 0);
    const distance = Number(data.get("distance") ?? 1);
    const image = data.get("image") as File;

    console.log("Horizontal angle:", horizontal_angle);
    console.log("Vertical angle:", vertical_angle);
    console.log("Distance:", distance);
    console.log("Image:", image);

    if (!image) return fail(400, { error: "No image provided" });

    try {
      const bytes = await image.arrayBuffer();
      const base64 = Buffer.from(bytes).toString("base64");

      const res = await fetch(
        "https://api.wavespeed.ai/api/v3/wavespeed-ai/qwen-image/edit-multiple-angles",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${WAVESPEED_API_KEY}`
          },
          body: JSON.stringify({
            images: [`data:${image.type};base64,${base64}`],
            horizontal_angle,
            vertical_angle,
            distance,
            seed: -1,
            output_format: "jpeg",
            enable_sync_mode: true,
            enable_base64_output: true
          })
        }
      );

      const result = await res.json();

      console.log("Wavespeed result:", result);

      if (!res.ok) {
        console.error(result);
        return fail(500, { error: "Wavespeed generation failed" });
      }

      // Wavespeed returns base64 in outputs if enabled
      const imageData = result.data.outputs?.[0];

      return { success: true, image: imageData };
    } catch (err) {
      console.error(err);
      return fail(500, { error: "Generation failed" });
    }
  },
  generateFinalImage: async ({ request }) => {
    const data = await request.formData();

    const prompt = data.get("prompt") as string;
    const image = data.get("image") as string; // Will be base64 from the frontend directly if they submit the previously generated image

    if (!prompt) return fail(400, { error: "No prompt provided" });
    if (!image) return fail(400, { error: "No image provided" });

    try {
      console.log("Nanobanana prompt:", prompt);

      const response = await ai.models.generateContent({
        model: "gemini-3.1-flash-image-preview",
        config: {
          imageConfig: {
            imageSize: "2K",
            aspectRatio: "16:9"
          }
        },
        contents: [
          {
            role: "user",
            parts: [
              { text: prompt },
              {
                inlineData: {
                  mimeType: "image/jpeg",
                  data: image
                }
              }
            ]
          }
        ]
      });

      const imageData =
        response.candidates?.[0]?.content?.parts?.find(p => p.inlineData)?.inlineData?.data;

      return { success: true, image: imageData };
    } catch (err: any) {
      if (err?.message && typeof err.message === 'string' && err.message.length > 100) {
        console.error({
          ...err,
          name: err.name,
          status: err.status,
          message: err.message.substring(0, 100) + "... (truncated)"
        });
      } else {
        console.error(err);
      }
      return fail(500, { error: "Generation failed" });
    }
  }
};