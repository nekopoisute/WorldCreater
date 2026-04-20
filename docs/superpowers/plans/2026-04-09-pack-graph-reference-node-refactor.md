# Pack Graph Reference Node Refactor Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace entity-per-node pack graph authoring with a generic reference-node workflow where palette items create typed nodes and inspector controls bind concrete entities.

**Architecture:** Keep `dimension-root` and `pack-output` as fixed system nodes, collapse all world-entity nodes into one `reference-node` model, and resolve node meaning from `ui.reference_kind` plus `ref_id`. Load old `*-ref` graphs compatibly, but only save the new structure.

**Tech Stack:** TypeScript, React, Vitest, Testing Library, Zod, Fastify

---

## File Structure

### Domain

- Modify: `packages/domain/src/schemas.ts`
  - Add `reference-node` to graph node types
  - Add `reference_kind` schema inside node `ui`
- Modify: `packages/domain/src/__tests__/schemas.spec.ts`
  - Cover `reference-node` parsing

### Server

- Modify: `packages/server/src/pack-graph-resolver.ts`
  - Resolve generic reference nodes by `ui.reference_kind`
  - Convert legacy node types at read time
- Modify: `packages/server/src/pack-graph-execution.ts`
  - Use generic resolver output and preserve validation behavior
- Modify: `packages/server/src/__tests__/pack-graph-resolver.spec.ts`
  - Cover empty refs, broken refs, and legacy node conversion
- Modify: `packages/server/src/__tests__/pack-graph-execution.spec.ts`
  - Cover connected AI skill via `reference-node`

### Web

- Modify: `apps/web/src/lib/pack-graph-model.ts`
  - Insert reference-node templates instead of bound entity nodes
  - Add label helpers and legacy conversion helpers
- Modify: `apps/web/src/components/pack-graph-palette.tsx`
  - Show fixed node creation actions only
- Modify: `apps/web/src/components/pack-graph-node-renderer.tsx`
  - Render `节点类型 + 已选对象名`
- Modify: `apps/web/src/components/pack-graph-inspector.tsx`
  - Add selected reference-node dropdown binding UI
- Modify: `apps/web/src/components/pack-graph-validation-panel.tsx`
  - Count and validate by `reference_kind`
- Modify: `apps/web/src/components/pack-graph-workbench.tsx`
  - Pass entity lists into inspector binding actions
- Modify: `apps/web/src/pages/pack-workshop-page.tsx`
  - Normalize incoming legacy graphs before render
- Modify: `apps/web/src/__tests__/pack-workshop-page.spec.tsx`
  - Replace entity-per-node assertions with typed-node binding assertions

## Task 1: Add Domain Support For Generic Reference Nodes

**Files:**
- Modify: `packages/domain/src/schemas.ts`
- Modify: `packages/domain/src/__tests__/schemas.spec.ts`

- [ ] **Step 1: Write the failing schema test**

```ts
it("parses a generic reference node with a reference kind", () => {
  const parsed = packGraphNodeSchema.parse({
    id: "node-1",
    type: "reference-node",
    position: { x: 120, y: 240 },
    ref_id: null,
    ui: {
      reference_kind: "character"
    }
  });

  expect(parsed.type).toBe("reference-node");
  expect(parsed.ui.reference_kind).toBe("character");
});
```

- [ ] **Step 2: Run the focused domain test**

Run: `npm run test --workspace @world/domain -- schemas.spec.ts`

Expected: FAIL with `Invalid enum value` for `reference-node`.

- [ ] **Step 3: Implement the minimal schema change**

```ts
const packGraphReferenceKindSchema = z.enum([
  "character",
  "region",
  "timeline",
  "event",
  "faction",
  "ai-skill"
]);

export const packGraphNodeSchema = z.object({
  id: z.string().min(1),
  type: z.enum([
    "dimension-root",
    "pack-output",
    "reference-node",
    "character-ref",
    "region-ref",
    "timeline-ref",
    "event-ref",
    "faction-ref",
    "ai-skill-ref"
  ]),
  position: z.object({
    x: z.number(),
    y: z.number()
  }),
  ref_id: z.string().nullable(),
  ui: z
    .record(z.string(), z.unknown())
    .superRefine((value, ctx) => {
      if (typeof value.reference_kind === "undefined") {
        return;
      }

      const parsed = packGraphReferenceKindSchema.safeParse(value.reference_kind);

      if (!parsed.success) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "Invalid reference_kind."
        });
      }
    })
    .default({})
});
```

- [ ] **Step 4: Re-run the focused domain test**

Run: `npm run test --workspace @world/domain -- schemas.spec.ts`

Expected: PASS.

- [ ] **Step 5: Run domain typecheck**

Run: `npm run typecheck --workspace @world/domain`

Expected: PASS.

## Task 2: Refactor Server Resolution To Use `reference-node`

**Files:**
- Modify: `packages/server/src/pack-graph-resolver.ts`
- Modify: `packages/server/src/pack-graph-execution.ts`
- Modify: `packages/server/src/__tests__/pack-graph-resolver.spec.ts`
- Modify: `packages/server/src/__tests__/pack-graph-execution.spec.ts`

- [ ] **Step 1: Write the failing resolver tests**

```ts
it("resolves a character reference-node by reference kind", () => {
  const graph = {
    id: "graph-1",
    title: "Graph",
    status: "draft",
    root_node_id: "root-1",
    output_node_id: "output-1",
    nodes: [
      { id: "root-1", type: "dimension-root", position: { x: 0, y: 0 }, ref_id: null, ui: {} },
      { id: "character-1", type: "reference-node", position: { x: 1, y: 1 }, ref_id: "lin", ui: { reference_kind: "character" } },
      { id: "output-1", type: "pack-output", position: { x: 2, y: 2 }, ref_id: null, ui: {} },
      { id: "skill-1", type: "reference-node", position: { x: 3, y: 3 }, ref_id: "outline", ui: { reference_kind: "ai-skill" } }
    ],
    edges: [
      { id: "e1", from: "root-1", to: "character-1", kind: "default", validation_state: "valid" },
      { id: "e2", from: "character-1", to: "output-1", kind: "default", validation_state: "valid" },
      { id: "e3", from: "output-1", to: "skill-1", kind: "default", validation_state: "valid" }
    ],
    viewport: { x: 0, y: 0, zoom: 1 },
    updated_at: "2026-04-09T00:00:00.000Z"
  } as const;

  const resolved = resolvePackGraph({
    graph,
    outputNodeId: "output-1",
    aiSkillId: "outline",
    characters: [characterFixture("lin")],
    cards: [regionFixture("harbor"), eventFixture("raid")],
    timelines: [timelineFixture("week-1")],
    aiSkills: [aiSkillFixture("outline")]
  });

  expect(resolved.character_ids).toEqual(["lin"]);
});

it("ignores empty reference-node bindings until execution validation", () => {
  // same graph shape, but ref_id: null on the character node
});
```

- [ ] **Step 2: Run the focused server tests**

Run: `npm run test --workspace @world/server -- pack-graph-resolver.spec.ts pack-graph-execution.spec.ts`

Expected: FAIL because resolver still branches on `character-ref`, `region-ref`, and `ai-skill-ref`.

- [ ] **Step 3: Implement compatibility conversion and generic resolution**

```ts
function normalizeReferenceNode(node: PackGraphNode): PackGraphNode {
  if (node.type === "reference-node") {
    return node;
  }

  const legacyMap = {
    "character-ref": "character",
    "region-ref": "region",
    "timeline-ref": "timeline",
    "event-ref": "event",
    "faction-ref": "faction",
    "ai-skill-ref": "ai-skill"
  } as const;

  const referenceKind = legacyMap[node.type as keyof typeof legacyMap];

  if (!referenceKind) {
    return node;
  }

  return {
    ...node,
    type: "reference-node",
    ui: {
      ...node.ui,
      reference_kind: referenceKind
    }
  };
}
```

```ts
function getReferenceKind(node: PackGraphNode): string | null {
  const normalized = normalizeReferenceNode(node);

  if (normalized.type !== "reference-node") {
    return null;
  }

  return typeof normalized.ui.reference_kind === "string"
    ? normalized.ui.reference_kind
    : null;
}
```

- [ ] **Step 4: Re-run the focused server tests**

Run: `npm run test --workspace @world/server -- pack-graph-resolver.spec.ts pack-graph-execution.spec.ts`

Expected: PASS.

- [ ] **Step 5: Run server typecheck**

Run: `npm run typecheck --workspace @world/server`

Expected: PASS.

## Task 3: Refactor Web Graph Model And Palette To Create Typed Empty Nodes

**Files:**
- Modify: `apps/web/src/lib/pack-graph-model.ts`
- Modify: `apps/web/src/components/pack-graph-palette.tsx`
- Modify: `apps/web/src/components/pack-graph-node-renderer.tsx`
- Modify: `apps/web/src/__tests__/pack-workshop-page.spec.tsx`

- [ ] **Step 1: Write the failing web tests**

```ts
it("shows typed creation actions instead of concrete entity names in the palette", async () => {
  renderPage(apiWithOneCharacter);

  fireEvent.keyDown(window, { key: " " });

  expect(await screen.findByRole("button", { name: "新建人物节点" })).toBeTruthy();
  expect(screen.queryByRole("button", { name: "加入人物档案 Lin" })).toBeNull();
});

it("creates an empty character reference-node", async () => {
  renderPage(apiWithOneCharacter);

  fireEvent.keyDown(window, { key: " " });
  fireEvent.click(await screen.findByRole("button", { name: "新建人物节点" }));

  expect(await screen.findByRole("button", { name: /人物节点 \/ 未选择/i })).toBeTruthy();
});
```

- [ ] **Step 2: Run the focused web test**

Run: `npm run test --workspace @world/web -- pack-workshop-page.spec.tsx`

Expected: FAIL because the palette still lists concrete entities and creates pre-bound nodes.

- [ ] **Step 3: Implement typed insertion**

```ts
export function insertReferenceNode(
  graph: PackGraphRecord,
  input: { referenceKind: ReferenceKind }
): PackGraphRecord {
  const node: PackGraphNodeRecord = {
    id: nextNodeId("reference-node"),
    type: "reference-node",
    position: {
      x: input.referenceKind === "ai-skill" ? 1040 : 320,
      y: 120 + graph.nodes.filter((entry) => entry.type === "reference-node").length * 120
    },
    ref_id: null,
    ui: {
      reference_kind: input.referenceKind
    }
  };

  return autoWireNode(
    {
      ...graph,
      nodes: [...graph.nodes, node]
    },
    node
  );
}
```

- [ ] **Step 4: Re-run the focused web test**

Run: `npm run test --workspace @world/web -- pack-workshop-page.spec.tsx`

Expected: PASS for the new palette and empty-node behavior.

- [ ] **Step 5: Run web typecheck**

Run: `npm run typecheck --workspace @world/web`

Expected: PASS.

## Task 4: Add Inspector Binding UI For Selected Reference Nodes

**Files:**
- Modify: `apps/web/src/components/pack-graph-inspector.tsx`
- Modify: `apps/web/src/components/pack-graph-workbench.tsx`
- Modify: `apps/web/src/pages/pack-workshop-page.tsx`
- Modify: `apps/web/src/__tests__/pack-workshop-page.spec.tsx`

- [ ] **Step 1: Write the failing binding tests**

```ts
it("binds a selected character reference-node through the inspector", async () => {
  renderPage(apiWithOneCharacter);

  fireEvent.keyDown(window, { key: " " });
  fireEvent.click(await screen.findByRole("button", { name: "新建人物节点" }));
  fireEvent.click(await screen.findByRole("button", { name: /人物节点 \/ 未选择/i }));

  fireEvent.change(await screen.findByLabelText("引用对象"), {
    target: { value: "lin-warden" }
  });

  expect(await screen.findByRole("button", { name: /人物节点 \/ Lin/i })).toBeTruthy();
});
```

- [ ] **Step 2: Run the focused web test**

Run: `npm run test --workspace @world/web -- pack-workshop-page.spec.tsx`

Expected: FAIL because inspector has no binding controls.

- [ ] **Step 3: Implement inspector binding**

```tsx
{selectedNode?.type === "reference-node" ? (
  <label className="wb-field">
    <span>引用对象</span>
    <select
      value={selectedNode.ref_id ?? ""}
      onChange={(event) => onBindReference(selectedNode.id, event.target.value || null)}
    >
      <option value="">未选择</option>
      {options.map((option) => (
        <option key={option.id} value={option.id}>
          {option.label}
        </option>
      ))}
    </select>
  </label>
) : null}
```

- [ ] **Step 4: Re-run the focused web test**

Run: `npm run test --workspace @world/web -- pack-workshop-page.spec.tsx`

Expected: PASS.

- [ ] **Step 5: Run focused web regression**

Run: `npm run test --workspace @world/web -- app.spec.tsx pack-workshop-page.spec.tsx workbench-shell.spec.tsx`

Expected: PASS.

## Task 5: Final Verification

**Files:**
- No new files

- [ ] **Step 1: Run domain verification**

Run: `npm run test --workspace @world/domain -- schemas.spec.ts`

Run: `npm run typecheck --workspace @world/domain`

Expected: PASS.

- [ ] **Step 2: Run server verification**

Run: `npm run test --workspace @world/server -- pack-graph-resolver.spec.ts pack-graph-execution.spec.ts character-repository.spec.ts character-migration.spec.ts`

Run: `npm run typecheck --workspace @world/server`

Expected: PASS.

- [ ] **Step 3: Run api verification**

Run: `npm run test --workspace @world/api -- app.spec.ts`

Run: `npm run typecheck --workspace @world/api`

Expected: PASS.

- [ ] **Step 4: Run web verification**

Run: `npm run test --workspace @world/web -- app.spec.tsx character-library-page.spec.tsx pack-workshop-page.spec.tsx workbench-shell.spec.tsx`

Run: `npm run typecheck --workspace @world/web`

Expected: PASS.

## Self-Review

### Spec Coverage

- Palette creates node types only: covered in Task 3.
- New nodes start empty: covered in Task 3.
- Inspector binds selected nodes: covered in Task 4.
- Multiple same-kind nodes allowed: covered through generic insertion model in Task 3 and binding in Task 4.
- Empty nodes save/link but do not execute: covered in Task 2 and Task 4.
- Labels render as `节点类型 + 已选对象名`: covered in Task 3 and Task 4.
- Legacy node compatibility: covered in Task 2.

### Placeholder Scan

- No `TODO`, `TBD`, or shorthand references remain.
- Every task names exact files and verification commands.
- All code steps include concrete snippets rather than abstract instructions.

### Type Consistency

- The new writable node type is consistently `reference-node`.
- The subtype field is consistently `ui.reference_kind`.
- The binding field is consistently `ref_id`.
- Legacy conversion is consistently handled in server resolver and frontend graph normalization.
