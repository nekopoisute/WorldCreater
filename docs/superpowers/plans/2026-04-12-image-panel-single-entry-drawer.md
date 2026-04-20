# Image Panel Single-Entry Drawer Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Refactor the web image module into a preview-first, single-entry `ImagePanel` that opens a right-side drawer for upload and AI generation without changing the parent component API.

**Architecture:** Keep `ImagePanel` as the only public image-editing component and preserve its existing `card`, `worldId`, `api`, and `onChange` contract. Move the current always-expanded upload and generation controls behind local `isOpen` and `mode` state inside `ImagePanel`, then update the shared editor layout CSS so the inline host becomes a calm preview rail instead of a cramped permanent form sidebar.

**Tech Stack:** TypeScript, React 18, React Router, Vitest, React Testing Library, existing web `ApiClient`

---

## File Structure

- Create: `apps/web/src/__tests__/image-panel.spec.tsx`
  - Add focused component tests for the preview state, drawer chooser, upload path, generate path, success reset, and error persistence.
- Modify: `apps/web/src/components/image-panel.tsx`
  - Keep the existing API calls and `onChange` behavior, but reorganize the UI into preview and drawer sub-states.
- Modify: `apps/web/src/styles.css`
  - Replace the narrow sidebar assumptions with a wider preview rail and add drawer / chooser / branch styling, including narrow-screen overlay behavior.
- Modify: `apps/web/src/components/card-editor-tabs.tsx`
  - Keep the existing `ImagePanel` mount point but switch the wrapper to the shared side-rail structure used by the new layout.
- Modify: `apps/web/src/components/character-profile-editor.tsx`
  - Apply the same side-rail wrapper update for character editing so both hosts use the same image interaction pattern.
- Modify: `apps/web/src/__tests__/card-page.spec.tsx`
  - Add an item-card integration test that confirms the card editor now exposes a preview-first image entry instead of inline generation controls.
- Modify: `apps/web/src/__tests__/character-page.spec.tsx`
  - Add a character-page integration test that confirms the same drawer entry flow works through the proxy-card wiring.

---

### Task 1: Lock The Drawer Interaction With Failing Component Tests

**Files:**
- Create: `apps/web/src/__tests__/image-panel.spec.tsx`

- [ ] **Step 1: Write the failing `ImagePanel` component tests**

Create `apps/web/src/__tests__/image-panel.spec.tsx` with this content:

```tsx
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { ImagePanel } from "../components/image-panel";
import type { ApiClient, WorldCardRecord } from "../lib/api-client";

function buildCard(overrides: Partial<WorldCardRecord> = {}): WorldCardRecord {
  return {
    id: "storm-lantern",
    type: "item",
    title: "风暴灯",
    summary: "照亮港口雾夜的旧灯。",
    tags: [],
    status: "draft",
    fields: {},
    references: [],
    source: {
      kind: "user",
      created_at: "2026-04-12T00:00:00.000Z"
    },
    ...overrides
  };
}

function buildApi(overrides: Partial<Pick<ApiClient, "uploadAsset" | "generateImage">> = {}) {
  return {
    uploadAsset: vi.fn().mockResolvedValue({ url: "https://cdn.test/uploaded.png" }),
    generateImage: vi.fn().mockResolvedValue({ url: "https://cdn.test/generated.png" }),
    ...overrides
  };
}

describe("ImagePanel", () => {
  it("shows only preview-first entry UI by default", () => {
    const api = buildApi();

    render(
      <ImagePanel
        card={buildCard({ image_url: "https://cdn.test/original.png" })}
        worldId="glass-harbor"
        api={api}
        onChange={vi.fn()}
      />
    );

    expect(screen.getByRole("button", { name: "编辑图片" })).toBeTruthy();
    expect(screen.queryByLabelText("选择图片文件")).toBeNull();
    expect(screen.queryByLabelText("生成提示词")).toBeNull();
    expect(screen.queryByRole("button", { name: "本地上传" })).toBeNull();
    expect(screen.getByRole("img", { name: "风暴灯" })).toBeTruthy();
  });

  it("opens the chooser first and reveals only the selected branch", () => {
    const api = buildApi();

    render(
      <ImagePanel card={buildCard()} worldId="glass-harbor" api={api} onChange={vi.fn()} />
    );

    fireEvent.click(screen.getByRole("button", { name: "编辑图片" }));

    expect(screen.getByRole("button", { name: "本地上传" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "AI 生成" })).toBeTruthy();
    expect(screen.queryByLabelText("选择图片文件")).toBeNull();
    expect(screen.queryByLabelText("生成提示词")).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "AI 生成" }));

    expect(screen.getByLabelText("生成提示词")).toBeTruthy();
    expect(screen.getByLabelText("负面提示词（可选）")).toBeTruthy();
    expect(screen.getByLabelText("生成方式")).toBeTruthy();
    expect(screen.queryByLabelText("选择图片文件")).toBeNull();
  });

  it("uploads an image, updates the preview target, and closes the drawer", async () => {
    const api = buildApi();
    const onChange = vi.fn();

    render(
      <ImagePanel card={buildCard()} worldId="glass-harbor" api={api} onChange={onChange} />
    );

    fireEvent.click(screen.getByRole("button", { name: "编辑图片" }));
    fireEvent.click(screen.getByRole("button", { name: "本地上传" }));

    const file = new File(["image-data"], "lantern.png", { type: "image/png" });
    fireEvent.change(screen.getByLabelText("选择图片文件"), {
      target: { files: [file] }
    });

    await waitFor(() =>
      expect(api.uploadAsset).toHaveBeenCalledWith("glass-harbor", file)
    );
    expect(onChange).toHaveBeenCalledWith(
      expect.objectContaining({ image_url: "https://cdn.test/uploaded.png" })
    );
    await waitFor(() =>
      expect(screen.queryByRole("button", { name: "本地上传" })).toBeNull()
    );
    expect(screen.getByText("图片已上传。")).toBeTruthy();
  });

  it("generates an image, preserves prompt input, and resets the drawer on success", async () => {
    const api = buildApi();
    const onChange = vi.fn();

    render(
      <ImagePanel card={buildCard()} worldId="glass-harbor" api={api} onChange={onChange} />
    );

    fireEvent.click(screen.getByRole("button", { name: "编辑图片" }));
    fireEvent.click(screen.getByRole("button", { name: "AI 生成" }));
    fireEvent.change(screen.getByLabelText("生成提示词"), {
      target: { value: "月夜下的铜制风暴灯" }
    });
    fireEvent.change(screen.getByLabelText("负面提示词（可选）"), {
      target: { value: "模糊" }
    });
    fireEvent.change(screen.getByLabelText("生成方式"), {
      target: { value: "openai-images" }
    });

    fireEvent.click(screen.getByRole("button", { name: "AI 生成图片" }));

    await waitFor(() =>
      expect(api.generateImage).toHaveBeenCalledWith("glass-harbor", {
        prompt: "月夜下的铜制风暴灯",
        negative_prompt: "模糊",
        provider: "openai-images"
      })
    );
    expect(onChange).toHaveBeenCalledWith(
      expect.objectContaining({ image_url: "https://cdn.test/generated.png" })
    );
    await waitFor(() =>
      expect(screen.queryByLabelText("生成提示词")).toBeNull()
    );
    expect(screen.getByText("图片已生成。")).toBeTruthy();
  });

  it("keeps the drawer open and shows the error near the failed action", async () => {
    const api = buildApi({
      generateImage: vi.fn().mockRejectedValue(new Error("生成服务未启动"))
    });

    render(
      <ImagePanel card={buildCard()} worldId="glass-harbor" api={api} onChange={vi.fn()} />
    );

    fireEvent.click(screen.getByRole("button", { name: "编辑图片" }));
    fireEvent.click(screen.getByRole("button", { name: "AI 生成" }));
    fireEvent.change(screen.getByLabelText("生成提示词"), {
      target: { value: "港口夜色中的风暴灯" }
    });
    fireEvent.click(screen.getByRole("button", { name: "AI 生成图片" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("生成服务未启动");
    expect(screen.getByLabelText("生成提示词")).toBeTruthy();
    expect(screen.getByRole("button", { name: "AI 生成图片" })).toBeTruthy();
  });
});
```

- [ ] **Step 2: Run the focused component test file and verify it fails**

Run:

```bash
npm --prefix '.worktrees/worldbuilding-tool' run test --workspace @world/web -- image-panel.spec.tsx
```

Expected: FAIL because `ImagePanel` still renders upload and generation controls inline, has no drawer chooser state, and does not close or reset local mode state after successful upload / generation.

- [ ] **Step 3: Commit the red test baseline**

```bash
git -C '.worktrees/worldbuilding-tool' add apps/web/src/__tests__/image-panel.spec.tsx
git -C '.worktrees/worldbuilding-tool' commit -m "test: cover image panel drawer workflow"
```

---

### Task 2: Refactor `ImagePanel` Into Preview And Drawer States

**Files:**
- Modify: `apps/web/src/components/image-panel.tsx`

- [ ] **Step 1: Add explicit drawer state and close helpers**

At the top of `apps/web/src/components/image-panel.tsx`, add the mode type and local state:

```tsx
type ImagePanelMode = null | "upload" | "generate";

export function ImagePanel({
  card,
  worldId,
  api,
  onChange
}: {
  card: WorldCardRecord;
  worldId: string;
  api: Pick<ApiClient, "uploadAsset" | "generateImage">;
  onChange(card: WorldCardRecord): void;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [mode, setMode] = useState<ImagePanelMode>(null);
  const [prompt, setPrompt] = useState("");
  const [negativePrompt, setNegativePrompt] = useState("");
  const [provider, setProvider] = useState<"comfyui" | "openai-images">("comfyui");
  const [isUploading, setIsUploading] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [statusMessage, setStatusMessage] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const fileInputRef = useRef<HTMLInputElement>(null);

  function openEditor() {
    setErrorMessage("");
    setIsOpen(true);
  }

  function closeEditor() {
    setIsOpen(false);
    setMode(null);
    setErrorMessage("");
  }

  function returnToChooser() {
    setMode(null);
    setErrorMessage("");
  }
}
```

- [ ] **Step 2: Keep the existing API calls but reset drawer state on success**

Update the mutation handlers in `apps/web/src/components/image-panel.tsx` so successful actions refresh the preview and close the drawer:

```tsx
async function handleUpload(event: React.ChangeEvent<HTMLInputElement>) {
  const file = event.target.files?.[0];

  if (!file) {
    return;
  }

  setIsUploading(true);
  setStatusMessage("");
  setErrorMessage("");

  try {
    const { url } = await api.uploadAsset(worldId, file);
    onChange({ ...card, image_url: url });
    setStatusMessage("图片已上传。");
    setIsOpen(false);
    setMode(null);
  } catch {
    setErrorMessage("上传失败，请重试。");
  } finally {
    setIsUploading(false);
  }
}

async function handleGenerate() {
  if (!prompt.trim()) {
    setErrorMessage("请输入生成提示词。");
    return;
  }

  setIsGenerating(true);
  setStatusMessage("");
  setErrorMessage("");

  try {
    const { url } = await api.generateImage(worldId, {
      prompt: prompt.trim(),
      negative_prompt: negativePrompt.trim() || undefined,
      provider
    });
    onChange({ ...card, image_url: url });
    setStatusMessage("图片已生成。");
    setIsOpen(false);
    setMode(null);
  } catch (err) {
    setErrorMessage(
      err instanceof Error ? err.message : "生成失败，请检查服务是否运行。"
    );
  } finally {
    setIsGenerating(false);
  }
}

function handleClearImage() {
  onChange({ ...card, image_url: undefined });
  setStatusMessage("");
  setErrorMessage("");
  if (fileInputRef.current) {
    fileInputRef.current.value = "";
  }
}
```

- [ ] **Step 3: Replace the inline stacked form with preview-first markup and a drawer chooser**

Replace the existing JSX in `apps/web/src/components/image-panel.tsx` with this structure:

```tsx
return (
  <section className="wb-card image-panel">
    <div className="wb-section-heading image-panel__heading">
      <div>
        <p className="wb-kicker">{"形象图片"}</p>
        <h2>{"图片"}</h2>
      </div>
      <button className="wb-button wb-button--compact" type="button" onClick={openEditor}>
        {"编辑图片"}
      </button>
    </div>

    {statusMessage ? <p className="wb-empty">{statusMessage}</p> : null}

    <div className="image-panel__preview-shell">
      {card.image_url ? (
        <div className="image-panel__preview">
          <img className="image-panel__img" src={card.image_url} alt={card.title} />
        </div>
      ) : (
        <div className="image-panel__empty">
          <p className="wb-lead">{"暂无图片"}</p>
          <p className="wb-hint">{"点“编辑图片”后选择本地上传或 AI 生成。"}</p>
        </div>
      )}
    </div>

    {isOpen ? (
      <div className="image-panel__drawer" aria-label="图片编辑面板">
        <div className="image-panel__drawer-header">
          <div>
            <p className="wb-kicker">{"图片编辑"}</p>
            <h3>{mode === "upload" ? "本地上传" : mode === "generate" ? "AI 生成" : "选择方式"}</h3>
          </div>
          <button
            className="wb-button wb-button--ghost wb-button--compact"
            type="button"
            onClick={closeEditor}
          >
            {"关闭"}
          </button>
        </div>

        {errorMessage ? (
          <p className="wb-empty" role="alert">
            {errorMessage}
          </p>
        ) : null}

        {mode === null ? (
          <div className="image-panel__mode-grid">
            <button
              className="image-panel__mode-card"
              type="button"
              onClick={() => setMode("upload")}
            >
              <span className="wb-kicker">{"方式一"}</span>
              <strong>{"本地上传"}</strong>
              <span>{"从电脑选择现成图片并立即更新预览。"}</span>
            </button>
            <button
              className="image-panel__mode-card"
              type="button"
              onClick={() => setMode("generate")}
            >
              <span className="wb-kicker">{"方式二"}</span>
              <strong>{"AI 生成"}</strong>
              <span>{"填写提示词、负面提示词和生成方式。"}</span>
            </button>
          </div>
        ) : null}

        {mode === "upload" ? (
          <div className="image-panel__branch">
            <button
              className="wb-link-button image-panel__back"
              type="button"
              onClick={returnToChooser}
            >
              {"返回"}
            </button>
            <label className="wb-field">
              <span>{"选择图片文件"}</span>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/png,image/jpeg,image/gif,image/webp"
                disabled={isUploading}
                onChange={(event) => void handleUpload(event)}
              />
            </label>
            {isUploading ? <p className="wb-lead">{"上传中..."}</p> : null}
          </div>
        ) : null}

        {mode === "generate" ? (
          <div className="image-panel__branch">
            <button
              className="wb-link-button image-panel__back"
              type="button"
              onClick={returnToChooser}
            >
              {"返回"}
            </button>
            <label className="wb-field">
              <span>{"生成提示词"}</span>
              <textarea
                rows={3}
                value={prompt}
                onChange={(event) => setPrompt(event.target.value)}
                placeholder={"描述图片内容，如：一把古老的魔法宝剑，散发蓝色光芒"}
              />
            </label>
            <label className="wb-field">
              <span>{"负面提示词（可选）"}</span>
              <input
                value={negativePrompt}
                onChange={(event) => setNegativePrompt(event.target.value)}
                placeholder={"不希望出现的内容，如：模糊、低质量"}
              />
            </label>
            <label className="wb-field">
              <span>{"生成方式"}</span>
              <select
                value={provider}
                onChange={(event) =>
                  setProvider(event.target.value as "comfyui" | "openai-images")
                }
              >
                <option value="comfyui">{"ComfyUI（本地）"}</option>
                <option value="openai-images">{"OpenAI 图像接口"}</option>
              </select>
            </label>
            <div className="wb-list__actions image-panel__drawer-actions">
              <button
                className="wb-button wb-button--compact"
                type="button"
                disabled={isGenerating || !prompt.trim()}
                onClick={() => void handleGenerate()}
              >
                {isGenerating ? "生成中..." : "AI 生成图片"}
              </button>
            </div>
          </div>
        ) : null}

        {card.image_url ? (
          <div className="image-panel__secondary-actions">
            <button
              className="wb-button wb-button--ghost wb-button--compact"
              type="button"
              onClick={handleClearImage}
            >
              {"清除图片"}
            </button>
          </div>
        ) : null}
      </div>
    ) : null}
  </section>
);
```

- [ ] **Step 4: Run the focused component tests and verify they pass**

Run:

```bash
npm --prefix '.worktrees/worldbuilding-tool' run test --workspace @world/web -- image-panel.spec.tsx
```

Expected: PASS. The component now renders only the preview entry by default, branches cleanly after chooser selection, closes on successful upload / generation, and leaves the drawer open on failure.

- [ ] **Step 5: Commit the component refactor**

```bash
git -C '.worktrees/worldbuilding-tool' add apps/web/src/components/image-panel.tsx
git -C '.worktrees/worldbuilding-tool' commit -m "feat: turn image panel into a drawer entry"
```

---

### Task 3: Align The Host Layout And Add Page-Level Regression Coverage

**Files:**
- Modify: `apps/web/src/styles.css`
- Modify: `apps/web/src/components/card-editor-tabs.tsx`
- Modify: `apps/web/src/components/character-profile-editor.tsx`
- Modify: `apps/web/src/__tests__/card-page.spec.tsx`
- Modify: `apps/web/src/__tests__/character-page.spec.tsx`

- [ ] **Step 1: Add failing page-level regression tests for card and character hosts**

Add this test to `apps/web/src/__tests__/card-page.spec.tsx`:

```tsx
it("renders item image editing as a preview-first drawer entry", async () => {
  const api = {
    getCard: vi.fn().mockResolvedValue({
      id: "storm-lantern",
      type: "item",
      title: "风暴灯",
      summary: "",
      image_url: "https://cdn.test/storm-lantern.png",
      tags: [],
      status: "draft",
      fields: {},
      references: [],
      source: {
        kind: "user",
        created_at: "2026-04-06T00:00:00.000Z"
      }
    }),
    listCards: vi.fn().mockResolvedValue([]),
    saveCard: vi.fn().mockResolvedValue(undefined),
    runSkill: vi.fn().mockResolvedValue({ suggestion_draft: { sections: [] } }),
    uploadAsset: vi.fn().mockResolvedValue({ url: "" }),
    generateImage: vi.fn().mockResolvedValue({ url: "" })
  };

  render(
    <MemoryRouter
      initialEntries={["/worlds/glass-harbor/cards/storm-lantern"]}
      future={{ v7_relativeSplatPath: true, v7_startTransition: true }}
    >
      <Routes>
        <Route path="/worlds/:worldId/cards/:cardId" element={<CardPage api={api as never} />} />
      </Routes>
    </MemoryRouter>
  );

  expect(await screen.findByRole("button", { name: "编辑图片" })).toBeTruthy();
  expect(screen.queryByLabelText("生成提示词")).toBeNull();

  fireEvent.click(screen.getByRole("button", { name: "编辑图片" }));

  expect(screen.getByRole("button", { name: "本地上传" })).toBeTruthy();
  expect(screen.getByRole("button", { name: "AI 生成" })).toBeTruthy();
});
```

Add this test to `apps/web/src/__tests__/character-page.spec.tsx`:

```tsx
it("renders character image editing as the same preview-first drawer flow", async () => {
  const api = buildApi();

  render(
    <MemoryRouter
      initialEntries={["/worlds/glass-harbor/characters/lin-warden"]}
      future={{ v7_relativeSplatPath: true, v7_startTransition: true }}
    >
      <Routes>
        <Route
          path="/worlds/:worldId/characters/:characterId"
          element={<CharacterPage api={api as never} />}
        />
      </Routes>
    </MemoryRouter>
  );

  expect(await screen.findByRole("button", { name: "编辑图片" })).toBeTruthy();
  expect(screen.queryByLabelText("生成提示词")).toBeNull();

  fireEvent.click(screen.getByRole("button", { name: "编辑图片" }));

  expect(screen.getByRole("button", { name: "本地上传" })).toBeTruthy();
  expect(screen.getByRole("button", { name: "AI 生成" })).toBeTruthy();
});
```

- [ ] **Step 2: Run the two page-level tests and verify they fail before layout cleanup**

Run:

```bash
npm --prefix '.worktrees/worldbuilding-tool' run test --workspace @world/web -- card-page.spec.tsx character-page.spec.tsx
```

Expected: FAIL because both hosts still expose the old inline image form, so the pages render generation controls immediately instead of a preview-first entry.

- [ ] **Step 3: Move both hosts to the shared side-rail wrapper and widen the layout CSS**

Update `apps/web/src/components/card-editor-tabs.tsx`:

```tsx
{IMAGE_SUPPORTED_TYPES.has(card.type) ? (
  <aside className="character-page-layout__sidebar">
    <ImagePanel card={card} worldId={worldId} api={api} onChange={onChange} />
  </aside>
) : null}
```

Update `apps/web/src/components/character-profile-editor.tsx`:

```tsx
<aside className="character-page-layout__sidebar">
  <ImagePanel
    card={imageCardProxy}
    worldId={worldId}
    api={api}
    onChange={(updatedCard) =>
      onChange({ ...character, image_url: updatedCard.image_url })
    }
  />
</aside>
```

Replace the current image-related CSS in `apps/web/src/styles.css` with this block:

```css
.character-page-layout {
  display: grid;
  grid-template-columns: minmax(0, 1.1fr) minmax(340px, 420px);
  gap: 24px;
  align-items: start;
}

.character-page-layout__sidebar {
  position: sticky;
  top: 20px;
  display: grid;
  gap: 0;
}

.image-panel {
  position: relative;
  display: grid;
  gap: 16px;
}

.image-panel__heading {
  margin-bottom: 0;
}

.image-panel__preview-shell {
  display: grid;
  gap: 12px;
}

.image-panel__preview,
.image-panel__empty {
  min-height: 260px;
  border-radius: 24px;
  overflow: hidden;
  background: rgba(88, 66, 36, 0.05);
  border: 1px solid rgba(88, 66, 36, 0.08);
}

.image-panel__empty {
  display: grid;
  place-items: center;
  text-align: center;
  padding: 24px;
}

.image-panel__img {
  display: block;
  width: 100%;
  max-height: 440px;
  object-fit: contain;
}

.image-panel__drawer {
  position: absolute;
  top: 0;
  left: calc(100% + 20px);
  width: min(420px, 42vw);
  display: grid;
  gap: 16px;
  padding: 22px;
  border-radius: 24px;
  background: rgba(255, 250, 244, 0.98);
  border: 1px solid rgba(88, 66, 36, 0.12);
  box-shadow: 0 24px 60px rgba(60, 42, 25, 0.2);
  z-index: 20;
}

.image-panel__drawer-header,
.image-panel__secondary-actions {
  display: flex;
  align-items: start;
  justify-content: space-between;
  gap: 12px;
}

.image-panel__mode-grid,
.image-panel__branch {
  display: grid;
  gap: 14px;
}

.image-panel__mode-grid {
  grid-template-columns: repeat(2, minmax(0, 1fr));
}

.image-panel__mode-card {
  display: grid;
  gap: 8px;
  padding: 18px;
  border-radius: 20px;
  border: 1px solid rgba(88, 66, 36, 0.12);
  background: rgba(255, 254, 251, 0.94);
  color: #2f2317;
  text-align: left;
  cursor: pointer;
  font: inherit;
}

.image-panel__mode-card strong {
  font-size: 1.05rem;
}

.image-panel__mode-card span:last-child {
  color: #6c5845;
}

.image-panel__back {
  justify-self: start;
}

.image-panel__drawer-actions {
  justify-content: flex-end;
}

@media (max-width: 1080px) {
  .character-page-layout {
    grid-template-columns: 1fr;
  }

  .character-page-layout__sidebar {
    position: static;
  }

  .image-panel__drawer {
    position: static;
    width: 100%;
    left: auto;
    top: auto;
  }

  .image-panel__mode-grid {
    grid-template-columns: 1fr;
  }
}
```

- [ ] **Step 4: Run the page-level tests again and verify they pass**

Run:

```bash
npm --prefix '.worktrees/worldbuilding-tool' run test --workspace @world/web -- card-page.spec.tsx character-page.spec.tsx
```

Expected: PASS. Both editor hosts now present the same preview-first image entry and reveal the drawer chooser only after the user clicks `编辑图片`.

- [ ] **Step 5: Run the focused regression suite and web typecheck**

Run:

```bash
npm --prefix '.worktrees/worldbuilding-tool' run test --workspace @world/web -- image-panel.spec.tsx card-page.spec.tsx character-page.spec.tsx
npm --prefix '.worktrees/worldbuilding-tool' run typecheck --workspace @world/web
```

Expected: PASS for both commands.

- [ ] **Step 6: Start the web app and manually verify desktop and narrow-screen behavior in the browser**

Run:

```bash
npm --prefix '.worktrees/worldbuilding-tool' run dev --workspace @world/web
```

Then verify two flows in the browser:

1. Open one item or flora card editor and confirm the inline image card shows only preview / empty state plus `编辑图片`, with the drawer opening to the right on a desktop-width viewport.
2. Open one character editor and confirm the same drawer becomes a full-width stacked panel after narrowing the viewport below the existing 1080px breakpoint.

Expected: the image area reads as a calm preview rail in both pages, the drawer is the only place where upload / AI controls appear, and narrow screens no longer feel like a cramped dual-column sidebar form.

- [ ] **Step 7: Commit the layout and host integration changes**

```bash
git -C '.worktrees/worldbuilding-tool' add apps/web/src/styles.css apps/web/src/components/card-editor-tabs.tsx apps/web/src/components/character-profile-editor.tsx apps/web/src/__tests__/card-page.spec.tsx apps/web/src/__tests__/character-page.spec.tsx
git -C '.worktrees/worldbuilding-tool' commit -m "feat: align editors with preview-first image layout"
```

---

## Self-Review Checklist

- Spec coverage: this plan covers the preview-first default state, the drawer chooser, upload and generate branch isolation, success-close / failure-stay-open behavior, shared card/character host layout, and desktop / narrow-screen verification.
- Placeholder scan: no `TODO`, `TBD`, or deferred “handle later” steps remain.
- Type consistency: the plan keeps the existing `ImagePanel` prop contract, keeps `provider` typed as `"comfyui" | "openai-images"`, and uses the same `WorldCardRecord.image_url` writeback path in both host components.
