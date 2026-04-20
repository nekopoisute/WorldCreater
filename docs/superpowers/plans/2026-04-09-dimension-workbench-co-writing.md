# Dimension Workbench Co-Writing Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the legacy dimension note editor with a layered 25-dimension workbench that supports structure, essay, evidence, and staged LLM co-writing suggestions.

**Architecture:** Move dimension definitions and layered record schemas into `@world/domain`, migrate `@world/server` from note-shaped persistence to layered records with compatibility mapping, then expose the new contract through API and rebuild the web dimension workspace around one generic template-driven workbench. Keep the 5-group / 25-dimension framework intact, store LLM output in a non-canonical suggestion workspace, and require explicit adoption before suggestions affect saved content.

**Tech Stack:** TypeScript, Zod, Fastify, React, React Router, Vitest, Testing Library

---

## File Structure

### Domain

- Create: `packages/domain/src/dimensions.ts`
  - Define the corrected 25-dimension catalog, Chinese labels, field catalog, essay section catalog, evidence group catalog, and template configs
- Modify: `packages/domain/src/schemas.ts`
  - Replace `dimensionNoteSchema` with layered dimension record, review state, evidence rows, and suggestion workspace schemas
- Modify: `packages/domain/src/index.ts`
  - Re-export the new dimension schemas, template helpers, and types
- Modify: `packages/domain/src/__tests__/schemas.spec.ts`
  - Cover layered record parsing and template-driven schema assumptions

### Server

- Modify: `packages/server/src/dimension-repository.ts`
  - Load legacy note files, migrate them into layered records in memory, save only the new record shape, and keep world manifest timestamps updated
- Create: `packages/server/src/dimension-progress.ts`
  - Compute review status, issue count, and progress from structure / essay / evidence completion
- Modify: `packages/server/src/index.ts`
  - Re-export new dimension helpers
- Create: `packages/server/src/__tests__/dimension-repository.spec.ts`
  - Verify migration, save, sort, and progress behavior
- Create: `packages/server/src/__tests__/dimension-progress.spec.ts`
  - Verify deterministic progress and review-state derivation

### LLM

- Modify: `packages/llm/src/contracts.ts`
  - Add dimension co-writing input/output contracts and provider methods
- Modify: `packages/llm/src/provider-registry.ts`
  - Route dimension co-writing requests by provider
- Modify: `packages/llm/src/providers/fake-adapter.ts`
  - Return deterministic structure / essay / evidence suggestions for tests
- Create: `packages/llm/src/__tests__/dimension-cowriting.spec.ts`
  - Verify fake-provider suggestion payloads

### API

- Modify: `apps/api/src/routes/dimensions.ts`
  - Serve the layered dimension record and accept layered saves
- Create: `apps/api/src/routes/dimension-ai.ts`
  - Add scoped co-writing endpoints for structure fields, essay sections, evidence suggestions, and review
- Modify: `apps/api/src/app.ts`
  - Register the new dimension AI routes
- Modify: `apps/api/src/__tests__/app.spec.ts`
  - Cover layered dimension save/list and dimension AI suggestion routes

### Web Data Layer

- Modify: `apps/web/src/lib/api-client.ts`
  - Replace `DimensionNoteRecord` with layered dimension record types and suggestion payloads
- Modify: `apps/web/src/lib/worldbuilding-catalog.ts`
  - Stop hardcoding garbled labels, import shared dimension config, and derive starter prompts from the shared catalog
- Create: `apps/web/src/lib/dimension-workbench.ts`
  - Add blank-record builders, suggestion-adoption helpers, evidence-row factories, and section completion helpers
- Modify: `apps/web/src/pages/dimension-catalog-page.tsx`
  - Show layered progress, issue count, and empty-state cues by dimension
- Modify: `apps/web/src/__tests__/dimension-page.spec.tsx`
  - Replace the legacy note expectations with layered workbench expectations
- Create: `apps/web/src/__tests__/dimension-catalog-page.spec.tsx`
  - Verify progress badges and corrected Chinese copy

### Web Interaction Layer

- Modify: `apps/web/src/pages/dimension-page.tsx`
  - Load the shared template, blank layered record, and dimension suggestions
- Modify: `apps/web/src/components/dimension-workspace.tsx`
  - Turn the old note editor into the top-level layered workbench shell
- Create: `apps/web/src/components/dimension-structure-panel.tsx`
  - Render template-driven structure fields
- Create: `apps/web/src/components/dimension-essay-panel.tsx`
  - Render section-based paper-board editing
- Create: `apps/web/src/components/dimension-evidence-panel.tsx`
  - Manage direct / indirect / exception evidence groups
- Create: `apps/web/src/components/dimension-ai-panel.tsx`
  - Show staged suggestions and adoption actions
- Modify: `apps/web/src/styles.css`
  - Add workbench layout, layered cards, and review-state styles

## Task 1: Add Shared Dimension Catalog And Layered Record Schemas

**Files:**
- Create: `packages/domain/src/dimensions.ts`
- Modify: `packages/domain/src/schemas.ts`
- Modify: `packages/domain/src/index.ts`
- Modify: `packages/domain/src/__tests__/schemas.spec.ts`

- [ ] **Step 1: Write the failing domain tests for the new dimension catalog and record shape**

```ts
import {
  dimensionRecordSchema,
  dimensionTemplateCatalog,
  dimensionSuggestionWorkspaceSchema
} from "../index";

it("defines the corrected identity friction and wonder system templates", () => {
  expect(dimensionTemplateCatalog["identity-friction"].title).toBe("身份摩擦");
  expect(dimensionTemplateCatalog["wonder-system"].essaySections).toContain(
    "operation"
  );
});

it("parses a layered dimension record", () => {
  const parsed = dimensionRecordSchema.parse({
    dimension_id: "origin-myth",
    title: "起源母题",
    summary: "港口把自己解释成一次被允许的复苏。",
    structure: {
      thesis: "复苏神话为当前统治提供合法性。",
      current_conclusion: "神话仍在被祭司垄断解释。",
      preconditions: ["必须保留潮汐圣所"],
      carriers: ["祭司团", "港务议会"],
      main_tensions: ["旧口述与新编年史冲突"],
      failure_effects: ["统治失去神授来源"],
      affects: ["belief-ritual", "power-structure"],
      depends_on: ["era-pressure"],
      open_points: ["第一版叙事是谁删改的"]
    },
    essay: {
      definition: "这套神话解释了港口为何被允许存在。",
      operation: "祭典通过潮汐重演神话并分配解释权。",
      exceptions: "",
      typical_scenes: "新船入港时必须诵读残篇。",
      misreading: "外地人误以为这是纯宗教庆典。",
      narrative_value: "它能把所有权力斗争重新包装成神意争夺。"
    },
    evidence: [
      {
        id: "evidence-1",
        group_id: "direct",
        entity_id: "tide-oracle",
        entity_kind: "character",
        note: "她是神话唯一活体见证。"
      }
    ],
    review: {
      status: "draft",
      progress: 42,
      issue_count: 3
    },
    llm_workspace: {
      structure_suggestions: [],
      essay_suggestions: [],
      evidence_suggestions: []
    },
    updated_at: "2026-04-09T00:00:00.000Z"
  });

  expect(parsed.evidence[0].group_id).toBe("direct");
});

it("parses staged suggestion workspace rows", () => {
  const parsed = dimensionSuggestionWorkspaceSchema.parse({
    structure_suggestions: [
      {
        field_id: "thesis",
        value: "神话先于制度，制度靠神话续命。",
        reason: "当前 thesis 为空。"
      }
    ],
    essay_suggestions: [],
    evidence_suggestions: []
  });

  expect(parsed.structure_suggestions).toHaveLength(1);
});
```

- [ ] **Step 2: Run the domain schema test file and verify it fails**

Run: `npm run test --workspace @world/domain -- schemas.spec.ts`

Expected: FAIL with errors such as `dimensionRecordSchema is not defined`, `dimensionTemplateCatalog is not defined`, or schema validation failures for the old `dimensionNoteSchema`.

- [ ] **Step 3: Add the shared dimension catalog and layered schemas**

```ts
export const dimensionReviewSchema = z.object({
  status: z.enum(["draft", "needs-review", "conflicted", "stable"]),
  progress: z.number().int().min(0).max(100),
  last_reviewed_at: z.string().datetime().optional(),
  issue_count: z.number().int().min(0).default(0)
});

export const dimensionEvidenceRowSchema = z.object({
  id: z.string().min(1),
  group_id: z.enum(["direct", "indirect", "exception"]),
  entity_id: z.string().min(1),
  entity_kind: entityKindSchema,
  note: z.string().default("")
});

export const dimensionSuggestionWorkspaceSchema = z.object({
  structure_suggestions: z.array(
    z.object({
      field_id: z.string().min(1),
      value: z.union([z.string(), z.array(z.string())]),
      reason: z.string().min(1)
    })
  ),
  essay_suggestions: z.array(
    z.object({
      section_id: z.string().min(1),
      content: z.string().min(1),
      reason: z.string().min(1)
    })
  ),
  evidence_suggestions: z.array(
    z.object({
      entity_id: z.string().min(1),
      entity_kind: entityKindSchema,
      group_id: z.enum(["direct", "indirect", "exception"]),
      reason: z.string().min(1)
    })
  )
});

export const dimensionRecordSchema = z.object({
  dimension_id: z.string().min(1),
  title: z.string().min(1),
  summary: z.string().default(""),
  structure: z.record(z.string(), z.union([z.string(), z.array(z.string())])),
  essay: z.record(z.string(), z.string()),
  evidence: z.array(dimensionEvidenceRowSchema).default([]),
  review: dimensionReviewSchema,
  llm_workspace: dimensionSuggestionWorkspaceSchema.default({
    structure_suggestions: [],
    essay_suggestions: [],
    evidence_suggestions: []
  }),
  updated_at: z.string().datetime()
});
```

```ts
export const dimensionTemplateCatalog = {
  "identity-friction": {
    id: "identity-friction",
    title: "身份摩擦",
    groupId: "conflict-network",
    groupLabel: "冲突网络",
    emphasis: { structure: "high", essay: "medium", evidence: "high" },
    structureFields: [
      "thesis",
      "current_conclusion",
      "carriers",
      "main_tensions",
      "open_points"
    ],
    essaySections: [
      "definition",
      "operation",
      "exceptions",
      "typical_scenes",
      "misreading",
      "narrative_value"
    ],
    evidenceGroups: ["direct", "indirect", "exception"],
    reviewFocus: ["身份标签是否可操作", "摩擦是否有现实承载者"],
    starterQuestions: [
      "哪些身份标签最容易触发结构性冲突？",
      "这些摩擦由谁维持、利用或掩盖？"
    ]
  }
} as const;
```

- [ ] **Step 4: Re-export the new types and keep the old note type out of new call sites**

```ts
export {
  dimensionFieldCatalog,
  dimensionTemplateCatalog,
  dimensionEssaySectionCatalog,
  dimensionEvidenceGroupCatalog
} from "./dimensions";

export {
  dimensionRecordSchema,
  dimensionReviewSchema,
  dimensionEvidenceRowSchema,
  dimensionSuggestionWorkspaceSchema
} from "./schemas";

export type {
  DimensionRecord,
  DimensionReview,
  DimensionEvidenceRow,
  DimensionSuggestionWorkspace
} from "./schemas";
```

- [ ] **Step 5: Run the domain tests and commit**

Run: `npm run test --workspace @world/domain -- schemas.spec.ts`

Expected: PASS with the new dimension catalog and layered record tests.

```bash
git add packages/domain/src/dimensions.ts packages/domain/src/schemas.ts packages/domain/src/index.ts packages/domain/src/__tests__/schemas.spec.ts
git commit -m "feat: add layered dimension domain model"
```

## Task 2: Migrate Server Persistence From Legacy Notes To Layered Records

**Files:**
- Modify: `packages/server/src/dimension-repository.ts`
- Create: `packages/server/src/dimension-progress.ts`
- Modify: `packages/server/src/index.ts`
- Create: `packages/server/src/__tests__/dimension-repository.spec.ts`
- Create: `packages/server/src/__tests__/dimension-progress.spec.ts`

- [ ] **Step 1: Write failing server tests for migration and progress derivation**

```ts
it("migrates a legacy note file into a layered record", async () => {
  await writeFile(
    join(worldRoot, "dimensions", "origin-myth.json"),
    JSON.stringify({
      dimension_id: "origin-myth",
      title: "起源母题",
      summary: "旧港自称从海难中被神拣选。",
      linked_card_ids: ["tide-oracle"],
      unresolved_questions: ["谁伪造了第二版圣歌？"],
      updated_at: "2026-04-09T00:00:00.000Z"
    })
  );

  const notes = await listDimensionRecords(worldRoot);

  expect(notes[0].structure.open_points).toEqual(["谁伪造了第二版圣歌？"]);
  expect(notes[0].evidence[0]).toMatchObject({
    entity_id: "tide-oracle",
    group_id: "direct"
  });
});

it("derives review status and progress from layered completion", () => {
  const review = calculateDimensionReview({
    structure: {
      thesis: "潮汐神话维持港口统治。",
      current_conclusion: "目前仍由祭司口述垄断。",
      preconditions: ["保留圣所"],
      carriers: ["祭司团"],
      main_tensions: ["口述与编年史冲突"],
      failure_effects: ["合法性坍塌"],
      affects: ["belief-ritual"],
      depends_on: ["era-pressure"],
      open_points: []
    },
    essay: {
      definition: "定义齐全。",
      operation: "机制齐全。",
      exceptions: "",
      typical_scenes: "",
      misreading: "",
      narrative_value: "价值齐全。"
    },
    evidence: [{ id: "1", group_id: "direct", entity_id: "a", entity_kind: "rule", note: "" }]
  });

  expect(review.status).toBe("needs-review");
  expect(review.progress).toBeGreaterThan(50);
});
```

- [ ] **Step 2: Run the server dimension tests and verify they fail**

Run: `npm run test --workspace @world/server -- dimension-repository.spec.ts`

Expected: FAIL because `listDimensionRecords` and `calculateDimensionReview` do not exist and the repository still parses `dimensionNoteSchema`.

- [ ] **Step 3: Add deterministic progress and review helpers**

```ts
const STRUCTURE_WEIGHT = 45;
const ESSAY_WEIGHT = 35;
const EVIDENCE_WEIGHT = 20;

export function calculateDimensionReview(input: {
  structure: Record<string, string | string[]>;
  essay: Record<string, string>;
  evidence: Array<{ group_id: "direct" | "indirect" | "exception" }>;
}) {
  const structureFields = Object.values(input.structure);
  const completedStructure = structureFields.filter((value) =>
    Array.isArray(value) ? value.length > 0 : value.trim().length > 0
  ).length;
  const essaySections = Object.values(input.essay);
  const completedEssay = essaySections.filter((value) => value.trim().length > 0).length;
  const evidenceScore = input.evidence.length === 0 ? 0 : input.evidence.length >= 3 ? 100 : 60;

  const progress = Math.round(
    (completedStructure / Math.max(structureFields.length, 1)) * STRUCTURE_WEIGHT +
      (completedEssay / Math.max(essaySections.length, 1)) * ESSAY_WEIGHT +
      (evidenceScore / 100) * EVIDENCE_WEIGHT
  );

  return {
    status:
      progress >= 85 && input.evidence.some((entry) => entry.group_id === "exception")
        ? "stable"
        : progress >= 55
          ? "needs-review"
          : "draft",
    progress,
    issue_count: progress >= 85 ? 0 : Math.max(1, Math.ceil((100 - progress) / 20))
  } as const;
}
```

- [ ] **Step 4: Update the repository to read old files and save the new record shape**

```ts
function migrateLegacyNote(note: DimensionNote): DimensionRecord {
  return {
    dimension_id: note.dimension_id,
    title: note.title,
    summary: note.summary,
    structure: {
      thesis: "",
      current_conclusion: "",
      preconditions: [],
      carriers: [],
      main_tensions: [],
      failure_effects: [],
      affects: [],
      depends_on: [],
      open_points: note.unresolved_questions
    },
    essay: {
      definition: "",
      operation: "",
      exceptions: "",
      typical_scenes: "",
      misreading: "",
      narrative_value: ""
    },
    evidence: note.linked_card_ids.map((cardId, index) => ({
      id: `${note.dimension_id}-direct-${index}`,
      group_id: "direct",
      entity_id: cardId,
      entity_kind: "rule",
      note: ""
    })),
    review: calculateDimensionReview({
      structure: {
        thesis: "",
        current_conclusion: "",
        preconditions: [],
        carriers: [],
        main_tensions: [],
        failure_effects: [],
        affects: [],
        depends_on: [],
        open_points: note.unresolved_questions
      },
      essay: {
        definition: "",
        operation: "",
        exceptions: "",
        typical_scenes: "",
        misreading: "",
        narrative_value: ""
      },
      evidence: note.linked_card_ids.map((cardId, index) => ({
        id: `${note.dimension_id}-direct-${index}`,
        group_id: "direct" as const,
        entity_id: cardId,
        entity_kind: "rule" as const,
        note: ""
      }))
    }),
    llm_workspace: {
      structure_suggestions: [],
      essay_suggestions: [],
      evidence_suggestions: []
    },
    updated_at: note.updated_at
  };
}

export async function saveDimensionRecord(worldRoot: string, input: SaveDimensionRecordInput) {
  const review = calculateDimensionReview(input);
  const record = dimensionRecordSchema.parse({
    ...input,
    review,
    updated_at: new Date().toISOString()
  });

  await writeFile(notePath, JSON.stringify(record, null, 2));
  await touchWorldManifest(worldRoot, record.updated_at);
  return record;
}
```

- [ ] **Step 5: Export the new server helpers, run tests, and commit**

Run: `npm run test --workspace @world/server -- dimension-repository.spec.ts`

Run: `npm run test --workspace @world/server -- dimension-progress.spec.ts`

Expected: PASS with legacy migration, layered save, and review derivation covered.

```bash
git add packages/server/src/dimension-repository.ts packages/server/src/dimension-progress.ts packages/server/src/index.ts packages/server/src/__tests__/dimension-repository.spec.ts packages/server/src/__tests__/dimension-progress.spec.ts
git commit -m "feat: migrate dimension persistence to layered records"
```

## Task 3: Expose The Layered Dimension Contract Through API

**Files:**
- Modify: `apps/api/src/routes/dimensions.ts`
- Create: `apps/api/src/routes/dimension-ai.ts`
- Modify: `apps/api/src/app.ts`
- Modify: `apps/api/src/__tests__/app.spec.ts`

- [ ] **Step 1: Write failing API tests for layered dimension saves and AI suggestion endpoints**

```ts
it("saves a layered dimension record", async () => {
  const response = await app.inject({
    method: "PUT",
    url: "/api/worlds/glass-harbor/dimensions/origin-myth",
    payload: {
      title: "起源母题",
      summary: "港口把起源写成一次合法的回归。",
      structure: {
        thesis: "神话在为现在的秩序背书。",
        current_conclusion: "祭司仍独占解释权。",
        preconditions: ["保留圣所"],
        carriers: ["祭司团"],
        main_tensions: ["旧歌谣和新正典冲突"],
        failure_effects: ["统治失去来源"],
        affects: ["belief-ritual"],
        depends_on: ["era-pressure"],
        open_points: ["谁删掉了失落段落？"]
      },
      essay: {
        definition: "定义段落",
        operation: "机制段落",
        exceptions: "",
        typical_scenes: "",
        misreading: "",
        narrative_value: ""
      },
      evidence: [],
      llm_workspace: {
        structure_suggestions: [],
        essay_suggestions: [],
        evidence_suggestions: []
      }
    }
  });

expect(response.statusCode).toBe(200);
expect(response.json().review.progress).toBeGreaterThan(0);
});

it("returns 404 for single-record GET when the world or dimension is missing", async () => {
  const missingWorld = await app.inject({
    method: "GET",
    url: "/api/worlds/missing-world/dimensions/origin-myth"
  });

  expect(missingWorld.statusCode).toBe(404);
  expect(missingWorld.json()).toEqual({ message: "World not found." });

  const missingDimension = await app.inject({
    method: "GET",
    url: "/api/worlds/glass-harbor/dimensions/not-a-dimension"
  });

  expect(missingDimension.statusCode).toBe(404);
  expect(missingDimension.json()).toEqual({ message: "Dimension not found." });
});

it("returns staged structure suggestions for one dimension field", async () => {
  const response = await app.inject({
    method: "POST",
    url: "/api/worlds/glass-harbor/dimensions/origin-myth/ai/structure/thesis",
    payload: {
      prompt: "补足 thesis",
      dimension_id: "origin-myth"
    }
  });

  expect(response.statusCode).toBe(200);
  expect(response.json().structure_suggestions[0].field_id).toBe("thesis");
});
```

- [ ] **Step 2: Run the API test file and verify it fails**

Run: `npm run test --workspace @world/api -- app.spec.ts`

Expected: FAIL because the dimensions route still lacks the single-record `GET`, still uses a route-local save body type, and `dimension-ai.ts` is not registered.

- [ ] **Step 3: Update `/dimensions` routes to use the layered server contract**

```ts
type SaveDimensionBody = Omit<
  Parameters<typeof saveDimensionRecord>[1],
  "dimension_id"
>;

app.get<{ Params: { worldId: string } }>(
  "/api/worlds/:worldId/dimensions",
  async (request, reply) => {
    const world = await getWorld(config.data_root, request.params.worldId);
    if (!world) {
      return reply.code(404).send({ message: "World not found." });
    }

    return listDimensionRecords(world.root_dir);
  }
);

app.get<{ Params: DimensionParams }>(
  "/api/worlds/:worldId/dimensions/:dimensionId",
  async (request, reply) => {
    const world = await getWorld(config.data_root, request.params.worldId);
    if (!world) {
      return reply.code(404).send({ message: "World not found." });
    }

    const record = await getDimensionRecord(world.root_dir, request.params.dimensionId);
    if (!record) {
      return reply.code(404).send({ message: "Dimension not found." });
    }

    return record;
  }
);

app.put<{ Params: DimensionParams; Body: SaveDimensionBody }>(
  "/api/worlds/:worldId/dimensions/:dimensionId",
  async (request, reply) => {
    const world = await getWorld(config.data_root, request.params.worldId);
    if (!world) {
      return reply.code(404).send({ message: "World not found." });
    }

    return reply.code(200).send(
      await saveDimensionRecord(world.root_dir, {
        ...request.body,
        dimension_id: request.params.dimensionId
      })
    );
  }
);
```

- [ ] **Step 4: Add dedicated dimension AI routes instead of overloading project-module routes**

```ts
app.post<{ Params: DimensionAiParams; Body: { prompt?: string; dimension_id: string } }>(
  "/api/worlds/:worldId/dimensions/:dimensionId/ai/structure/:fieldId",
  async (request, reply) => {
    const world = await getWorld(config.data_root, request.params.worldId);
    if (!world) {
      return reply.code(404).send({ message: "World not found." });
    }

    const settings = await loadSettings(config.data_root);
    if (!settings) {
      return reply.code(400).send({ message: "Configure an AI provider in Settings first." });
    }

    const record = await getDimensionRecord(world.root_dir, request.params.dimensionId);
    const registry = createRegistry(settings);

    return registry.coWriteDimension(settings.provider, {
      record,
      mode: "structure-field",
      target_id: request.params.fieldId,
      prompt: request.body.prompt ?? ""
    });
  }
);
```

- [ ] **Step 5: Register the route, rerun API tests, and commit**

Run: `npm run test --workspace @world/api -- app.spec.ts`

Expected: PASS with layered dimension routes and AI suggestion route coverage.

```bash
git add apps/api/src/routes/dimensions.ts apps/api/src/routes/dimension-ai.ts apps/api/src/app.ts apps/api/src/__tests__/app.spec.ts
git commit -m "feat: expose layered dimension api"
```

## Task 4: Upgrade The Web Data Layer And Dimension Catalog

**Files:**
- Modify: `apps/web/src/lib/api-client.ts`
- Modify: `apps/web/src/lib/worldbuilding-catalog.ts`
- Create: `apps/web/src/lib/dimension-workbench.ts`
- Modify: `apps/web/src/pages/dimension-catalog-page.tsx`
- Create: `apps/web/src/__tests__/dimension-catalog-page.spec.tsx`

- [ ] **Step 1: Write failing web tests for the corrected catalog labels and layered progress badges**

```tsx
it("shows corrected Chinese labels from the shared dimension catalog", async () => {
  render(
    <DimensionCatalogPage
      api={{
        getWorldDashboard: vi.fn().mockResolvedValue({
          world: { id: "glass-harbor", title: "Glass Harbor", summary: "" },
          dimension_groups: [
            {
              id: "conflict-network",
              label: "冲突网络",
              items: [
                {
                  id: "identity-friction",
                  title: "身份摩擦",
                  progress: 76,
                  linked_cards: 2,
                  unresolved: 1
                }
              ]
            }
          ],
          featured_cards: [],
          ready_packs: []
        })
      } as never}
    />
  );

  expect(await screen.findByText("身份摩擦")).toBeTruthy();
  expect(screen.getByText("76%")).toBeTruthy();
});
```

- [ ] **Step 2: Run the web catalog test and verify it fails**

Run: `npm run test --workspace @world/web -- dimension-catalog-page.spec.tsx`

Expected: FAIL because `worldbuilding-catalog.ts` still contains garbled labels and the catalog page does not render the new review/progress data.

- [ ] **Step 3: Replace the old note record client types and add workbench helpers**

```ts
export type DimensionRecordRecord = {
  dimension_id: string;
  title: string;
  summary: string;
  structure: Record<string, string | string[]>;
  essay: Record<string, string>;
  evidence: Array<{
    id: string;
    group_id: "direct" | "indirect" | "exception";
    entity_id: string;
    entity_kind:
      | "character"
      | "region"
      | "faction"
      | "event"
      | "rule"
      | "character-skill"
      | "ai-skill";
    note: string;
  }>;
  review: {
    status: "draft" | "needs-review" | "conflicted" | "stable";
    progress: number;
    issue_count: number;
    last_reviewed_at?: string;
  };
  llm_workspace: {
    structure_suggestions: Array<{
      field_id: string;
      value: string | string[];
      reason: string;
    }>;
    essay_suggestions: Array<{
      section_id: string;
      content: string;
      reason: string;
    }>;
    evidence_suggestions: Array<{
      entity_id: string;
      entity_kind:
        | "character"
        | "region"
        | "faction"
        | "event"
        | "rule"
        | "character-skill"
        | "ai-skill";
      group_id: "direct" | "indirect" | "exception";
      reason: string;
    }>;
  };
  updated_at?: string;
};

export function createBlankDimensionRecord(template: DimensionTemplateConfig) {
  return {
    dimension_id: template.id,
    title: template.title,
    summary: "",
    structure: Object.fromEntries(
      template.structureFields.map((fieldId) => [
        fieldId,
        dimensionFieldCatalog[fieldId].valueType === "list" ? [] : ""
      ])
    ),
    essay: Object.fromEntries(template.essaySections.map((sectionId) => [sectionId, ""])),
    evidence: [],
    review: { status: "draft", progress: 0, issue_count: 0 },
    llm_workspace: {
      structure_suggestions: [],
      essay_suggestions: [],
      evidence_suggestions: []
    }
  } satisfies DimensionRecordRecord;
}
```

- [ ] **Step 4: Import the shared catalog and stop duplicating dimension metadata in the web layer**

```ts
import {
  dimensionCatalogGroups,
  getDimensionTemplate,
  type DimensionTemplateConfig
} from "@world/domain";

export function getDimensionDefinition(dimensionId: string) {
  return getDimensionTemplate(dimensionId);
}

export function getDimensionCatalog(): DimensionCatalogGroup[] {
  return dimensionCatalogGroups.map((group) => ({
    id: group.id,
    label: group.label,
    items: group.items
  }));
}
```

- [ ] **Step 5: Update the catalog page to surface layered progress and review state**

```tsx
<article className={`dimension-card dimension-card--${item.review.status}`}>
  <div className="dimension-card__header">
    <p className="dimension-card__group">{group.label}</p>
    <span className="dimension-card__progress">{item.review.progress}%</span>
  </div>
  <h3>{item.title}</h3>
  <p>{item.summary || "尚未填写总览摘要"}</p>
  <div className="dimension-card__meta">
    <span>{item.evidence.length} 条证据</span>
    <span>{item.review.issue_count} 个待处理点</span>
  </div>
</article>
```

- [ ] **Step 6: Run the web catalog test and commit**

Run: `npm run test --workspace @world/web -- dimension-catalog-page.spec.tsx`

Expected: PASS with corrected Chinese copy and layered progress badges.

```bash
git add apps/web/src/lib/api-client.ts apps/web/src/lib/worldbuilding-catalog.ts apps/web/src/lib/dimension-workbench.ts apps/web/src/pages/dimension-catalog-page.tsx apps/web/src/__tests__/dimension-catalog-page.spec.tsx
git commit -m "feat: upgrade dimension catalog for layered records"
```

## Task 5: Rebuild The Dimension Page Into A Three-Layer Workbench

**Files:**
- Modify: `apps/web/src/pages/dimension-page.tsx`
- Modify: `apps/web/src/components/dimension-workspace.tsx`
- Create: `apps/web/src/components/dimension-structure-panel.tsx`
- Create: `apps/web/src/components/dimension-essay-panel.tsx`
- Create: `apps/web/src/components/dimension-evidence-panel.tsx`
- Modify: `apps/web/src/styles.css`
- Modify: `apps/web/src/__tests__/dimension-page.spec.tsx`

- [ ] **Step 1: Write failing workbench tests for structure, essay, and evidence editing**

```tsx
it("edits structure fields, essay sections, and evidence rows before saving", async () => {
  const api = {
    getWorld: vi.fn().mockResolvedValue({
      id: "glass-harbor",
      title: "Glass Harbor",
      summary: "Tidebound intrigue"
    }),
    listDimensions: vi.fn().mockResolvedValue([]),
    saveDimension: vi.fn().mockResolvedValue({
      dimension_id: "origin-myth",
      title: "起源母题",
      summary: "新的总览",
      structure: { thesis: "新的 thesis", open_points: ["谁删改了圣歌？"] },
      essay: { definition: "新的 definition" },
      evidence: [
        {
          id: "e1",
          group_id: "direct",
          entity_id: "tide-oracle",
          entity_kind: "character",
          note: "直接证据"
        }
      ],
      review: { status: "needs-review", progress: 60, issue_count: 2 },
      llm_workspace: {
        structure_suggestions: [],
        essay_suggestions: [],
        evidence_suggestions: []
      },
      updated_at: "2026-04-09T01:00:00.000Z"
    })
  };

  render(/* MemoryRouter with DimensionPage */);

  fireEvent.change(await screen.findByLabelText("核心论点"), {
    target: { value: "新的 thesis" }
  });
  fireEvent.change(screen.getByLabelText("定义"), {
    target: { value: "新的 definition" }
  });
  fireEvent.click(screen.getByRole("button", { name: "添加直接证据" }));
  fireEvent.change(screen.getByLabelText("证据实体 ID"), {
    target: { value: "tide-oracle" }
  });
  fireEvent.click(screen.getByRole("button", { name: "保存维度" }));

  await waitFor(() =>
    expect(api.saveDimension).toHaveBeenCalledWith(
      "glass-harbor",
      "origin-myth",
      expect.objectContaining({
        structure: expect.objectContaining({ thesis: "新的 thesis" }),
        essay: expect.objectContaining({ definition: "新的 definition" }),
        evidence: expect.arrayContaining([
          expect.objectContaining({ entity_id: "tide-oracle" })
        ])
      })
    )
  );
});
```

- [ ] **Step 2: Run the dimension page test and verify it fails**

Run: `npm run test --workspace @world/web -- dimension-page.spec.tsx`

Expected: FAIL because the current page only renders `Title` and `Summary` and cannot edit layered fields.

- [ ] **Step 3: Update the page loader to build a blank record from the shared template**

```tsx
const template = getDimensionDefinition(dimensionId);

setRecord(
  dimensions.find((entry) => entry.dimension_id === dimensionId) ??
    createBlankDimensionRecord(template)
);
```

```tsx
const saved = await api.saveDimension(worldId, dimensionId, {
  title: record.title,
  summary: record.summary,
  structure: record.structure,
  essay: record.essay,
  evidence: record.evidence,
  llm_workspace: record.llm_workspace
});
```

- [ ] **Step 4: Replace the old workspace with template-driven layer panels**

```tsx
<section className="dimension-workbench">
  <header className="dimension-workbench__hero">
    <div>
      <p className="wb-kicker">{template.groupLabel}</p>
      <h1>{record.title}</h1>
      <p>{record.summary || "先用一句话定义这一维度当前的世界结论。"}</p>
    </div>
    <div className="dimension-workbench__stats">
      <span>{record.review.progress}% 完成</span>
      <span>{record.review.issue_count} 个待处理点</span>
      <button type="button" onClick={() => void onSave()}>
        保存维度
      </button>
    </div>
  </header>

  <DimensionStructurePanel template={template} record={record} onChange={onChange} />
  <DimensionEssayPanel template={template} record={record} onChange={onChange} />
  <DimensionEvidencePanel template={template} record={record} onChange={onChange} />
</section>
```

- [ ] **Step 5: Add CSS for the paper-board layout and layered sidebars**

```css
.dimension-workbench {
  display: grid;
  gap: 20px;
}

.dimension-workbench__hero,
.dimension-panel {
  border: 1px solid var(--line-soft);
  border-radius: 20px;
  background: linear-gradient(180deg, rgba(19, 28, 34, 0.96), rgba(12, 18, 22, 0.98));
  padding: 20px;
}

.dimension-evidence-grid {
  display: grid;
  gap: 16px;
  grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
}
```

- [ ] **Step 6: Rerun the dimension page test and commit**

Run: `npm run test --workspace @world/web -- dimension-page.spec.tsx`

Expected: PASS with editable structure fields, essay sections, evidence rows, and save flow.

```bash
git add apps/web/src/pages/dimension-page.tsx apps/web/src/components/dimension-workspace.tsx apps/web/src/components/dimension-structure-panel.tsx apps/web/src/components/dimension-essay-panel.tsx apps/web/src/components/dimension-evidence-panel.tsx apps/web/src/styles.css apps/web/src/__tests__/dimension-page.spec.tsx
git commit -m "feat: rebuild dimension page as layered workbench"
```

## Task 6: Add LLM Dimension Co-Writing Contracts And Fake Provider Support

**Files:**
- Modify: `packages/llm/src/contracts.ts`
- Modify: `packages/llm/src/provider-registry.ts`
- Modify: `packages/llm/src/providers/fake-adapter.ts`
- Create: `packages/llm/src/__tests__/dimension-cowriting.spec.ts`

- [ ] **Step 1: Write failing LLM tests for dimension co-writing**

```ts
it("returns deterministic fake suggestions for a structure field", async () => {
  const result = await fakeAdapter.coWriteDimension({
    record: {
      dimension_id: "origin-myth",
      title: "起源母题",
      summary: "",
      structure: { thesis: "" },
      essay: { definition: "" },
      evidence: [],
      review: { status: "draft", progress: 0, issue_count: 0 },
      llm_workspace: {
        structure_suggestions: [],
        essay_suggestions: [],
        evidence_suggestions: []
      }
    },
    mode: "structure-field",
    target_id: "thesis",
    prompt: "补足 thesis"
  });

  expect(result.structure_suggestions[0].field_id).toBe("thesis");
});
```

- [ ] **Step 2: Run the LLM tests and verify they fail**

Run: `npm run test --workspace @world/llm -- dimension-cowriting.spec.ts`

Expected: FAIL because `coWriteDimension` and the related input/output types do not exist.

- [ ] **Step 3: Add explicit dimension co-writing contracts**

```ts
export type DimensionCoWritingMode =
  | "structure-field"
  | "essay-section"
  | "evidence-pass"
  | "review-pass";

export type DimensionCoWritingInput = {
  record: {
    dimension_id: string;
    title: string;
    summary: string;
    structure: Record<string, string | string[]>;
    essay: Record<string, string>;
    evidence: Array<{
      id: string;
      group_id: "direct" | "indirect" | "exception";
      entity_id: string;
      entity_kind: string;
      note: string;
    }>;
  };
  mode: DimensionCoWritingMode;
  target_id?: string;
  prompt: string;
};

export type DimensionSuggestionResult = {
  structure_suggestions: Array<{
    field_id: string;
    value: string | string[];
    reason: string;
  }>;
  essay_suggestions: Array<{
    section_id: string;
    content: string;
    reason: string;
  }>;
  evidence_suggestions: Array<{
    entity_id: string;
    entity_kind: string;
    group_id: "direct" | "indirect" | "exception";
    reason: string;
  }>;
};
```

- [ ] **Step 4: Thread the new method through the registry and fake adapter**

```ts
export type ProviderAdapter = {
  completeModule(input: ProviderInput): Promise<AiSuggestionResult>;
  deriveModules(input: ProviderInput): Promise<AiSuggestionResult>;
  reviewProject(input: ProjectReviewInput): Promise<ReviewResult>;
  coWriteDimension(input: DimensionCoWritingInput): Promise<DimensionSuggestionResult>;
};
```

```ts
async coWriteDimension({ mode, target_id, record }) {
  if (mode === "structure-field") {
    return {
      structure_suggestions: [
        {
          field_id: target_id ?? "thesis",
          value: `围绕 ${record.title} 的制度叙事仍在被少数人解释。`,
          reason: "当前结构字段为空。"
        }
      ],
      essay_suggestions: [],
      evidence_suggestions: []
    };
  }

  return {
    structure_suggestions: [],
    essay_suggestions: [
      {
        section_id: target_id ?? "definition",
        content: `${record.title} 的定义需要落到可观察的制度与场景上。`,
        reason: "为 section 提供首稿。"
      }
    ],
    evidence_suggestions: []
  };
}
```

- [ ] **Step 5: Rerun the LLM tests and commit**

Run: `npm run test --workspace @world/llm -- dimension-cowriting.spec.ts`

Expected: PASS with deterministic fake suggestions for structure and essay modes.

```bash
git add packages/llm/src/contracts.ts packages/llm/src/provider-registry.ts packages/llm/src/providers/fake-adapter.ts packages/llm/src/__tests__/dimension-cowriting.spec.ts
git commit -m "feat: add dimension co-writing llm contracts"
```

## Task 7: Add Staged Suggestion Intake And Explicit Adoption In The UI

**Files:**
- Modify: `apps/api/src/routes/dimension-ai.ts`
- Modify: `apps/web/src/lib/api-client.ts`
- Create: `apps/web/src/components/dimension-ai-panel.tsx`
- Modify: `apps/web/src/components/dimension-workspace.tsx`
- Modify: `apps/web/src/__tests__/dimension-page.spec.tsx`

- [ ] **Step 1: Extend the dimension page test to prove suggestions are staged first and adopted manually**

```tsx
it("keeps ai suggestions in a staging area until the user adopts them", async () => {
  const api = {
    getWorld: vi.fn().mockResolvedValue({
      id: "glass-harbor",
      title: "Glass Harbor",
      summary: ""
    }),
    listDimensions: vi.fn().mockResolvedValue([]),
    saveDimension: vi.fn(),
    suggestDimensionStructure: vi.fn().mockResolvedValue({
      structure_suggestions: [
        {
          field_id: "thesis",
          value: "神话被制度化后反过来决定谁有资格解释港口。",
          reason: "补足空白 thesis。"
        }
      ],
      essay_suggestions: [],
      evidence_suggestions: []
    })
  };

  render(/* MemoryRouter with DimensionPage */);

  fireEvent.click(await screen.findByRole("button", { name: "为核心论点生成建议" }));
  expect(await screen.findByText("补足空白 thesis。")).toBeTruthy();
  expect(screen.getByLabelText("核心论点")).toHaveValue("");

  fireEvent.click(screen.getByRole("button", { name: "采纳到核心论点" }));
  expect(screen.getByLabelText("核心论点")).toHaveValue(
    "神话被制度化后反过来决定谁有资格解释港口。"
  );
});
```

- [ ] **Step 2: Run the dimension page test and verify it fails**

Run: `npm run test --workspace @world/web -- dimension-page.spec.tsx`

Expected: FAIL because the API client has no dimension suggestion methods and the page has no staged suggestion UI.

- [ ] **Step 3: Add dimension-specific API client methods**

```ts
async suggestDimensionStructure(
  worldId: string,
  dimensionId: string,
  fieldId: string,
  prompt = ""
) {
  return request<DimensionSuggestionResult>(
    `${this.baseUrl}/api/worlds/${worldId}/dimensions/${dimensionId}/ai/structure/${fieldId}`,
    {
      method: "POST",
      body: JSON.stringify({ dimension_id: dimensionId, prompt })
    }
  );
}

async suggestDimensionEssay(
  worldId: string,
  dimensionId: string,
  sectionId: string,
  prompt = ""
) {
  return request<DimensionSuggestionResult>(
    `${this.baseUrl}/api/worlds/${worldId}/dimensions/${dimensionId}/ai/essay/${sectionId}`,
    {
      method: "POST",
      body: JSON.stringify({ dimension_id: dimensionId, prompt })
    }
  );
}

async suggestDimensionEvidence(
  worldId: string,
  dimensionId: string,
  prompt = ""
) {
  return request<DimensionSuggestionResult>(
    `${this.baseUrl}/api/worlds/${worldId}/dimensions/${dimensionId}/ai/evidence`,
    {
      method: "POST",
      body: JSON.stringify({ dimension_id: dimensionId, prompt })
    }
  );
}
```

- [ ] **Step 4: Build a staged AI panel with explicit adoption handlers**

```tsx
<section className="dimension-panel">
  <div className="dimension-panel__header">
    <div>
      <p className="wb-kicker">共写建议区</p>
      <h2>AI 仅在这里起草，不直接改正文</h2>
    </div>
  </div>

  {record.llm_workspace.structure_suggestions.map((suggestion) => (
    <article key={`${suggestion.field_id}-${suggestion.reason}`} className="ai-suggestion-card">
      <h3>{getFieldLabel(suggestion.field_id)}</h3>
      <p>{Array.isArray(suggestion.value) ? suggestion.value.join(" / ") : suggestion.value}</p>
      <small>{suggestion.reason}</small>
      <button
        type="button"
        onClick={() => onAdoptStructureSuggestion(suggestion.field_id, suggestion.value)}
      >
        采纳到{getFieldLabel(suggestion.field_id)}
      </button>
    </article>
  ))}

  {record.llm_workspace.evidence_suggestions.map((suggestion) => (
    <article
      key={`${suggestion.entity_id}-${suggestion.group_id}-${suggestion.reason}`}
      className="ai-suggestion-card"
    >
      <h3>{suggestion.group_id}</h3>
      <p>{suggestion.entity_id}</p>
      <small>{suggestion.reason}</small>
      <button type="button" onClick={() => onAdoptEvidenceSuggestion(suggestion)}>
        Add evidence row
      </button>
    </article>
  ))}
</section>
```

```ts
export function adoptStructureSuggestion(
  record: DimensionRecordRecord,
  suggestion: { field_id: string; value: string | string[] }
) {
  return {
    ...record,
    structure: {
      ...record.structure,
      [suggestion.field_id]: suggestion.value
    },
    llm_workspace: {
      ...record.llm_workspace,
      structure_suggestions: record.llm_workspace.structure_suggestions.filter(
        (entry) =>
          !(
            entry.field_id === suggestion.field_id &&
            JSON.stringify(entry.value) === JSON.stringify(suggestion.value)
          )
      )
    }
  };
}
```

- [ ] **Step 5: Rerun the web test and commit**

Run: `npm run test --workspace @world/web -- dimension-page.spec.tsx`

Expected: PASS with staged suggestion rendering and explicit adoption behavior.

```bash
git add apps/api/src/routes/dimension-ai.ts apps/web/src/lib/api-client.ts apps/web/src/components/dimension-ai-panel.tsx apps/web/src/components/dimension-workspace.tsx apps/web/src/__tests__/dimension-page.spec.tsx
git commit -m "feat: add staged dimension ai adoption flow"
```

## Task 8: Run Full Verification And Close Compatibility Gaps

**Files:**
- Modify: `packages/server/src/dimension-repository.ts`
- Modify: `apps/web/src/pages/dimension-catalog-page.tsx`
- Modify: `apps/web/src/pages/dimension-page.tsx`
- Modify: `apps/api/src/__tests__/app.spec.ts`
- Modify: `apps/web/src/__tests__/app.spec.tsx`

- [ ] **Step 1: Add one compatibility test for old dimensions appearing in the new catalog and page flow**

```tsx
it("shows a migrated legacy dimension inside the new workbench", async () => {
  const api = {
    getWorld: vi.fn().mockResolvedValue({
      id: "glass-harbor",
      title: "Glass Harbor",
      summary: ""
    }),
    listDimensions: vi.fn().mockResolvedValue([
      {
        dimension_id: "origin-myth",
        title: "起源母题",
        summary: "旧版摘要",
        structure: {
          thesis: "",
          current_conclusion: "",
          preconditions: [],
          carriers: [],
          main_tensions: [],
          failure_effects: [],
          affects: [],
          depends_on: [],
          open_points: ["谁删改了圣歌？"]
        },
        essay: {
          definition: "",
          operation: "",
          exceptions: "",
          typical_scenes: "",
          misreading: "",
          narrative_value: ""
        },
        evidence: [],
        review: { status: "draft", progress: 10, issue_count: 4 },
        llm_workspace: {
          structure_suggestions: [],
          essay_suggestions: [],
          evidence_suggestions: []
        }
      }
    ]),
    saveDimension: vi.fn()
  };

  render(/* MemoryRouter with DimensionPage */);

  expect(await screen.findByText("谁删改了圣歌？")).toBeTruthy();
});
```

- [ ] **Step 2: Run the focused package test suites**

Correct the compatibility fixture before implementation:

```tsx
it("shows a migrated legacy dimension inside the new workbench", async () => {
  const api = {
    getWorld: vi.fn().mockResolvedValue({
      id: "glass-harbor",
      title: "Glass Harbor",
      summary: ""
    }),
    listDimensions: vi.fn().mockResolvedValue([
      {
        dimension_id: "origin-myth",
        title: "起源母题",
        summary: "旧版摘要",
        structure: {
          thesis: "",
          current_conclusion: "",
          preconditions: [],
          carriers: [],
          main_tensions: [],
          failure_effects: [],
          affects: [],
          depends_on: [],
          open_points: ["谁伪造了第二版圣歌？"]
        },
        essay: {
          definition: "",
          operation: "",
          exceptions: "",
          typical_scenes: "",
          misreading: "",
          narrative_value: ""
        },
        evidence: [],
        review: { status: "draft", progress: 10, issue_count: 4 },
        llm_workspace: {
          structure_suggestions: [],
          essay_suggestions: [],
          evidence_suggestions: []
        }
      }
    ]),
    saveDimension: vi.fn()
  };

  render(/* MemoryRouter with DimensionPage */);

  expect(await screen.findByText("谁伪造了第二版圣歌？")).toBeTruthy();
});
```

Run: `npm run test --workspace @world/domain -- schemas.spec.ts`

Run: `npm run test --workspace @world/server -- dimension-repository.spec.ts`

Run: `npm run test --workspace @world/server -- dimension-progress.spec.ts`

Run: `npm run test --workspace @world/llm -- dimension-cowriting.spec.ts`

Run: `npm run test --workspace @world/api -- app.spec.ts`

Run: `npm run test --workspace @world/web -- dimension-page.spec.tsx`

Run: `npm run test --workspace @world/web -- dimension-catalog-page.spec.tsx`

Expected: PASS across domain, server, llm, api, and web for the new layered workbench flow.

- [ ] **Step 3: Run cross-package typecheck**

Run: `npm run typecheck --workspace @world/domain`

Run: `npm run typecheck --workspace @world/server`

Run: `npm run typecheck --workspace @world/llm`

Run: `npm run typecheck --workspace @world/api`

Run: `npm run typecheck --workspace @world/web`

Expected: PASS with no leftover references to `DimensionNoteRecord`, `linked_card_ids`, or `unresolved_questions` in active dimension codepaths.

- [ ] **Step 4: Commit the final integration pass**

```bash
git add packages/server/src/dimension-repository.ts apps/web/src/pages/dimension-catalog-page.tsx apps/web/src/pages/dimension-page.tsx apps/api/src/__tests__/app.spec.ts apps/web/src/__tests__/app.spec.tsx
git commit -m "test: verify dimension workbench integration"
```
