# Skill Library CRUD Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Remove the obsolete pack skill library and deliver working in-page create/edit/delete flows for character skills and AI skills.

**Architecture:** Keep the change front-end scoped. Reuse the existing world API routes, add the missing web client methods, remove obsolete routes/navigation, and implement CRUD directly inside the two list pages with a thin modal shell plus focused form components. Drive the work with page-level Vitest coverage so the user-visible behavior stays locked down.

**Tech Stack:** React, React Router, TypeScript, Vitest, Testing Library, existing `@world/web` CSS utilities

---

## File Map

### Files to Create

- `apps/web/src/components/entity-library-modal.tsx`
  - Thin modal shell for library CRUD flows
- `apps/web/src/components/character-skill-form.tsx`
  - Controlled form for `CharacterSkillRecord`
- `apps/web/src/components/ai-skill-form.tsx`
  - Controlled form for `AiSkillRecord`

### Files to Modify

- `apps/web/src/lib/api-client.ts`
  - Add `saveCharacterSkill`, `getCharacterSkill`, `saveAiSkill`, `getAiSkill`
- `apps/web/src/pages/character-skill-library-page.tsx`
  - Replace link-only list with in-page CRUD flow
- `apps/web/src/pages/ai-skill-library-page.tsx`
  - Replace link-only list with in-page CRUD flow
- `apps/web/src/components/workbench-shell.tsx`
  - Remove obsolete `skills` nav item and fix confirmed mojibake labels
- `apps/web/src/app.tsx`
  - Remove `/skills`, `/character-skills/:skillId`, `/ai-skills/:skillId` routes and wire updated list pages
- `apps/web/src/styles.css`
  - Add modal styles and any list action styling needed by the new pages
- `apps/web/src/__tests__/character-skill-library-page.spec.tsx`
  - Cover empty state, create, edit, delete, and no-detail-link behavior
- `apps/web/src/__tests__/ai-skill-library-page.spec.tsx`
  - Cover empty state, create, edit, delete, output-format switching, and no-detail-link behavior
- `apps/web/src/__tests__/workbench-shell.spec.tsx`
  - Assert clean Chinese labels and absence of old skill-library nav
- `apps/web/src/__tests__/app.spec.tsx`
  - Assert clean Chinese route copy and absence of obsolete routes

### Files to Delete

- `apps/web/src/pages/skill-library-page.tsx`
  - Obsolete pack skill page
- `apps/web/src/pages/character-skill-page.tsx`
  - Obsolete placeholder detail page
- `apps/web/src/pages/ai-skill-page.tsx`
  - Obsolete placeholder detail page
- `apps/web/src/__tests__/skill-library-page.spec.tsx`
  - Obsolete route test for deleted page

---

### Task 1: Lock Down Route Removal and Navigation Copy

**Files:**
- Modify: `apps/web/src/__tests__/workbench-shell.spec.tsx`
- Modify: `apps/web/src/__tests__/app.spec.tsx`
- Modify: `apps/web/src/components/workbench-shell.tsx`
- Modify: `apps/web/src/app.tsx`
- Delete: `apps/web/src/__tests__/skill-library-page.spec.tsx`
- Delete: `apps/web/src/pages/skill-library-page.tsx`
- Delete: `apps/web/src/pages/character-skill-page.tsx`
- Delete: `apps/web/src/pages/ai-skill-page.tsx`

- [ ] **Step 1: Rewrite the navigation test so it expects clean Chinese labels and no old `skills` entry**

```tsx
it("gives each left-nav section its own route", () => {
  render(
    <MemoryRouter future={{ v7_relativeSplatPath: true, v7_startTransition: true }}>
      <WorkbenchShell title="Glass Harbor" worldId="glass-harbor" section="overview">
        <p>content</p>
      </WorkbenchShell>
    </MemoryRouter>
  );

  expect(screen.getByRole("link", { name: "地图与地区" }).getAttribute("href")).toBe(
    "/worlds/glass-harbor/maps"
  );
  expect(screen.getByRole("link", { name: "时间线与事件" }).getAttribute("href")).toBe(
    "/worlds/glass-harbor/timeline"
  );
  expect(screen.getByRole("link", { name: "人物技能库" }).getAttribute("href")).toBe(
    "/worlds/glass-harbor/character-skills"
  );
  expect(screen.queryByRole("link", { name: "技能库" })).toBeNull();
});
```

- [ ] **Step 2: Extend the app route test to cover removed routes**

```tsx
it("does not register the removed pack skill route", async () => {
  window.history.pushState({}, "", "/worlds/glass-harbor/skills");
  render(<App />);

  expect(screen.queryByRole("heading", { name: "Pack Skills" })).toBeNull();
});

it.each([
  ["/worlds/glass-harbor/maps", "地图与地区"],
  ["/worlds/glass-harbor/timeline", "时间线与事件"],
  ["/worlds/glass-harbor/factions", "势力与组织"],
  ["/worlds/glass-harbor/relationships", "关系网"]
])("renders clean Chinese headings for %s", async (route, heading) => {
  mockEmptyCardList();
  window.history.pushState({}, "", route);
  render(<App />);
  expect(await screen.findByRole("heading", { name: heading })).toBeTruthy();
});
```

- [ ] **Step 3: Run the focused tests and confirm they fail for the right reasons**

Run:

```bash
npm run test --workspace @world/web -- workbench-shell.spec.tsx app.spec.tsx
```

Expected:

- `workbench-shell.spec.tsx` fails because labels still contain mojibake and old nav item still exists
- `app.spec.tsx` fails because `/skills` and the skill detail routes are still registered

- [ ] **Step 4: Remove obsolete routes/pages and fix the navigation labels**

```tsx
const SECTION_LABELS = [
  ["overview", "世界总览"],
  ["dimensions", "二十五维度"],
  ["maps", "地图与地区"],
  ["timeline", "时间线与事件"],
  ["factions", "势力与组织"],
  ["characters", "人物档案"],
  ["relationships", "关系网"],
  ["character-skills", "人物技能库"],
  ["ai-skills", "AI 技能库"],
  ["packs", "卡包工坊"],
  ["generations", "生成记录"]
] as const;
```

```tsx
<Route
  path="/worlds/:worldId/character-skills"
  element={<CharacterSkillLibraryPage api={api} />}
/>
<Route path="/worlds/:worldId/ai-skills" element={<AiSkillLibraryPage api={api} />} />
```

Implementation notes:

- delete the `skills` branch from the nav href switch
- remove imports for `SkillLibraryPage`, `CharacterSkillPage`, and `AiSkillPage`
- remove the three obsolete route declarations
- delete the three obsolete page files and the obsolete `skill-library-page.spec.tsx`

- [ ] **Step 5: Re-run the focused tests**

Run:

```bash
npm run test --workspace @world/web -- workbench-shell.spec.tsx app.spec.tsx
```

Expected: PASS

- [ ] **Step 6: Commit**

```bash
git add apps/web/src/components/workbench-shell.tsx apps/web/src/app.tsx apps/web/src/__tests__/workbench-shell.spec.tsx apps/web/src/__tests__/app.spec.tsx apps/web/src/pages/skill-library-page.tsx apps/web/src/pages/character-skill-page.tsx apps/web/src/pages/ai-skill-page.tsx apps/web/src/__tests__/skill-library-page.spec.tsx
git commit -m "refactor: remove obsolete skill library routes"
```

---

### Task 2: Add Web Client Methods and a Thin Modal Primitive

**Files:**
- Modify: `apps/web/src/lib/api-client.ts`
- Create: `apps/web/src/components/entity-library-modal.tsx`
- Modify: `apps/web/src/styles.css`

- [ ] **Step 1: Add failing type-level usage by extending the `ApiClient` contract**

```ts
export type ApiClient = {
  listCharacterSkills(worldId: string): Promise<CharacterSkillRecord[]>;
  getCharacterSkill(worldId: string, skillId: string): Promise<CharacterSkillRecord>;
  saveCharacterSkill(
    worldId: string,
    skill: Omit<CharacterSkillRecord, "updated_at">
  ): Promise<CharacterSkillRecord>;
  listAiSkills(worldId: string): Promise<AiSkillRecord[]>;
  getAiSkill(worldId: string, skillId: string): Promise<AiSkillRecord>;
  saveAiSkill(
    worldId: string,
    skill: Omit<AiSkillRecord, "updated_at">
  ): Promise<AiSkillRecord>;
  // ...
};
```

```tsx
export function EntityLibraryModal({
  title,
  onClose,
  children
}: PropsWithChildren<{ title: string; onClose(): void }>) {
  return (
    <div className="entity-library-modal" role="dialog" aria-modal="true" aria-label={title}>
      <div className="entity-library-modal__backdrop" onClick={onClose} />
      <section className="entity-library-modal__panel">
        <div className="wb-section-heading">
          <h2>{title}</h2>
          <button className="wb-button" onClick={onClose} type="button">
            关闭
          </button>
        </div>
        {children}
      </section>
    </div>
  );
}
```

- [ ] **Step 2: Run typecheck to confirm the missing methods/components fail**

Run:

```bash
npm run typecheck --workspace @world/web
```

Expected:

- `ApiClient` implementation errors for missing `getCharacterSkill`, `saveCharacterSkill`, `getAiSkill`, `saveAiSkill`
- import or file-not-found errors until the modal component is added where referenced later

- [ ] **Step 3: Implement the missing API methods using existing list and put endpoints**

```ts
async getCharacterSkill(worldId, skillId) {
  const skills = await this.listCharacterSkills(worldId);
  const skill = skills.find((entry) => entry.id === skillId);

  if (!skill) {
    throw new Error(`Character skill not found: ${skillId}`);
  }

  return skill;
},
async saveCharacterSkill(worldId, skill) {
  const response = await fetch(
    `${baseUrl}/api/worlds/${worldId}/character-skills/${skill.id}`,
    {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(skill)
    }
  );

  return readJson<CharacterSkillRecord>(response);
},
```

```ts
async getAiSkill(worldId, skillId) {
  const skills = await this.listAiSkills(worldId);
  const skill = skills.find((entry) => entry.id === skillId);

  if (!skill) {
    throw new Error(`AI skill not found: ${skillId}`);
  }

  return skill;
},
async saveAiSkill(worldId, skill) {
  const response = await fetch(`${baseUrl}/api/worlds/${worldId}/ai-skills/${skill.id}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(skill)
  });

  return readJson<AiSkillRecord>(response);
},
```

- [ ] **Step 4: Add the modal component and minimal styles**

```css
.entity-library-modal {
  position: fixed;
  inset: 0;
  display: grid;
  place-items: center;
  padding: 24px;
  z-index: 20;
}

.entity-library-modal__backdrop {
  position: absolute;
  inset: 0;
  background: rgba(24, 33, 43, 0.5);
}

.entity-library-modal__panel {
  position: relative;
  width: min(720px, 100%);
  max-height: calc(100vh - 48px);
  overflow: auto;
}
```

- [ ] **Step 5: Re-run typecheck**

Run:

```bash
npm run typecheck --workspace @world/web
```

Expected: PASS

- [ ] **Step 6: Commit**

```bash
git add apps/web/src/lib/api-client.ts apps/web/src/components/entity-library-modal.tsx apps/web/src/styles.css
git commit -m "feat: add skill library modal primitives"
```

---

### Task 3: Build Character Skill Library In-Page CRUD

**Files:**
- Create: `apps/web/src/components/character-skill-form.tsx`
- Modify: `apps/web/src/pages/character-skill-library-page.tsx`
- Modify: `apps/web/src/__tests__/character-skill-library-page.spec.tsx`
- Modify: `apps/web/src/styles.css`

- [ ] **Step 1: Replace the existing single-heading test with page-level CRUD coverage**

```tsx
it("creates a character skill from the library page", async () => {
  const api = {
    listCharacterSkills: vi.fn().mockResolvedValue([]),
    saveCharacterSkill: vi.fn().mockResolvedValue({
      id: "sword-mastery",
      kind: "character-skill",
      name: "Sword Mastery",
      category: "Combat",
      description: "Precise blade control.",
      prerequisites: "",
      source: "",
      restrictions: "",
      created_at: "2026-04-08T00:00:00.000Z",
      updated_at: "2026-04-08T00:00:00.000Z"
    }),
    deleteEntity: vi.fn()
  };

  renderPage(api);

  fireEvent.click(await screen.findByRole("button", { name: "新建人物技能" }));
  fireEvent.change(screen.getByLabelText("名称"), { target: { value: "Sword Mastery" } });
  fireEvent.change(screen.getByLabelText("分类"), { target: { value: "Combat" } });
  fireEvent.click(screen.getByRole("button", { name: "保存技能" }));

  await waitFor(() => expect(api.saveCharacterSkill).toHaveBeenCalled());
  expect(await screen.findByText("Sword Mastery")).toBeTruthy();
  expect(screen.queryByRole("link", { name: "Sword Mastery" })).toBeNull();
});
```

```tsx
it("edits and deletes an existing character skill", async () => {
  const api = {
    listCharacterSkills: vi.fn().mockResolvedValue([existingSkill]),
    saveCharacterSkill: vi.fn().mockResolvedValue({
      ...existingSkill,
      category: "Advanced Combat"
    }),
    deleteEntity: vi.fn().mockResolvedValue({
      deleted_id: existingSkill.id,
      deleted_kind: "character-skill",
      cleaned_relationship_rows: 0,
      cleaned_skill_rows: 0
    })
  };

  renderPage(api);

  fireEvent.click(await screen.findByRole("button", { name: "编辑 Sword Mastery" }));
  fireEvent.change(screen.getByLabelText("分类"), {
    target: { value: "Advanced Combat" }
  });
  fireEvent.click(screen.getByRole("button", { name: "保存技能" }));
  await screen.findByText("Advanced Combat");

  vi.stubGlobal("confirm", vi.fn(() => true));
  fireEvent.click(screen.getByRole("button", { name: "删除 Sword Mastery" }));
  await waitFor(() =>
    expect(api.deleteEntity).toHaveBeenCalledWith(
      "glass-harbor",
      "character-skill",
      existingSkill.id
    )
  );
});
```

- [ ] **Step 2: Run the targeted test and confirm it fails**

Run:

```bash
npm run test --workspace @world/web -- character-skill-library-page.spec.tsx
```

Expected:

- test fails because the page has no create button, no form labels, no edit/delete actions, and no delete behavior

- [ ] **Step 3: Add a focused controlled form component**

```tsx
export function CharacterSkillForm({
  draft,
  onChange,
  onSubmit,
  onCancel,
  saving
}: {
  draft: CharacterSkillRecord;
  onChange(next: CharacterSkillRecord): void;
  onSubmit(): void;
  onCancel(): void;
  saving: boolean;
}) {
  return (
    <form
      className="workspace-form"
      onSubmit={(event) => {
        event.preventDefault();
        onSubmit();
      }}
    >
      <label className="field-group">
        <span>名称</span>
        <input
          value={draft.name}
          onChange={(event) => onChange({ ...draft, name: event.target.value })}
        />
      </label>
      <label className="field-group">
        <span>分类</span>
        <input
          value={draft.category}
          onChange={(event) => onChange({ ...draft, category: event.target.value })}
        />
      </label>
      <div className="button-row">
        <button className="wb-button" disabled={saving} type="submit">
          保存技能
        </button>
        <button className="wb-button wb-button--ghost" onClick={onCancel} type="button">
          取消
        </button>
      </div>
    </form>
  );
}
```

- [ ] **Step 4: Implement the page-level CRUD flow**

```tsx
export function CharacterSkillLibraryPage({
  api
}: {
  api: Pick<ApiClient, "listCharacterSkills" | "saveCharacterSkill" | "deleteEntity">;
}) {
  const { worldId = "" } = useParams();
  const [skills, setSkills] = useState<CharacterSkillRecord[]>([]);
  const [draft, setDraft] = useState<CharacterSkillRecord | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    void api.listCharacterSkills(worldId).then(setSkills);
  }, [api, worldId]);

  const openCreate = () =>
    setDraft({
      id: `character-skill-${Date.now()}`,
      kind: "character-skill",
      name: "未命名人物技能",
      category: "通用",
      description: "",
      prerequisites: "",
      source: "",
      restrictions: "",
      created_at: new Date().toISOString()
    });

  // save: replace or append
  // delete: confirm then remove from local state
}
```

Implementation notes:

- render names as plain text, not `Link`
- show an empty-state paragraph plus `立即新建`
- use the shared `EntityLibraryModal`
- when editing, reuse the selected list item as the draft
- preserve `created_at` on edit and let the server stamp `updated_at`

- [ ] **Step 5: Re-run the targeted test**

Run:

```bash
npm run test --workspace @world/web -- character-skill-library-page.spec.tsx
```

Expected: PASS

- [ ] **Step 6: Commit**

```bash
git add apps/web/src/components/character-skill-form.tsx apps/web/src/pages/character-skill-library-page.tsx apps/web/src/__tests__/character-skill-library-page.spec.tsx apps/web/src/styles.css
git commit -m "feat: add character skill library crud"
```

---

### Task 4: Build AI Skill Library In-Page CRUD

**Files:**
- Create: `apps/web/src/components/ai-skill-form.tsx`
- Modify: `apps/web/src/pages/ai-skill-library-page.tsx`
- Modify: `apps/web/src/__tests__/ai-skill-library-page.spec.tsx`
- Modify: `apps/web/src/styles.css`

- [ ] **Step 1: Rewrite the AI skill library test around create/edit/delete behavior**

```tsx
it("creates an AI skill from the library page", async () => {
  const api = {
    listAiSkills: vi.fn().mockResolvedValue([]),
    saveAiSkill: vi.fn().mockResolvedValue({
      id: "expand-character",
      kind: "ai-skill",
      title: "Expand Character",
      prompt: "Expand the current character profile.",
      output_format: "markdown",
      updated_at: "2026-04-08T00:00:00.000Z"
    }),
    deleteEntity: vi.fn()
  };

  renderPage(api);

  fireEvent.click(await screen.findByRole("button", { name: "新建 AI 技能" }));
  fireEvent.change(screen.getByLabelText("标题"), {
    target: { value: "Expand Character" }
  });
  fireEvent.change(screen.getByLabelText("提示词"), {
    target: { value: "Expand the current character profile." }
  });
  fireEvent.change(screen.getByLabelText("输出格式"), {
    target: { value: "markdown" }
  });
  fireEvent.click(screen.getByRole("button", { name: "保存技能" }));

  await waitFor(() => expect(api.saveAiSkill).toHaveBeenCalled());
  expect(await screen.findByText("Expand Character")).toBeTruthy();
});
```

```tsx
it("edits and deletes an existing AI skill", async () => {
  const api = {
    listAiSkills: vi.fn().mockResolvedValue([existingSkill]),
    saveAiSkill: vi.fn().mockResolvedValue({
      ...existingSkill,
      output_format: "json"
    }),
    deleteEntity: vi.fn().mockResolvedValue({
      deleted_id: existingSkill.id,
      deleted_kind: "ai-skill",
      cleaned_relationship_rows: 0,
      cleaned_skill_rows: 0
    })
  };

  renderPage(api);

  fireEvent.click(await screen.findByRole("button", { name: "编辑 Expand Character" }));
  fireEvent.change(screen.getByLabelText("输出格式"), { target: { value: "json" } });
  fireEvent.click(screen.getByRole("button", { name: "保存技能" }));
  await screen.findByText("json");

  vi.stubGlobal("confirm", vi.fn(() => true));
  fireEvent.click(screen.getByRole("button", { name: "删除 Expand Character" }));
  await waitFor(() =>
    expect(api.deleteEntity).toHaveBeenCalledWith("glass-harbor", "ai-skill", existingSkill.id)
  );
});
```

- [ ] **Step 2: Run the targeted test and confirm it fails**

Run:

```bash
npm run test --workspace @world/web -- ai-skill-library-page.spec.tsx
```

Expected:

- test fails because the page still renders link-only rows without CRUD controls

- [ ] **Step 3: Add the AI skill form component**

```tsx
export function AiSkillForm({
  draft,
  onChange,
  onSubmit,
  onCancel,
  saving
}: {
  draft: AiSkillRecord;
  onChange(next: AiSkillRecord): void;
  onSubmit(): void;
  onCancel(): void;
  saving: boolean;
}) {
  return (
    <form className="workspace-form" onSubmit={(event) => { event.preventDefault(); onSubmit(); }}>
      <label className="field-group">
        <span>标题</span>
        <input value={draft.title} onChange={(event) => onChange({ ...draft, title: event.target.value })} />
      </label>
      <label className="field-group">
        <span>提示词</span>
        <textarea value={draft.prompt} onChange={(event) => onChange({ ...draft, prompt: event.target.value })} />
      </label>
      <label className="field-group">
        <span>输出格式</span>
        <select
          value={draft.output_format}
          onChange={(event) =>
            onChange({ ...draft, output_format: event.target.value as "markdown" | "json" })
          }
        >
          <option value="markdown">markdown</option>
          <option value="json">json</option>
        </select>
      </label>
    </form>
  );
}
```

- [ ] **Step 4: Implement AI skill CRUD inside the list page**

```tsx
export function AiSkillLibraryPage({
  api
}: {
  api: Pick<ApiClient, "listAiSkills" | "saveAiSkill" | "deleteEntity">;
}) {
  const { worldId = "" } = useParams();
  const [skills, setSkills] = useState<AiSkillRecord[]>([]);
  const [draft, setDraft] = useState<AiSkillRecord | null>(null);

  const openCreate = () =>
    setDraft({
      id: `ai-skill-${Date.now()}`,
      kind: "ai-skill",
      title: "未命名 AI 技能",
      prompt: "请根据当前上下文生成补全内容。",
      output_format: "markdown"
    });

  // same local replace-or-append pattern as the character skill page
}
```

Implementation notes:

- use the same modal shell
- keep output-format visible in list rows after save
- render a Chinese empty state and an inline `立即新建`
- use plain text titles, not detail links

- [ ] **Step 5: Re-run the targeted test**

Run:

```bash
npm run test --workspace @world/web -- ai-skill-library-page.spec.tsx
```

Expected: PASS

- [ ] **Step 6: Commit**

```bash
git add apps/web/src/components/ai-skill-form.tsx apps/web/src/pages/ai-skill-library-page.tsx apps/web/src/__tests__/ai-skill-library-page.spec.tsx apps/web/src/styles.css
git commit -m "feat: add ai skill library crud"
```

---

### Task 5: Full Web Verification and Final Cleanup

**Files:**
- Modify: `apps/web/src/__tests__/app.spec.tsx`
- Modify: `apps/web/src/__tests__/workbench-shell.spec.tsx`
- Modify: `apps/web/src/__tests__/character-skill-library-page.spec.tsx`
- Modify: `apps/web/src/__tests__/ai-skill-library-page.spec.tsx`
- Modify: `apps/web/src/styles.css`

- [ ] **Step 1: Add the final clean-Chinese assertions for the two skill library pages**

```tsx
expect(await screen.findByRole("heading", { name: "人物技能库" })).toBeTruthy();
expect(screen.getByText("在这里维护角色可学习或可掌握的技能。")).toBeTruthy();
```

```tsx
expect(await screen.findByRole("heading", { name: "AI 技能库" })).toBeTruthy();
expect(screen.getByText("在这里维护可用于生成和补全的 AI 技能。")).toBeTruthy();
```

- [ ] **Step 2: Run the focused skill-library test set**

Run:

```bash
npm run test --workspace @world/web -- app.spec.tsx workbench-shell.spec.tsx character-skill-library-page.spec.tsx ai-skill-library-page.spec.tsx
```

Expected: PASS

- [ ] **Step 3: Run the broader web regression slice**

Run:

```bash
npm run test --workspace @world/web -- character-page.spec.tsx character-library-page.spec.tsx card-page.spec.tsx world-dashboard-page.spec.tsx
```

Expected: PASS

- [ ] **Step 4: Run workspace typecheck**

Run:

```bash
npm run typecheck --workspace @world/web
```

Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add apps/web/src/__tests__/app.spec.tsx apps/web/src/__tests__/workbench-shell.spec.tsx apps/web/src/__tests__/character-skill-library-page.spec.tsx apps/web/src/__tests__/ai-skill-library-page.spec.tsx apps/web/src/styles.css
git commit -m "test: verify skill library crud flows"
```

---

## Spec Coverage Check

- Remove obsolete `/skills` page, nav item, and routes: Task 1
- Remove character/AI skill detail routes: Task 1
- Add missing API client methods on existing endpoints: Task 2
- Add a thin modal shell instead of a heavy abstraction: Task 2
- Deliver in-page character skill create/edit/delete: Task 3
- Deliver in-page AI skill create/edit/delete: Task 4
- Fix confirmed mojibake in skill-library-related navigation and copy: Tasks 1 and 5
- Cover CRUD flows, route removal, and clean Chinese copy with tests: Tasks 1, 3, 4, and 5

## Placeholder Scan

- No `TODO`, `TBD`, or deferred “implement later” steps remain.
- Every task includes explicit files, commands, and expected outcomes.
- All new method and component names are consistent across later tasks.
