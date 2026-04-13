# Image Generation Improvements Design

**Date:** 2026-04-13

## Problem

1. Image generation cannot use the user's own OpenAI-compatible API because the image provider reuses the LLM's `baseUrl`/`apiKey`. Users whose image API lives at a different endpoint have no way to configure it separately.
2. Users must write image prompts manually. Card data (title, summary, type, tags, fields) is available but unused.

## Goals

- Allow independent `baseUrl` and `apiKey` for image generation, with fallback to LLM settings when not set.
- Add a one-click "auto-generate prompt" button in the image panel that sends card data to the LLM and fills the prompt field.

---

## Architecture

### 1. Schema — `packages/domain/src/schemas.ts`

Add two optional fields to `appSettingsSchema`:

```ts
image_base_url: z.string().optional()  // falls back to baseUrl when absent/empty
image_api_key: z.string().optional()   // falls back to apiKey when absent/empty
```

Backward-compatible: existing saved settings parse without change.

### 2. Backend — `apps/api/src/routes/images.ts`

In the `openai-images` branch, resolve effective credentials:

```ts
const imageBaseUrl = settings.image_base_url?.trim() || settings.baseUrl;
const imageApiKey  = settings.image_api_key?.trim()  || settings.apiKey;
```

Replace the existing hardcoded `settings.baseUrl` / `settings.apiKey` references with these.

### 3. Backend — new route in `apps/api/src/routes/images.ts`

`POST /api/worlds/:worldId/cards/:cardId/generate-image-prompt`

- Load the card from disk via `listCards`.
- Build a prompt from card fields: type, title, summary, tags, and any string values in `fields`.
- Call the LLM via `createOpenAiCompatibleAdapter` (plain text completion, not JSON mode).
- Return `{ prompt: string }` — a single English image generation prompt suitable for Stable Diffusion / DALL-E style models.

System message (Chinese instruction, English output):

> 你是一个图像生成提示词专家。根据以下世界观卡片信息，生成一段简洁的英文图像生成提示词（适合 Stable Diffusion 或 DALL-E），描述该卡片最具代表性的视觉形象。只输出提示词本身，不要解释。

### 4. Frontend — `apps/web/src/lib/api-client.ts`

Add method:

```ts
generateImagePrompt(worldId: string, cardId: string): Promise<{ prompt: string }>
```

### 5. Frontend — `apps/web/src/components/image-panel.tsx`

- Add "自动生成提示词" button next to the prompt textarea.
- On click: call `api.generateImagePrompt(worldId, card.id)`, set result into `prompt` state.
- Show loading state while in-flight; show error if it fails.
- Props: add `generateImagePrompt` to the `api` Pick type.

### 6. Frontend — `apps/web/src/components/provider-settings-form.tsx`

In the image configuration block, add two new optional fields:

- 图像 API 地址（可选）— placeholder: `留空则使用上方 LLM 地址`
- 图像 API Key（可选）— placeholder: `留空则使用上方 LLM Key`

---

## Data Flow

```
User clicks "自动生成提示词"
  → POST /api/worlds/:worldId/cards/:cardId/generate-image-prompt
  → server loads card, builds LLM prompt
  → LLM returns English image prompt string
  → frontend fills prompt textarea
  → user edits if needed, clicks "AI 生成图片"
  → POST /api/worlds/:worldId/images/generate  (uses image_base_url / image_api_key)
  → image saved to assets, URL returned
```

---

## Error Handling

- `generate-image-prompt`: if settings missing → 400; if LLM call fails → 502 with message.
- `generate` (image): unchanged behavior, now uses correct image credentials.
- Frontend: both buttons show inline error messages on failure.

---

## Testing

- Unit: update `appSettingsSchema` tests to cover new optional fields.
- Unit: test `generate-image-prompt` route with fake adapter — verify prompt contains card title/type.
- Unit: test `openai-images` branch uses `image_base_url` when set, falls back to `baseUrl` when not.
- Manual: configure separate image API, verify generation works; leave blank, verify fallback works.
