import { createReadStream, createWriteStream } from "node:fs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join, extname } from "node:path";
import { randomUUID } from "node:crypto";
import { pipeline } from "node:stream/promises";
import { getWorld, listCards, loadSettings } from "@world/server";
import type { FastifyInstance } from "fastify";
import type { AppConfig } from "../config";

type WorldParams = {
  worldId: string;
};

type AssetParams = {
  worldId: string;
  filename: string;
};

type GenerateImageBody = {
  prompt: string;
  negative_prompt?: string;
  provider: "comfyui" | "openai-images";
};

const IMAGE_CONTENT_TYPES: Record<string, string> = {
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".gif": "image/gif",
  ".webp": "image/webp"
};

/** Minimal ComfyUI txt2img workflow. Placeholders: {{prompt}}, {{negative_prompt}}, {{model}}, {{seed}} */
function buildComfyWorkflow(prompt: string, negativePrompt: string, model: string) {
  return {
    "3": {
      class_type: "KSampler",
      inputs: {
        seed: Math.floor(Math.random() * 2 ** 31),
        steps: 20,
        cfg: 7.0,
        sampler_name: "euler",
        scheduler: "normal",
        denoise: 1.0,
        model: ["4", 0],
        positive: ["6", 0],
        negative: ["7", 0],
        latent_image: ["5", 0]
      }
    },
    "4": {
      class_type: "CheckpointLoaderSimple",
      inputs: { ckpt_name: model || "v1-5-pruned-emaonly.safetensors" }
    },
    "5": {
      class_type: "EmptyLatentImage",
      inputs: { width: 512, height: 512, batch_size: 1 }
    },
    "6": {
      class_type: "CLIPTextEncode",
      inputs: { text: prompt, clip: ["4", 1] }
    },
    "7": {
      class_type: "CLIPTextEncode",
      inputs: { text: negativePrompt || "low quality, blurry", clip: ["4", 1] }
    },
    "8": {
      class_type: "VAEDecode",
      inputs: { samples: ["3", 0], vae: ["4", 2] }
    },
    "9": {
      class_type: "SaveImage",
      inputs: { filename_prefix: "worldcreator", images: ["8", 0] }
    }
  };
}

async function pollComfyHistory(
  comfyUrl: string,
  promptId: string,
  maxAttempts = 60
): Promise<{ filename: string; subfolder: string }> {
  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    await new Promise<void>((resolve) => setTimeout(resolve, 1000));

    const response = await fetch(`${comfyUrl}/history/${promptId}`);
    if (!response.ok) continue;

    const history = (await response.json()) as Record<
      string,
      { outputs?: Record<string, { images?: Array<{ filename: string; subfolder: string; type: string }> }> }
    >;

    const entry = history[promptId];
    if (!entry?.outputs) continue;

    for (const output of Object.values(entry.outputs)) {
      const images = output.images;
      if (images && images.length > 0) {
        const img = images[0];
        if (img.type === "output") {
          return { filename: img.filename, subfolder: img.subfolder };
        }
      }
    }
  }

  throw new Error("ComfyUI generation timed out after 60 seconds.");
}

export function registerImageRoutes(app: FastifyInstance, config: AppConfig): void {
  // Upload asset
  app.post<{ Params: WorldParams }>(
    "/api/worlds/:worldId/assets/upload",
    async (request, reply) => {
      const world = await getWorld(config.data_root, request.params.worldId);

      if (!world) {
        return reply.code(404).send({ message: "World not found." });
      }

      const data = await request.file();

      if (!data) {
        return reply.code(400).send({ message: "No file uploaded." });
      }

      const ext = extname(data.filename).toLowerCase() || ".png";

      if (!IMAGE_CONTENT_TYPES[ext]) {
        return reply.code(400).send({ message: "Unsupported image format." });
      }

      const filename = `${randomUUID()}${ext}`;
      const assetsDir = join(world.root_dir, "assets");
      await mkdir(assetsDir, { recursive: true });
      const filePath = join(assetsDir, filename);

      await pipeline(data.file, createWriteStream(filePath));

      const url = `http://127.0.0.1:3001/api/worlds/${request.params.worldId}/assets/${filename}`;
      return reply.code(200).send({ url });
    }
  );

  // Serve asset
  app.get<{ Params: AssetParams }>(
    "/api/worlds/:worldId/assets/:filename",
    async (request, reply) => {
      const world = await getWorld(config.data_root, request.params.worldId);

      if (!world) {
        return reply.code(404).send({ message: "World not found." });
      }

      // Prevent path traversal
      const filename = request.params.filename.replace(/[^a-zA-Z0-9._-]/g, "");
      const filePath = join(world.root_dir, "assets", filename);
      const ext = extname(filename).toLowerCase();
      const contentType = IMAGE_CONTENT_TYPES[ext] ?? "application/octet-stream";

      let fileData: Buffer;
      try {
        fileData = await readFile(filePath);
      } catch {
        return reply.code(404).send({ message: "Asset not found." });
      }

      return reply
        .code(200)
        .header("Content-Type", contentType)
        .send(fileData);
    }
  );

  // Generate image via ComfyUI or OpenAI
  app.post<{ Params: WorldParams; Body: GenerateImageBody }>(
    "/api/worlds/:worldId/images/generate",
    async (request, reply) => {
      const world = await getWorld(config.data_root, request.params.worldId);

      if (!world) {
        return reply.code(404).send({ message: "World not found." });
      }

      const settings = await loadSettings(config.data_root);

      if (!settings) {
        return reply
          .code(400)
          .send({ message: "Configure AI provider settings first." });
      }

      const { prompt, negative_prompt = "", provider } = request.body;

      if (!prompt?.trim()) {
        return reply.code(400).send({ message: "prompt is required." });
      }

      const assetsDir = join(world.root_dir, "assets");
      await mkdir(assetsDir, { recursive: true });
      const filename = `${randomUUID()}.png`;
      const filePath = join(assetsDir, filename);
      const assetUrl = `http://127.0.0.1:3001/api/worlds/${request.params.worldId}/assets/${filename}`;

      if (provider === "comfyui") {
        const comfyUrl = settings.comfyui_url ?? "http://127.0.0.1:8188";
        const workflow = buildComfyWorkflow(prompt, negative_prompt, settings.image_model ?? "");

        const promptResponse = await fetch(`${comfyUrl}/prompt`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ prompt: workflow })
        });

        if (!promptResponse.ok) {
          const text = await promptResponse.text();
          return reply.code(502).send({ message: `ComfyUI error: ${text}` });
        }

        const { prompt_id } = (await promptResponse.json()) as { prompt_id: string };

        const { filename: comfyFilename, subfolder } = await pollComfyHistory(comfyUrl, prompt_id);

        const imageResponse = await fetch(
          `${comfyUrl}/view?filename=${encodeURIComponent(comfyFilename)}&subfolder=${encodeURIComponent(subfolder)}&type=output`
        );

        if (!imageResponse.ok) {
          return reply.code(502).send({ message: "Failed to download ComfyUI output." });
        }

        const imageBuffer = Buffer.from(await imageResponse.arrayBuffer());
        await writeFile(filePath, imageBuffer);

        return reply.code(200).send({ url: assetUrl });
      }

      if (provider === "openai-images") {
        const model = settings.image_model?.trim() || "dall-e-3";
        const imageBaseUrl = settings.image_base_url?.trim() || settings.baseUrl;
        const imageApiKey = settings.image_api_key?.trim() || settings.apiKey;
        const response = await fetch(`${imageBaseUrl.replace(/\/$/, "")}/v1/images/generations`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${imageApiKey}`
          },
          body: JSON.stringify({
            model,
            prompt,
            n: 1,
            response_format: "b64_json"
          })
        });

        if (!response.ok) {
          const text = await response.text();
          return reply.code(502).send({ message: `OpenAI image error: ${text}` });
        }

        const result = (await response.json()) as {
          data: Array<{ b64_json?: string; url?: string }>;
        };

        const imageData = result.data?.[0];

        if (!imageData) {
          return reply.code(502).send({ message: "No image data returned." });
        }

        if (imageData.b64_json) {
          await writeFile(filePath, Buffer.from(imageData.b64_json, "base64"));
        } else if (imageData.url) {
          const imgResponse = await fetch(imageData.url);
          const imgBuffer = Buffer.from(await imgResponse.arrayBuffer());
          await writeFile(filePath, imgBuffer);
        } else {
          return reply.code(502).send({ message: "Unexpected image response format." });
        }

        return reply.code(200).send({ url: assetUrl });
      }

      return reply.code(400).send({ message: `Unknown provider: ${provider}` });
    }
  );

  // Generate image prompt via LLM
  app.post<{ Params: { worldId: string; cardId: string } }>(
    "/api/worlds/:worldId/cards/:cardId/generate-image-prompt",
    async (request, reply) => {
      const world = await getWorld(config.data_root, request.params.worldId);

      if (!world) {
        return reply.code(404).send({ message: "World not found." });
      }

      const settings = await loadSettings(config.data_root);

      if (!settings) {
        return reply.code(400).send({ message: "Configure AI provider settings first." });
      }

      const cards = await listCards(world.root_dir);
      const card = cards.find((c) => c.id === request.params.cardId);

      if (!card) {
        return reply.code(404).send({ message: "Card not found." });
      }

      const fieldLines = Object.entries(card.fields)
        .flatMap(([key, val]) => {
          if (typeof val === "string" && val.trim()) return [`${key}: ${val.trim()}`];
          if (typeof val === "object" && val !== null) {
            return Object.entries(val as Record<string, unknown>)
              .filter(([, v]) => typeof v === "string" && (v as string).trim())
              .map(([k, v]) => `${k}: ${(v as string).trim()}`);
          }
          return [];
        })
        .slice(0, 8);

      const cardDescription = [
        `类型: ${card.type}`,
        `名称: ${card.title}`,
        card.summary ? `简介: ${card.summary}` : null,
        card.tags.length ? `标签: ${card.tags.join(", ")}` : null,
        ...fieldLines
      ]
        .filter(Boolean)
        .join("\n");

      if (settings.provider === "fake") {
        return reply.code(200).send({
          prompt: `${card.title}, ${card.type}, ${card.summary || "fantasy character"}, detailed illustration, high quality`
        });
      }

      const baseUrl = settings.baseUrl.replace(/\/$/, "");
      const llmResponse = await fetch(`${baseUrl}/chat/completions`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${settings.apiKey}`
        },
        body: JSON.stringify({
          model: settings.model,
          messages: [
            {
              role: "system",
              content:
                "你是一个图像生成提示词专家。根据以下世界观卡片信息，生成一段简洁的英文图像生成提示词（适合 Stable Diffusion 或 DALL-E），描述该卡片最具代表性的视觉形象。只输出提示词本身，不要解释。"
            },
            {
              role: "user",
              content: cardDescription
            }
          ]
        })
      });

      if (!llmResponse.ok) {
        const text = await llmResponse.text();
        return reply.code(502).send({ message: `LLM error: ${text}` });
      }

      const llmResult = (await llmResponse.json()) as {
        choices?: Array<{ message?: { content?: string } }>;
      };

      const prompt = llmResult.choices?.[0]?.message?.content?.trim() ?? "";

      if (!prompt) {
        return reply.code(502).send({ message: "LLM returned empty prompt." });
      }

      return reply.code(200).send({ prompt });
    }
  );
}
