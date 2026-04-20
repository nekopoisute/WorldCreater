# Dimension Workbench Dynamic Indexing Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Convert the dimension workbench's index-like inputs to dynamic selectors, make template-owned title data read-only, add evidence deletion, and clean touched workbench copy into Chinese.

**Architecture:** Keep the existing dimension record schema and staged AI workflow, but change the web interaction layer so entity-bound evidence rows read from the world entity index and dimension-bound reference fields read from the shared 25-dimension template catalog. Reuse the existing entity index API and the domain template metadata rather than introducing a new global form framework.

**Tech Stack:** TypeScript, React, React Router, Vitest, Testing Library, shared `@world/domain` metadata, existing web `ApiClient`

---

## File Structure

### Web

- Modify: `apps/web/src/__tests__/dimension-page.spec.tsx`
  - Replace raw ID typing expectations with dynamic entity and dimension selection assertions.
- Modify: `apps/web/src/pages/dimension-page.tsx`
  - Load entity options and pass them into the dimension workspace.
- Modify: `apps/web/src/components/dimension-workspace.tsx`
  - Remove editable title input and thread entity / dimension options into child panels.
- Modify: `apps/web/src/components/dimension-structure-panel.tsx`
  - Render dimension-driven selectors for `affects` and `depends_on`; keep non-index fields lightweight.
- Modify: `apps/web/src/components/dimension-evidence-panel.tsx`
  - Replace manual `entity_id` entry with dynamic entity selection and add delete actions.
- Modify: `apps/web/src/components/dimension-essay-panel.tsx`
  - Clean touched copy if still English.
- Modify: `apps/web/src/components/dimension-ai-panel.tsx`
  - Clean touched copy if still English.
- Modify: `apps/web/src/components/entity-select.tsx`
  - Extend the existing selector so the workbench can reuse it with Chinese placeholder text and stable labels.
- Modify: `apps/web/src/lib/dimension-workbench.ts`
  - Add helpers for dimension reference updates and evidence deletion.

### Domain

- Modify: `packages/domain/src/dimensions.ts`
  - Fix the specific touched labels / hints / group labels used by the workbench if they are still mojibake.

---

### Task 1: Lock The New Interaction Model With Failing Web Tests

**Files:**
- Modify: `apps/web/src/__tests__/dimension-page.spec.tsx`

- [ ] **Step 1: Write failing tests for dynamic entity selection, evidence deletion, dimension reference selection, and read-only title**

Add these tests to `apps/web/src/__tests__/dimension-page.spec.tsx`:

```tsx
it("uses dynamic entity options for evidence rows and allows deleting them", async () => {
  const api = {
    getWorld: vi.fn().mockResolvedValue({
      id: "glass-harbor",
      title: "Glass Harbor",
      summary: "Tidebound intrigue"
    }),
    listDimensions: vi.fn().mockResolvedValue([]),
    listEntities: vi.fn().mockResolvedValue([
      {
        id: "tide-oracle",
        kind: "character",
        name: "Tide Oracle",
        summary: "A living witness"
      },
      {
        id: "harbor-myth",
        kind: "rule",
        name: "Harbor Myth",
        summary: "Canonical doctrine"
      }
    ]),
    saveDimension: vi.fn(),
    suggestDimensionStructure: vi.fn(),
    suggestDimensionEssay: vi.fn(),
    suggestDimensionEvidence: vi.fn()
  };

  render(
    <MemoryRouter
      initialEntries={["/worlds/glass-harbor/dimensions/origin-myth"]}
      future={{ v7_relativeSplatPath: true, v7_startTransition: true }}
    >
      <Routes>
        <Route
          path="/worlds/:worldId/dimensions/:dimensionId"
          element={<DimensionPage api={api as never} />}
        />
      </Routes>
    </MemoryRouter>
  );

  expect(await screen.findByRole("heading", { name: "起源母题" })).toBeTruthy();
  expect(screen.queryByDisplayValue("起源母题")).toBeNull();

  fireEvent.click(screen.getByRole("button", { name: "添加直接证据" }));

  fireEvent.change(screen.getByLabelText("证据实体"), {
    target: { value: "tide-oracle" }
  });
  fireEvent.change(screen.getByLabelText("证据说明"), {
    target: { value: "直接证据" }
  });

  expect(screen.getByDisplayValue("tide-oracle")).toBeTruthy();
  expect(screen.getByRole("option", { name: "Tide Oracle" })).toBeTruthy();

  fireEvent.click(screen.getByRole("button", { name: "删除证据" }));
  expect(screen.queryByDisplayValue("tide-oracle")).toBeNull();
});
```

```tsx
it("uses canonical dimension options for affects and depends_on", async () => {
  const api = {
    getWorld: vi.fn().mockResolvedValue({
      id: "glass-harbor",
      title: "Glass Harbor",
      summary: "Tidebound intrigue"
    }),
    listDimensions: vi.fn().mockResolvedValue([]),
    listEntities: vi.fn().mockResolvedValue([]),
    saveDimension: vi.fn(),
    suggestDimensionStructure: vi.fn(),
    suggestDimensionEssay: vi.fn(),
    suggestDimensionEvidence: vi.fn()
  };

  render(
    <MemoryRouter
      initialEntries={["/worlds/glass-harbor/dimensions/origin-myth"]}
      future={{ v7_relativeSplatPath: true, v7_startTransition: true }}
    >
      <Routes>
        <Route
          path="/worlds/:worldId/dimensions/:dimensionId"
          element={<DimensionPage api={api as never} />}
        />
      </Routes>
    </MemoryRouter>
  );

  fireEvent.click(await screen.findByRole("checkbox", { name: "权力结构" }));
  fireEvent.click(screen.getByRole("checkbox", { name: "时代气压" }));
  fireEvent.click(screen.getByRole("button", { name: "保存维度" }));

  await waitFor(() =>
    expect(api.saveDimension).toHaveBeenCalledWith(
      "glass-harbor",
      "origin-myth",
      expect.objectContaining({
        structure: expect.objectContaining({
          affects: ["power-structure"],
          depends_on: ["era-pressure"]
        })
      })
    )
  );
});
```

- [ ] **Step 2: Run the focused test file and verify it fails for the expected reasons**

Run: `npm --prefix '.worktrees\worldbuilding-tool' run test --workspace @world/web -- dimension-page.spec.tsx`

Expected: FAIL because:

- `DimensionPage` does not load `listEntities`
- the evidence panel still exposes raw `entity_id` entry instead of dynamic selection
- evidence rows cannot be deleted
- the title is still rendered as an editable input
- `affects` / `depends_on` are not rendered from canonical dimension options

- [ ] **Step 3: Commit the red test state**

```bash
git -C '.worktrees\worldbuilding-tool' add apps/web/src/__tests__/dimension-page.spec.tsx
git -C '.worktrees\worldbuilding-tool' commit -m "test: cover dynamic dimension indexing workflow"
```

---

### Task 2: Thread Dynamic Entity And Dimension Sources Through The Page

**Files:**
- Modify: `apps/web/src/pages/dimension-page.tsx`
- Modify: `apps/web/src/components/dimension-workspace.tsx`
- Modify: `apps/web/src/lib/dimension-workbench.ts`

- [ ] **Step 1: Update the page contract to load entity options**

Change the page API surface in `apps/web/src/pages/dimension-page.tsx`:

```tsx
export function DimensionPage({
  api
}: {
  api: Pick<
    ApiClient,
    | "getWorld"
    | "listDimensions"
    | "listEntities"
    | "saveDimension"
    | "suggestDimensionStructure"
    | "suggestDimensionEssay"
    | "suggestDimensionEvidence"
  >;
}) {
  const [entityOptions, setEntityOptions] = useState<EntityIndexEntryRecord[]>([]);
```

- [ ] **Step 2: Load world, dimension records, and entity index together**

Update the loader in `apps/web/src/pages/dimension-page.tsx`:

```tsx
async function loadDimension() {
  const [nextWorld, dimensions, entities] = await Promise.all([
    api.getWorld(worldId),
    api.listDimensions(worldId),
    api.listEntities(worldId)
  ]);

  if (!isActive) {
    return;
  }

  const definition = getDimensionDefinition(dimensionId);
  const normalizedDimensionId = normalizeDimensionId(dimensionId);

  setWorld(nextWorld);
  setEntityOptions(entities);
  setRecord(
    dimensions.find((entry) => entry.dimension_id === normalizedDimensionId) ??
      dimensions.find((entry) => entry.dimension_id === dimensionId) ??
      (definition ? createBlankDimensionRecord(definition) : null)
  );
}
```

- [ ] **Step 3: Pass entity options and canonical dimension options into the workspace**

Add the props in `apps/web/src/pages/dimension-page.tsx`:

```tsx
<DimensionWorkspace
  template={template}
  record={record}
  entityOptions={entityOptions}
  dimensionOptions={dimensionTemplateList.filter((entry) => entry.id !== template.id)}
  onChange={setRecord}
  // existing save / suggest handlers stay here
/>
```

Add the matching prop contract in `apps/web/src/components/dimension-workspace.tsx`:

```tsx
export function DimensionWorkspace({
  template,
  record,
  entityOptions,
  dimensionOptions,
  onChange,
  onSave,
  onSuggestThesis,
  onSuggestDefinition,
  onSuggestEvidence
}: {
  template: DimensionTemplateDefinition;
  record: DimensionRecordRecord;
  entityOptions: EntityIndexEntryRecord[];
  dimensionOptions: DimensionTemplateDefinition[];
  onChange(record: DimensionRecordRecord): void;
  onSave(): Promise<void>;
  onSuggestThesis(): Promise<void>;
  onSuggestDefinition(): Promise<void>;
  onSuggestEvidence(): Promise<void>;
}) {
```

- [ ] **Step 4: Add state helpers for indexed fields and evidence deletion**

Extend `apps/web/src/lib/dimension-workbench.ts`:

```ts
export function toggleDimensionReference(
  record: DimensionRecordRecord,
  fieldId: "affects" | "depends_on",
  dimensionId: string
): DimensionRecordRecord {
  const current = record.structure[fieldId];
  const next = current.includes(dimensionId)
    ? current.filter((entry) => entry !== dimensionId)
    : [...current, dimensionId];

  return updateStructureField(record, fieldId, next);
}

export function updateEvidenceEntity(
  record: DimensionRecordRecord,
  evidenceId: string,
  entity: EntityIndexEntryRecord | null
): DimensionRecordRecord {
  return {
    ...record,
    evidence: record.evidence.map((entry) =>
      entry.id === evidenceId
        ? {
            ...entry,
            entity_id: entity?.id ?? "",
            entity_kind: entity?.kind ?? entry.entity_kind
          }
        : entry
    )
  };
}

export function removeEvidenceRow(
  record: DimensionRecordRecord,
  evidenceId: string
): DimensionRecordRecord {
  return {
    ...record,
    evidence: record.evidence.filter((entry) => entry.id !== evidenceId)
  };
}
```

- [ ] **Step 5: Run the focused test file and verify the failures move into the unimplemented panels**

Run: `npm --prefix '.worktrees\worldbuilding-tool' run test --workspace @world/web -- dimension-page.spec.tsx`

Expected: FAIL, but now because the structure / evidence panels still render the old controls.

- [ ] **Step 6: Commit the data-flow wiring**

```bash
git -C '.worktrees\worldbuilding-tool' add apps/web/src/pages/dimension-page.tsx apps/web/src/components/dimension-workspace.tsx apps/web/src/lib/dimension-workbench.ts
git -C '.worktrees\worldbuilding-tool' commit -m "feat: thread dynamic options into dimension workspace"
```

---

### Task 3: Replace Raw Index Inputs With Dynamic Selectors

**Files:**
- Modify: `apps/web/src/components/entity-select.tsx`
- Modify: `apps/web/src/components/dimension-structure-panel.tsx`
- Modify: `apps/web/src/components/dimension-evidence-panel.tsx`

- [ ] **Step 1: Extend the reusable entity selector for Chinese placeholder text**

Update `apps/web/src/components/entity-select.tsx`:

```tsx
export function EntitySelect({
  entities,
  value,
  onChange,
  label,
  placeholder = "选择实体"
}: {
  entities: EntityIndexEntryRecord[];
  value: string;
  onChange(value: string): void;
  label: string;
  placeholder?: string;
}) {
  return (
    <label className="wb-field">
      <span>{label}</span>
      <select
        aria-label={label}
        value={value}
        onChange={(event) => onChange(event.target.value)}
      >
        <option value="">{placeholder}</option>
        {entities.map((entity) => (
          <option key={entity.id} value={entity.id}>
            {entity.name}
          </option>
        ))}
      </select>
    </label>
  );
}
```

- [ ] **Step 2: Render dimension-driven controls for `affects` and `depends_on`**

Update `apps/web/src/components/dimension-structure-panel.tsx`:

```tsx
export function DimensionStructurePanel({
  record,
  dimensionOptions,
  onChange,
  onSuggestThesis
}: {
  record: DimensionRecordRecord;
  dimensionOptions: DimensionTemplateDefinition[];
  onChange(record: DimensionRecordRecord): void;
  onSuggestThesis(): Promise<void>;
}) {
  const affectsField = structureFieldMap.affects;
  const dependsOnField = structureFieldMap.depends_on;
```

Replace the raw list editing for those two fields with checkbox groups:

```tsx
<section className="workspace-sidecard">
  <p className="wb-kicker">{affectsField.label}</p>
  <div className="dimension-reference-grid">
    {dimensionOptions.map((option) => (
      <label key={`affects-${option.id}`} className="wb-checkbox">
        <input
          type="checkbox"
          checked={record.structure.affects.includes(option.id)}
          onChange={() => onChange(toggleDimensionReference(record, "affects", option.id))}
        />
        <span>{option.title}</span>
      </label>
    ))}
  </div>
</section>

<section className="workspace-sidecard">
  <p className="wb-kicker">{dependsOnField.label}</p>
  <div className="dimension-reference-grid">
    {dimensionOptions.map((option) => (
      <label key={`depends-on-${option.id}`} className="wb-checkbox">
        <input
          type="checkbox"
          checked={record.structure.depends_on.includes(option.id)}
          onChange={() =>
            onChange(toggleDimensionReference(record, "depends_on", option.id))
          }
        />
        <span>{option.title}</span>
      </label>
    ))}
  </div>
</section>
```

- [ ] **Step 3: Replace raw evidence ID entry with filtered entity selection and add deletion**

Update `apps/web/src/components/dimension-evidence-panel.tsx`:

```tsx
export function DimensionEvidencePanel({
  record,
  entityOptions,
  onChange,
  onSuggestEvidence
}: {
  record: DimensionRecordRecord;
  entityOptions: EntityIndexEntryRecord[];
  onChange(record: DimensionRecordRecord): void;
  onSuggestEvidence(): Promise<void>;
}) {
  const directEvidence = record.evidence.filter((entry) => entry.group_id === "direct");
```

For each row, filter by allowed kinds and reuse `EntitySelect`:

```tsx
const allowedKinds = dimensionEvidenceGroupCatalog.find(
  (group) => group.id === entry.group_id
)?.allowedEntityKinds ?? [];

const selectableEntities = entityOptions.filter((entity) =>
  allowedKinds.includes(entity.kind)
);

const selectedEntity =
  selectableEntities.find((entity) => entity.id === entry.entity_id) ?? null;
```

Render the row:

```tsx
<article key={entry.id} className="workspace-sidecard">
  <EntitySelect
    entities={selectableEntities}
    value={entry.entity_id}
    label="证据实体"
    placeholder="选择实体"
    onChange={(nextId) => {
      const nextEntity =
        selectableEntities.find((entity) => entity.id === nextId) ?? null;
      onChange(updateEvidenceEntity(record, entry.id, nextEntity));
    }}
  />
  <label className="wb-field">
    <span>证据说明</span>
    <textarea
      aria-label="证据说明"
      rows={3}
      value={entry.note}
      onChange={(event) =>
        onChange({
          ...record,
          evidence: record.evidence.map((candidate) =>
            candidate.id === entry.id
              ? { ...candidate, note: event.target.value }
              : candidate
          )
        })
      }
    />
  </label>
  <button
    className="wb-button wb-button--ghost wb-button--compact"
    type="button"
    onClick={() => onChange(removeEvidenceRow(record, entry.id))}
  >
    删除证据
  </button>
</article>
```

- [ ] **Step 4: Run the focused test file and verify it passes**

Run: `npm --prefix '.worktrees\worldbuilding-tool' run test --workspace @world/web -- dimension-page.spec.tsx`

Expected: PASS with dynamic entity selection, dimension reference selection, evidence deletion, and the existing staged suggestion coverage intact.

- [ ] **Step 5: Commit the selector conversion**

```bash
git -C '.worktrees\worldbuilding-tool' add apps/web/src/components/entity-select.tsx apps/web/src/components/dimension-structure-panel.tsx apps/web/src/components/dimension-evidence-panel.tsx
git -C '.worktrees\worldbuilding-tool' commit -m "feat: use dynamic selectors in dimension workbench"
```

---

### Task 4: Make Template Title Read-Only And Repair Touched Chinese Copy

**Files:**
- Modify: `apps/web/src/components/dimension-workspace.tsx`
- Modify: `apps/web/src/components/dimension-essay-panel.tsx`
- Modify: `apps/web/src/components/dimension-ai-panel.tsx`
- Modify: `packages/domain/src/dimensions.ts`
- Modify: `apps/web/src/__tests__/dimension-page.spec.tsx`

- [ ] **Step 1: Remove the editable title field from the workspace**

Update `apps/web/src/components/dimension-workspace.tsx` by deleting the title input block and keeping only summary editing:

```tsx
<section className="wb-card">
  <div className="workspace-form">
    <label className="wb-field">
      <span>总览摘要</span>
      <textarea
        rows={4}
        value={record.summary}
        onChange={(event) =>
          onChange({
            ...record,
            summary: event.target.value
          })
        }
      />
    </label>
  </div>
</section>
```

- [ ] **Step 2: Normalize touched panel copy into Chinese**

Apply these text-level changes:

In `apps/web/src/components/dimension-workspace.tsx`:

```tsx
{record.summary || "先用一句话定义这一维度当前的世界结论。"}
<span>{record.review.progress}% 完成</span>
<span>{record.review.issue_count} 个待处理点</span>
<button className="wb-button" type="button" onClick={() => void onSave()}>
  保存维度
</button>
```

In `apps/web/src/components/dimension-essay-panel.tsx`:

```tsx
<p className="wb-kicker">论述层</p>
<h2>长文解释</h2>
<button ...>生成定义建议</button>
```

In `apps/web/src/components/dimension-ai-panel.tsx`:

```tsx
<p className="wb-kicker">AI 建议区</p>
<h2>AI 只在这里起草，不直接改写正文</h2>
<p className="wb-lead">当前还没有暂存建议。</p>
```

- [ ] **Step 3: Fix the specific touched shared metadata labels in `packages/domain/src/dimensions.ts`**

Repair the entries used directly by the dimension workbench panels so they read as clean Chinese:

```ts
export const dimensionFieldCatalog = [
  {
    id: "thesis",
    label: "核心论题",
    hint: "用一句话概括这一维度当前最核心的判断。",
    control: "textarea"
  },
  {
    id: "current_conclusion",
    label: "当前结论",
    hint: "记录团队目前阶段性的结论，后续可随证据迭代。",
    control: "textarea"
  },
  {
    id: "affects",
    label: "影响维度",
    hint: "选择会被这一维度直接影响的其他维度。",
    control: "string-list"
  },
  {
    id: "depends_on",
    label: "依赖维度",
    hint: "选择这一维度成立所依赖的其他维度。",
    control: "string-list"
  },
  {
    id: "open_points",
    label: "待解问题",
    hint: "保留尚未确认、需要继续调查的问题。",
    control: "string-list"
  }
] as const satisfies readonly DimensionFieldDefinition[];
```

Also repair the touched section and evidence labels:

```ts
export const dimensionEssaySectionCatalog = [
  { id: "definition", label: "定义", promptHint: "定义这一维度在本世界中的边界与判断标准。" },
  { id: "operation", label: "运作机制", promptHint: "描述它如何在日常与关键节点中真实运作。" },
  { id: "exceptions", label: "例外情况", promptHint: "记录哪些角色、地点或条件会形成例外。" },
  { id: "typical_scenes", label: "典型场景", promptHint: "写出能直接体现这一维度的情境片段。" },
  { id: "misreading", label: "常见误读", promptHint: "说明外来者或其他群体最常见的误解。" },
  { id: "narrative_value", label: "叙事价值", promptHint: "解释这一维度如何制造冲突与剧情推进。" }
] as const satisfies readonly DimensionEssaySectionDefinition[];

export const dimensionEvidenceGroupCatalog = [
  { id: "direct", label: "直接证据", allowedEntityKinds: defaultEvidenceAllowedEntityKinds },
  { id: "indirect", label: "间接证据", allowedEntityKinds: defaultEvidenceAllowedEntityKinds },
  { id: "exception", label: "反例证据", allowedEntityKinds: defaultEvidenceAllowedEntityKinds }
] as const satisfies readonly DimensionEvidenceGroupDefinition[];
```

- [ ] **Step 4: Run focused regression verification**

Run: `npm --prefix '.worktrees\worldbuilding-tool' run test --workspace @world/web -- dimension-page.spec.tsx`

Run: `npm --prefix '.worktrees\worldbuilding-tool' run test --workspace @world/web -- dimension-catalog-page.spec.tsx`

Run: `npm --prefix '.worktrees\worldbuilding-tool' run typecheck --workspace @world/web`

Run: `npm --prefix '.worktrees\worldbuilding-tool' run typecheck --workspace @world/domain`

Expected: PASS across the touched workspaces with no raw ID entry left in the dimension workbench interaction path.

- [ ] **Step 5: Commit the final pass**

```bash
git -C '.worktrees\worldbuilding-tool' add apps/web/src/components/dimension-workspace.tsx apps/web/src/components/dimension-essay-panel.tsx apps/web/src/components/dimension-ai-panel.tsx packages/domain/src/dimensions.ts apps/web/src/__tests__/dimension-page.spec.tsx
git -C '.worktrees\worldbuilding-tool' commit -m "feat: make dimension indexing dynamic"
```
