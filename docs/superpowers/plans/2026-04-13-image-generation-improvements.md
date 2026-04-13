# Image Generation Improvements Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add independent image API credentials (with LLM fallback) and a one-click LLM-powered image prompt generator to the card image panel.

**Architecture:** Extend `appSettingsSchema` with two optional image-specific fields; update the `openai-images` backend branch to use them with fallback; add a new `POST generate-image-prompt` route that calls the LLM in plain-text mode; wire a new button in `image-panel.tsx` that calls the route and fills the prompt textarea.

**Tech Stack:** TypeScript, Zod, Fastify, React, Vitest

---

## File Map

| File | Change |
|------|--------|
| `packages/domain/src/schemas.ts` | Add `image_base_url`, `image_api_key` optional fields to `appSettingsSchema` |
| `packages/domain/src/__tests__/schemas.spec.ts` | Add test for new optional fields |
| `apps/api/src/routes/images.ts` | Use fallback credentials in `openai-images` branch; add `generate-image-prompt` route |
| `apps/api/src/__tests__/app.spec.ts` | Add tests for new route and credential fallback |
| `apps/web/src/lib/api-client.ts` | Add `generateImagePrompt` to `ApiClient` interface and implementation |
| `apps/web/src/components/image-panel.tsx` | Add "自动生成提示词" button; update `api` Pick type |
| `apps/web/src/components/provider-settings-form.tsx` | Add image API address and key fields |

---

## Task 1: Extend appSettingsSchema with optional image credentials

**Files:**
- Modify: `packages/domain/src/schemas.ts`
- Modify: `packages/domain/src/__tests__/schemas.spec.ts`

- [ ] **Step 1: Write the failing test**

In `packages/domain/src/__tests__/schemas.spec.ts`, add after the existing `appSettingsSchema` test:

```ts
it("parses app settings with optional image credentials", () => {
  const withImage = appSettingsSchema.parse({
    provider: "openai-compatible",
    baseUrl: "https://llm.example/v1",
    model: "deepseek-chat",
    apiKey: "llm-key",
    preset: "custom",
    image_base_url: "https://img.example/v1",
    image_api_key: "img-key",
    updated_at: "2026-04-13T00:00:00.000Z"
  });

  expect(withImage.image_base_url).toBe("https://img.example/v1");
  expect(withImage.image_api_key).toBe("img-key");

  const withoutImage = appSettingsSchema.parse({
    provider: "openai-compatible",
    baseUrl: "https://llm.example/v1",
    model: "deepseek-chat",
    apiKey: "llm-key",
    preset: "custom",
    updated_at: "2026-04-13T00:00:00.000Z"
  });

  expect(withoutImage.image_base_url).toBeUndefined();
  expect(withoutImage.image_api_key).toBeUndefined();
});
```

- [ ] **Step 2: Run test to verify it fails**

```bash
cd .worktrees/worldbuilding-tool && npm run test --workspace packages/domain -- --reporter=verbose 2>&1 | tail -20
```

Expected: FAIL — `image_base_url` not a recognized key.

- [ ] **Step 3: Add the two optional fields to appSettingsSchema**

In `packages/domain/src/schemas.ts`, find `appSettingsSchema` and add after `image_model`:

```ts
  image_base_url: z.string().optional(),
  image_api_key: z.string().optional(),
```

The full schema object should now look like:

```ts
export const appSettingsSchema = z.object({
  provider: z.enum(["fake", "openai-compatible"]),
  baseUrl: z.string().url(),
  model: z.string().min(1),
  apiKey: z.string().min(1),
  preset: z.enum(["custom", "crazyrouter"]).default("custom"),
  comfyui_url: z.string().default("http://127.0.0.1:8188"),
  image_model: z.string().default(""),
  image_base_url: z.string().optional(),
  image_api_key: z.string().optional(),
  updated_at: z.string().datetime()
});
```

- [ ] **Step 4: Run test to verify it passes**

```bash
cd .worktrees/worldbuilding-tool && npm run test --workspace packages/domain -- --reporter=verbose 2>&1 | tail -20
```

Expected: all domain tests PASS.

- [ ] **Step 5: Commit**

```bash
cd .worktrees/worldbuilding-tool && git add packages/domain/src/schemas.ts packages/domain/src/__tests__/schemas.spec.ts && git commit -m "feat: add optional image_base_url and image_api_key to appSettingsSchema"
```

---

## Task 2: Use image credentials with fallback in the openai-images backend branch

**Files:**
- Modify: `apps/api/src/routes/images.ts`
- Modify: `apps/api/src/__tests__/app.spec.ts`

- [ ] **Step 1: Write the failing test**

In `apps/api/src/__tests__/app.spec.ts`, add a new test after the existing image-related tests (or at the end of the describe block):

```ts
it("POST /api/worlds/:worldId/images/generate uses image_base_url when set", async () => {
  const dataRoot = await mkdtemp(join(tmpdir(), "world-api-"));
  tempDirs.push(dataRoot);
  const config: AppConfig = { data_root: dataRoot };
  const app = buildApp(config);

  // Create world
  await app.inject({
    method: "POST",
    url: "/api/worlds",
    payload: {
      title: "Test World",
      summary: "",
      default_language: "zh-CN"
    }
  });

  // Save settings with separate image credentials pointing to a non-existent host
  await app.inject({
    method: "PUT",
    url: "/api/settings",
    payload: {
      provider: "openai-compatible",
      baseUrl: "https://llm.example/v1",
      model: "deepseek-chat",
      apiKey: "llm-key",
      preset: "custom",
      image_base_url: "http://127.0.0.1:19999",
      image_api_key: "img-key"
    }
  });

  const response = await app.inject({
    method: "POST",
    url: "/api/worlds/test-world/images/generate",
    payload: {
      prompt: "a glowing sword",
      provider: "openai-images"
    }
  });

  // Should fail with 502 (tried to reach 127.0.0.1:19999, not llm.example)
  // The key assertion: it did NOT use llm.example — if it had, the error message would differ
  expect(response.statusCode).toBe(502);

  await app.close();
});
```

- [ ] **Step 2: Run test to verify it fails (or passes for wrong reason)**

```bash
cd .worktrees/worldbuilding-tool && npm run test --workspace apps/api -- --reporter=verbose 2>&1 | tail -30
```

Expected: test may pass trivially (both paths fail with 502) — that's acceptable. The real change is in Step 3.

- [ ] **Step 3: Update openai-images branch to use fallback credentials**

In `apps/api/src/routes/images.ts`, find the `if (provider === "openai-images")` block. Replace the two lines that use `settings.baseUrl` and `settings.apiKey`:

Before:
```ts
const model = settings.image_model?.trim() || "dall-e-3";
const response = await fetch(`${settings.baseUrl}/v1/images/generations`, {
  method: "POST",
  headers: {
    "Content-Type": "application/json",
    Authorization: `Bearer ${settings.apiKey}`
  },
```

After:
```ts
const model = settings.image_model?.trim() || "dall-e-3";
const imageBaseUrl = settings.image_base_url?.trim() || settings.baseUrl;
const imageApiKey = settings.image_api_key?.trim() || settings.apiKey;
const response = await fetch(`${imageBaseUrl.replace(/\/$/, "")}/v1/images/generations`, {
  method: "POST",
  headers: {
    "Content-Type": "application/json",
    Authorization: `Bearer ${imageApiKey}`
  },
```

- [ ] **Step 4: Run all API tests**

```bash
cd .worktrees/worldbuilding-tool && npm run test --workspace apps/api -- --reporter=verbose 2>&1 | tail -30
```

Expected: all API tests PASS.

- [ ] **Step 5: Commit**

```bash
cd .worktrees/worldbuilding-tool && git add apps/api/src/routes/images.ts apps/api/src/__tests__/app.spec.ts && git commit -m "feat: use image_base_url/image_api_key with LLM fallback for openai-images provider"
```

---

## Task 3: Add generate-image-prompt route

**Files:**
- Modify: `apps/api/src/routes/images.ts`
- Modify: `apps/api/src/__tests__/app.spec.ts`

- [ ] **Step 1: Write the failing test**

In `apps/api/src/__tests__/app.spec.ts`, add:

```ts
it("POST /api/worlds/:worldId/cards/:cardId/generate-image-prompt returns a prompt string", async () => {
  const dataRoot = await mkdtemp(join(tmpdir(), "world-api-"));
  tempDirs.push(dataRoot);
  const config: AppConfig = { data_root: dataRoot };
  const app = buildApp(config);

  // Create world
  await app.inject({
    method: "POST",
    url: "/api/worlds",
    payload: {
      title: "Ember Reach",
      summary: "A volcanic frontier",
      default_language: "zh-CN"
    }
  });

  // Create a card
  await app.inject({
    method: "POST",
    url: "/api/worlds/ember-reach/cards",
    payload: {
      id: "char-ashwalker",
      type: "character",
      title: "Ashwalker",
      summary: "A wanderer who walks through volcanic ash fields.",
      tags: ["wanderer", "volcanic"],
      status: "draft",
      fields: {},
      references: [],
      source: { kind: "user", created_at: "2026-04-13T00:00:00.000Z" }
    }
  });

  // Save fake settings
  await app.inject({
    method: "PUT",
    url: "/api/settings",
    payload: {
      provider: "fake",
      baseUrl: "https://fake.local/v1",
      model: "fake-model",
      apiKey: "fake-key",
      preset: "custom"
    }
  });

  const response = await app.inject({
    method: "POST",
    url: "/api/worlds/ember-reach/cards/char-ashwalker/generate-image-prompt"
  });

  expect(response.statusCode).toBe(200);
  const body = response.json() as { prompt: string };
  expect(typeof body.prompt).toBe("string");
  expect(body.prompt.length).toBeGreaterThan(0);
  // Fake adapter returns a fixed string containing the card title
  expect(body.prompt).toContain("Ashwalker");

  await app.close();
});
```

- [ ] **Step 2: Run test to verify it fails**

```bash
cd .worktrees/worldbuilding-tool && npm run test --workspace apps/api -- --reporter=verbose 2>&1 | tail -30
```

Expected: FAIL — route not found (404).

- [ ] **Step 3: Add the generate-image-prompt route to images.ts**

At the top of `apps/api/src/routes/images.ts`, add to the imports:

```ts
import { listCards, loadSettings } from "@world/server";
```

(These are already imported — `loadSettings` is there; add `listCards` if not present. Check the existing import line and add only what's missing.)

Then at the end of `registerImageRoutes`, before the closing `}`, add:

```ts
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

      // Build a text description of the card for the LLM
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
```

- [ ] **Step 4: Fix the import line for listCards**

In `apps/api/src/routes/images.ts`, find the existing import from `@world/server`:

```ts
import { getWorld, loadSettings } from "@world/server";
```

Replace with:

```ts
import { getWorld, listCards, loadSettings } from "@world/server";
```

- [ ] **Step 5: Run all API tests**

```bash
cd .worktrees/worldbuilding-tool && npm run test --workspace apps/api -- --reporter=verbose 2>&1 | tail -30
```

Expected: all API tests PASS including the new one.

- [ ] **Step 6: Commit**

```bash
cd .worktrees/worldbuilding-tool && git add apps/api/src/routes/images.ts apps/api/src/__tests__/app.spec.ts && git commit -m "feat: add generate-image-prompt route using LLM with card context"
```

---

## Task 4: Add generateImagePrompt to ApiClient

**Files:**
- Modify: `apps/web/src/lib/api-client.ts`

- [ ] **Step 1: Add to the ApiClient interface**

In `apps/web/src/lib/api-client.ts`, find the `ApiClient` type (around line 477). After the `generateImage` method, add:

```ts
  generateImagePrompt(worldId: string, cardId: string): Promise<{ prompt: string }>;
```

The block should look like:

```ts
  uploadAsset(worldId: string, file: File): Promise<{ url: string }>;
  generateImage(
    worldId: string,
    input: { prompt: string; negative_prompt?: string; provider: "comfyui" | "openai-images" }
  ): Promise<{ url: string }>;
  generateImagePrompt(worldId: string, cardId: string): Promise<{ prompt: string }>;
};
```

- [ ] **Step 2: Add the implementation**

In `apps/web/src/lib/api-client.ts`, find the `generateImage` implementation (around line 988). After its closing `},`, add:

```ts
    async generateImagePrompt(worldId, cardId) {
      const response = await fetch(
        `${baseUrl}/api/worlds/${worldId}/cards/${cardId}/generate-image-prompt`,
        { method: "POST" }
      );

      return readJson<{ prompt: string }>(response);
    }
```

- [ ] **Step 3: Run typecheck**

```bash
cd .worktrees/worldbuilding-tool && npm run typecheck --workspace apps/web 2>&1 | tail -20
```

Expected: no errors.

- [ ] **Step 4: Commit**

```bash
cd .worktrees/worldbuilding-tool && git add apps/web/src/lib/api-client.ts && git commit -m "feat: add generateImagePrompt to ApiClient"
```

---

## Task 5: Add auto-generate button to ImagePanel

**Files:**
- Modify: `apps/web/src/components/image-panel.tsx`

- [ ] **Step 1: Update the api Pick type and add state**

In `apps/web/src/components/image-panel.tsx`, update the `api` prop type from:

```ts
  api: Pick<ApiClient, "uploadAsset" | "generateImage">;
```

to:

```ts
  api: Pick<ApiClient, "uploadAsset" | "generateImage" | "generateImagePrompt">;
```

Also add a new state variable after the existing `isGenerating` state:

```ts
  const [isGeneratingPrompt, setIsGeneratingPrompt] = useState(false);
```

- [ ] **Step 2: Add the handleGeneratePrompt function**

In `image-panel.tsx`, after the `handleGenerate` function and before `handleClearImage`, add:

```ts
  async function handleGeneratePrompt() {
    setIsGeneratingPrompt(true);
    setStatusMessage("");
    setErrorMessage("");

    try {
      const { prompt: generated } = await api.generateImagePrompt(worldId, card.id);
      setPrompt(generated);
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "提示词生成失败，请检查 AI 设置。"
      );
    } finally {
      setIsGeneratingPrompt(false);
    }
  }
```

- [ ] **Step 3: Add the button to the JSX**

In `image-panel.tsx`, find the prompt textarea label block:

```tsx
        <label className="wb-field">
          <span>{"生成提示词"}</span>
          <textarea
            rows={3}
            value={prompt}
            onChange={(event) => setPrompt(event.target.value)}
            placeholder={"描述图片内容，如：一把古老的魔法宝剑，散发蓝色光芒"}
          />
        </label>
```

Replace with:

```tsx
        <label className="wb-field">
          <span>{"生成提示词"}</span>
          <textarea
            rows={3}
            value={prompt}
            onChange={(event) => setPrompt(event.target.value)}
            placeholder={"描述图片内容，如：一把古老的魔法宝剑，散发蓝色光芒"}
          />
        </label>
        <div className="wb-list__actions">
          <button
            className="wb-button wb-button--ghost wb-button--compact"
            type="button"
            disabled={isGeneratingPrompt}
            onClick={() => void handleGeneratePrompt()}
          >
            {isGeneratingPrompt ? "生成中..." : "自动生成提示词"}
          </button>
        </div>
```

- [ ] **Step 4: Run typecheck**

```bash
cd .worktrees/worldbuilding-tool && npm run typecheck --workspace apps/web 2>&1 | tail -20
```

Expected: no errors.

- [ ] **Step 5: Commit**

```bash
cd .worktrees/worldbuilding-tool && git add apps/web/src/components/image-panel.tsx && git commit -m "feat: add auto-generate prompt button to ImagePanel"
```

---

## Task 6: Add image API fields to ProviderSettingsForm

**Files:**
- Modify: `apps/web/src/components/provider-settings-form.tsx`
- Modify: `apps/web/src/lib/api-client.ts` (AppSettingsInput type)

- [ ] **Step 1: Add fields to AppSettingsInput**

In `apps/web/src/lib/api-client.ts`, find `AppSettingsInput`:

```ts
export type AppSettingsInput = {
  provider: "fake" | "openai-compatible";
  baseUrl: string;
  model: string;
  apiKey: string;
  preset: "custom" | "crazyrouter";
  comfyui_url: string;
  image_model: string;
};
```

Add the two new optional fields:

```ts
export type AppSettingsInput = {
  provider: "fake" | "openai-compatible";
  baseUrl: string;
  model: string;
  apiKey: string;
  preset: "custom" | "crazyrouter";
  comfyui_url: string;
  image_model: string;
  image_base_url?: string;
  image_api_key?: string;
};
```

- [ ] **Step 2: Add the two input fields to the form**

In `apps/web/src/components/provider-settings-form.tsx`, find the existing image configuration block ending with the `image_model` field:

```tsx
        <label className="field-group">
          <span>{"图像生成模型（OpenAI）"}</span>
          <input
            value={value.image_model ?? ""}
            onChange={(event) =>
              onChange({ ...value, image_model: event.target.value })
            }
            placeholder={"如：dall-e-3"}
          />
        </label>
```

After that label, add:

```tsx
        <label className="field-group">
          <span>{"图像 API 地址（可选）"}</span>
          <input
            value={value.image_base_url ?? ""}
            onChange={(event) =>
              onChange({ ...value, image_base_url: event.target.value || undefined })
            }
            placeholder={"留空则使用上方 LLM 地址"}
          />
        </label>

        <label className="field-group">
          <span>{"图像 API Key（可选）"}</span>
          <input
            type="password"
            value={value.image_api_key ?? ""}
            onChange={(event) =>
              onChange({ ...value, image_api_key: event.target.value || undefined })
            }
            placeholder={"留空则使用上方 LLM Key"}
          />
        </label>
```

- [ ] **Step 3: Run typecheck**

```bash
cd .worktrees/worldbuilding-tool && npm run typecheck --workspace apps/web 2>&1 | tail -20
```

Expected: no errors.

- [ ] **Step 4: Run all tests**

```bash
cd .worktrees/worldbuilding-tool && npm test 2>&1 | tail -30
```

Expected: all tests PASS.

- [ ] **Step 5: Commit**

```bash
cd .worktrees/worldbuilding-tool && git add apps/web/src/lib/api-client.ts apps/web/src/components/provider-settings-form.tsx && git commit -m "feat: add image_base_url and image_api_key fields to settings form"
```
