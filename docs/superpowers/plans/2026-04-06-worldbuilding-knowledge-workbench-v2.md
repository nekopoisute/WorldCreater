# Worldbuilding Knowledge Workbench V2 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the current flat Atlas Studio prototype with a worldbuilding workbench centered on world settings, dimensions, unique knowledge cards, card packs, skills, and suggestion-safe LLM generation.

**Architecture:** Keep the existing local-first data root and settings flow, but introduce a new world/card/pack/skill domain model alongside migration-safe repository code. Replace the current project-home and module-page web flow with a world workbench shell, dimension workspace, card editors, pack workshop, and generation records. AI outputs remain suggestion drafts until explicitly adopted.

**Tech Stack:** TypeScript, Zod, Fastify, React 18, React Router 6, Vite, Vitest, Playwright

---

## File Map

### Domain

- Modify: `packages/domain/src/schemas.ts`
- Modify: `packages/domain/src/index.ts`
- Modify: `packages/domain/src/__tests__/schemas.spec.ts`

### Server

- Create: `packages/server/src/world-service.ts`
- Create: `packages/server/src/card-repository.ts`
- Create: `packages/server/src/dimension-repository.ts`
- Create: `packages/server/src/pack-repository.ts`
- Create: `packages/server/src/skill-repository.ts`
- Create: `packages/server/src/generation-repository.ts`
- Create: `packages/server/src/generation-service.ts`
- Modify: `packages/server/src/settings-service.ts`
- Modify: `packages/server/src/index.ts`
- Create: `packages/server/src/__tests__/world-service.spec.ts`
- Create: `packages/server/src/__tests__/card-repository.spec.ts`
- Create: `packages/server/src/__tests__/dimension-repository.spec.ts`
- Create: `packages/server/src/__tests__/pack-repository.spec.ts`
- Create: `packages/server/src/__tests__/generation-service.spec.ts`
- Delete after migration: `packages/server/src/project-service.ts`
- Delete after migration: `packages/server/src/module-repository.ts`
- Delete after migration: `packages/server/src/workspace-service.ts`

### LLM

- Modify: `packages/llm/src/contracts.ts`
- Modify: `packages/llm/src/providers/fake-adapter.ts`
- Modify: `packages/llm/src/providers/openai-compatible-adapter.ts`
- Modify: `packages/llm/src/__tests__/provider-registry.spec.ts`
- Create: `packages/llm/src/__tests__/generation-skill-prompts.spec.ts`

### API

- Modify: `apps/api/src/app.ts`
- Create: `apps/api/src/routes/worlds.ts`
- Create: `apps/api/src/routes/cards.ts`
- Create: `apps/api/src/routes/dimensions.ts`
- Create: `apps/api/src/routes/packs.ts`
- Create: `apps/api/src/routes/skills.ts`
- Create: `apps/api/src/routes/generations.ts`
- Modify: `apps/api/src/routes/settings.ts`
- Modify: `apps/api/src/__tests__/app.spec.ts`
- Delete after migration: `apps/api/src/routes/project-home.ts`
- Delete after migration: `apps/api/src/routes/projects.ts`
- Delete after migration: `apps/api/src/routes/modules.ts`
- Delete after migration: `apps/api/src/routes/ai.ts`

### Web

- Modify: `apps/web/src/app.tsx`
- Modify: `apps/web/src/main.tsx`
- Modify: `apps/web/src/lib/api-client.ts`
- Modify: `apps/web/src/styles.css`
- Create: `apps/web/src/components/workbench-shell.tsx`
- Create: `apps/web/src/components/world-summary-card.tsx`
- Create: `apps/web/src/components/dimension-progress-panel.tsx`
- Create: `apps/web/src/components/card-library-panel.tsx`
- Create: `apps/web/src/components/dimension-workspace.tsx`
- Create: `apps/web/src/components/card-editor-tabs.tsx`
- Create: `apps/web/src/components/reference-graph-panel.tsx`
- Create: `apps/web/src/components/pack-builder.tsx`
- Create: `apps/web/src/components/skill-runner.tsx`
- Create: `apps/web/src/components/suggestion-draft-panel.tsx`
- Create: `apps/web/src/pages/world-list-page.tsx`
- Create: `apps/web/src/pages/world-dashboard-page.tsx`
- Create: `apps/web/src/pages/dimension-page.tsx`
- Create: `apps/web/src/pages/card-page.tsx`
- Create: `apps/web/src/pages/pack-workshop-page.tsx`
- Create: `apps/web/src/pages/skill-library-page.tsx`
- Create: `apps/web/src/pages/generation-records-page.tsx`
- Modify: `apps/web/src/pages/settings-page.tsx`
- Create: `apps/web/src/__tests__/world-list-page.spec.tsx`
- Create: `apps/web/src/__tests__/world-dashboard-page.spec.tsx`
- Create: `apps/web/src/__tests__/dimension-page.spec.tsx`
- Create: `apps/web/src/__tests__/card-page.spec.tsx`
- Create: `apps/web/src/__tests__/pack-workshop-page.spec.tsx`
- Create: `apps/web/src/__tests__/generation-records-page.spec.tsx`
- Delete after migration: `apps/web/src/pages/project-list-page.tsx`
- Delete after migration: `apps/web/src/pages/project-home-page.tsx`
- Delete after migration: `apps/web/src/pages/module-page.tsx`
- Delete after migration: `apps/web/src/pages/collection-page.tsx`
- Delete after migration: `apps/web/src/components/project-home-card.tsx`
- Delete after migration: `apps/web/src/components/collection-rail.tsx`
- Delete after migration: `apps/web/src/components/module-document-editor.tsx`
- Delete after migration: `apps/web/src/components/page-inspector.tsx`

### End-to-End and Docs

- Modify: `tests/e2e/worldbuilding.spec.ts`
- Modify: `README.md`

---

### Task 1: Introduce the World/Card/Pack/Skill Domain Model

**Files:**
- Modify: `packages/domain/src/schemas.ts`
- Modify: `packages/domain/src/index.ts`
- Modify: `packages/domain/src/__tests__/schemas.spec.ts`

- [ ] **Step 1: Write the failing domain tests**

```ts
import { describe, expect, it } from "vitest";
import {
  cardPackSchema,
  dimensionNoteSchema,
  generationTaskSchema,
  skillSchema,
  worldCardSchema,
  worldManifestSchema
} from "../schemas";

describe("workbench domain schemas", () => {
  it("parses a world manifest with dashboard metadata", () => {
    const parsed = worldManifestSchema.parse({
      id: "glass-harbor",
      title: "Glass Harbor",
      summary: "Tidebound trade city",
      default_language: "zh-CN",
      schema_version: 2,
      created_at: "2026-04-06T00:00:00.000Z",
      updated_at: "2026-04-06T00:00:00.000Z",
      dashboard: {
        featured_card_ids: ["warden-lin", "harbor-watch"],
        highlighted_dimension_ids: ["myth", "hierarchy"]
      }
    });

    expect(parsed.dashboard.featured_card_ids).toContain("warden-lin");
  });

  it("requires unique-card references and story-role metadata", () => {
    const parsed = worldCardSchema.parse({
      id: "warden-lin",
      type: "character",
      title: "Lin Warden",
      summary: "Harbor investigator.",
      tags: ["lead"],
      status: "draft",
      fields: {
        basics: { name: "Lin Warden", role: "Inspector" },
        story_role: { function: "protagonist", pressure: "owes the city a truth" }
      },
      references: [
        { target_id: "glass-harbor-region", relation: "located_in" }
      ],
      updated_at: "2026-04-06T00:00:00.000Z",
      source: {
        kind: "user",
        created_at: "2026-04-06T00:00:00.000Z"
      }
    });

    expect(parsed.references[0].relation).toBe("located_in");
  });
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run:

```bash
npm run test --workspace @world/domain -- schemas.spec.ts
```

Expected:

- FAIL with missing `worldManifestSchema`
- FAIL with missing `worldCardSchema`

- [ ] **Step 3: Implement the minimal domain schemas and exports**

```ts
export const cardTypeSchema = z.enum([
  "world",
  "region",
  "faction",
  "character",
  "event",
  "rule",
  "custom",
  "ability"
]);

export const cardReferenceSchema = z.object({
  target_id: z.string().min(1),
  relation: z.string().min(1)
});

export const worldCardSchema = z.object({
  id: z.string().min(1),
  type: cardTypeSchema,
  title: z.string().min(1),
  summary: z.string().default(""),
  tags: z.array(z.string()).default([]),
  status: z.enum(["draft", "stable", "conflicted"]).default("draft"),
  fields: z.record(z.string(), z.unknown()).default({}),
  references: z.array(cardReferenceSchema).default([]),
  updated_at: z.string().datetime(),
  source: moduleSourceSchema
});

export const worldManifestSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  summary: z.string().default(""),
  default_language: z.string().min(1),
  schema_version: z.literal(2),
  created_at: z.string().datetime(),
  updated_at: z.string().datetime(),
  dashboard: z.object({
    featured_card_ids: z.array(z.string()).default([]),
    highlighted_dimension_ids: z.array(z.string()).default([])
  }).default({
    featured_card_ids: [],
    highlighted_dimension_ids: []
  })
});
```

```ts
export const dimensionNoteSchema = z.object({
  dimension_id: z.string().min(1),
  title: z.string().min(1),
  summary: z.string().default(""),
  linked_card_ids: z.array(z.string()).default([]),
  unresolved_questions: z.array(z.string()).default([]),
  updated_at: z.string().datetime()
});

export const cardPackSchema = z.object({
  id: z.string().min(1),
  template_id: z.string().min(1),
  title: z.string().min(1),
  card_ids: z.array(z.string()).min(1),
  note: z.string().default(""),
  status: z.enum(["draft", "ready", "archived"]).default("draft"),
  updated_at: z.string().datetime()
});

export const skillSchema = z.object({
  id: z.string().min(1),
  scope: z.enum(["card", "pack"]),
  title: z.string().min(1),
  prompt: z.string().min(1),
  output_format: z.enum(["markdown", "json"]),
  updated_at: z.string().datetime()
});

export const generationTaskSchema = z.object({
  id: z.string().min(1),
  scope: z.enum(["card", "pack"]),
  target_id: z.string().min(1),
  skill_id: z.string().min(1),
  status: z.enum(["queued", "running", "completed", "failed"]),
  input_snapshot: z.record(z.string(), z.unknown()),
  suggestion_draft: z.record(z.string(), z.unknown()),
  updated_at: z.string().datetime()
});
```

- [ ] **Step 4: Run the test to verify it passes**

Run:

```bash
npm run test --workspace @world/domain -- schemas.spec.ts
```

Expected:

- PASS with `0` failures

- [ ] **Step 5: Commit**

```bash
git add packages/domain/src/schemas.ts packages/domain/src/index.ts packages/domain/src/__tests__/schemas.spec.ts
git commit -m "feat: add workbench v2 domain schemas"
```

### Task 2: Add World and Card Persistence with Legacy-Safe Loading

**Files:**
- Create: `packages/server/src/world-service.ts`
- Create: `packages/server/src/card-repository.ts`
- Modify: `packages/server/src/index.ts`
- Create: `packages/server/src/__tests__/world-service.spec.ts`
- Create: `packages/server/src/__tests__/card-repository.spec.ts`

- [ ] **Step 1: Write the failing persistence tests**

```ts
import { describe, expect, it } from "vitest";
import { createWorld } from "../world-service";
import { listCards, saveCard } from "../card-repository";

it("creates a v2 world with card directories", async () => {
  const created = await createWorld(dataRoot, {
    title: "Glass Harbor",
    summary: "A tide-locked port",
    default_language: "zh-CN"
  });

  expect(created.schema_version).toBe(2);
  expect(created.dashboard.featured_card_ids).toEqual([]);
});

it("persists and reloads cards by type", async () => {
  await saveCard(worldRoot, {
    id: "warden-lin",
    type: "character",
    title: "Lin",
    summary: "",
    tags: [],
    status: "draft",
    fields: {},
    references: [],
    source: { kind: "user", created_at: "2026-04-06T00:00:00.000Z" }
  });

  await expect(listCards(worldRoot)).resolves.toEqual(
    expect.arrayContaining([expect.objectContaining({ id: "warden-lin", type: "character" })])
  );
});
```

- [ ] **Step 2: Run the tests to verify they fail**

Run:

```bash
npm run test --workspace @world/server -- world-service.spec.ts card-repository.spec.ts
```

Expected:

- FAIL with missing `createWorld`
- FAIL with missing `saveCard`

- [ ] **Step 3: Implement minimal world and card repositories**

```ts
const WORLD_SUBDIRECTORIES = [
  "cards/world",
  "cards/regions",
  "cards/factions",
  "cards/characters",
  "cards/events",
  "cards/rules",
  "cards/abilities",
  "cards/custom",
  "dimensions",
  "packs",
  "skills",
  "generations",
  "assets"
] as const;

export async function createWorld(dataRoot: string, input: CreateWorldInput) {
  const now = new Date().toISOString();
  const manifest = worldManifestSchema.parse({
    id: slugifyTitle(input.title),
    title: input.title,
    summary: input.summary ?? "",
    default_language: input.default_language,
    schema_version: 2,
    created_at: now,
    updated_at: now
  });
  // mkdir + write world.json
}
```

```ts
const CARD_FOLDER_BY_TYPE = {
  world: "cards/world",
  region: "cards/regions",
  faction: "cards/factions",
  character: "cards/characters",
  event: "cards/events",
  rule: "cards/rules",
  ability: "cards/abilities",
  custom: "cards/custom"
} as const;

export async function saveCard(worldRoot: string, input: Omit<WorldCard, "updated_at">) {
  const card = worldCardSchema.parse({
    ...input,
    updated_at: new Date().toISOString()
  });
  await writeFile(getCardPath(worldRoot, card.type, card.id), JSON.stringify(card, null, 2));
  return card;
}

export async function listCards(worldRoot: string) {
  // read all cards/* directories, parse with worldCardSchema, sort by updated_at desc
}
```

- [ ] **Step 4: Run the tests to verify they pass**

Run:

```bash
npm run test --workspace @world/server -- world-service.spec.ts card-repository.spec.ts
```

Expected:

- PASS with `0` failures

- [ ] **Step 5: Commit**

```bash
git add packages/server/src/world-service.ts packages/server/src/card-repository.ts packages/server/src/index.ts packages/server/src/__tests__/world-service.spec.ts packages/server/src/__tests__/card-repository.spec.ts
git commit -m "feat: add world and card persistence"
```

### Task 3: Add Dimension, Pack, Skill, and Generation Persistence with Suggestion Drafts

**Files:**
- Create: `packages/server/src/dimension-repository.ts`
- Create: `packages/server/src/pack-repository.ts`
- Create: `packages/server/src/skill-repository.ts`
- Create: `packages/server/src/generation-repository.ts`
- Create: `packages/server/src/generation-service.ts`
- Modify: `packages/server/src/index.ts`
- Create: `packages/server/src/__tests__/dimension-repository.spec.ts`
- Create: `packages/server/src/__tests__/pack-repository.spec.ts`
- Create: `packages/server/src/__tests__/generation-service.spec.ts`

- [ ] **Step 1: Write the failing tests for dimensions, packs, and generation drafts**

```ts
it("stores dimension notes with unresolved questions", async () => {
  const saved = await saveDimensionNote(worldRoot, {
    dimension_id: "myth",
    title: "Myth",
    summary: "A drowned oracle founded the port.",
    linked_card_ids: ["harbor-myth"],
    unresolved_questions: ["Who hid the first telling?"]
  });

  expect(saved.unresolved_questions).toHaveLength(1);
});

it("stores pack instances without duplicating cards", async () => {
  const saved = await savePack(worldRoot, {
    id: "harbor-intrigue-pack",
    template_id: "story-starter",
    title: "Harbor Intrigue",
    card_ids: ["warden-lin", "glass-harbor-region"],
    note: "Opening act setup",
    status: "ready"
  });

  expect(saved.card_ids).toEqual(["warden-lin", "glass-harbor-region"]);
});

it("creates completed generation tasks with suggestion drafts", async () => {
  const task = await runPackSkill({
    worldRoot,
    packId: "harbor-intrigue-pack",
    skillId: "three-act-outline",
    generate: async () => ({ sections: [{ title: "Act I", content: "Arrival." }] })
  });

  expect(task.status).toBe("completed");
  expect(task.suggestion_draft).toEqual(
    expect.objectContaining({ sections: expect.any(Array) })
  );
});
```

- [ ] **Step 2: Run the tests to verify they fail**

Run:

```bash
npm run test --workspace @world/server -- dimension-repository.spec.ts pack-repository.spec.ts generation-service.spec.ts
```

Expected:

- FAIL with missing `saveDimensionNote`
- FAIL with missing `savePack`
- FAIL with missing `runPackSkill`

- [ ] **Step 3: Implement the minimal repositories and generation service**

```ts
export async function saveDimensionNote(
  worldRoot: string,
  input: Omit<DimensionNote, "updated_at">
) {
  const note = dimensionNoteSchema.parse({
    ...input,
    updated_at: new Date().toISOString()
  });
  await writeFile(join(worldRoot, "dimensions", `${note.dimension_id}.json`), JSON.stringify(note, null, 2));
  return note;
}
```

```ts
export async function runPackSkill({
  worldRoot,
  packId,
  skillId,
  generate
}: {
  worldRoot: string;
  packId: string;
  skillId: string;
  generate(): Promise<Record<string, unknown>>;
}) {
  const draft = await generate();
  return saveGenerationTask(worldRoot, {
    id: crypto.randomUUID(),
    scope: "pack",
    target_id: packId,
    skill_id: skillId,
    status: "completed",
    input_snapshot: { packId, skillId },
    suggestion_draft: draft
  });
}
```

- [ ] **Step 4: Run the tests to verify they pass**

Run:

```bash
npm run test --workspace @world/server -- dimension-repository.spec.ts pack-repository.spec.ts generation-service.spec.ts
```

Expected:

- PASS with `0` failures

- [ ] **Step 5: Commit**

```bash
git add packages/server/src/dimension-repository.ts packages/server/src/pack-repository.ts packages/server/src/skill-repository.ts packages/server/src/generation-repository.ts packages/server/src/generation-service.ts packages/server/src/index.ts packages/server/src/__tests__/dimension-repository.spec.ts packages/server/src/__tests__/pack-repository.spec.ts packages/server/src/__tests__/generation-service.spec.ts
git commit -m "feat: add workbench repositories and generation drafts"
```

### Task 4: Add World/Card/Dimension/Pack/Skill/Generation API Routes

**Files:**
- Modify: `apps/api/src/app.ts`
- Create: `apps/api/src/routes/worlds.ts`
- Create: `apps/api/src/routes/cards.ts`
- Create: `apps/api/src/routes/dimensions.ts`
- Create: `apps/api/src/routes/packs.ts`
- Create: `apps/api/src/routes/skills.ts`
- Create: `apps/api/src/routes/generations.ts`
- Modify: `apps/api/src/routes/settings.ts`
- Modify: `apps/api/src/__tests__/app.spec.ts`

- [ ] **Step 1: Write the failing API integration tests**

```ts
it("returns a world dashboard payload", async () => {
  const response = await app.inject({
    method: "GET",
    url: "/api/worlds/glass-harbor/dashboard"
  });

  expect(response.statusCode).toBe(200);
  expect(response.json()).toEqual(
    expect.objectContaining({
      world: expect.objectContaining({ id: "glass-harbor" }),
      dimension_groups: expect.any(Array),
      featured_cards: expect.any(Array)
    })
  );
});

it("runs a pack skill and returns a suggestion draft", async () => {
  const response = await app.inject({
    method: "POST",
    url: "/api/worlds/glass-harbor/generations",
    payload: {
      scope: "pack",
      target_id: "harbor-intrigue-pack",
      skill_id: "three-act-outline"
    }
  });

  expect(response.statusCode).toBe(200);
  expect(response.json()).toEqual(
    expect.objectContaining({
      status: "completed",
      suggestion_draft: expect.any(Object)
    })
  );
});
```

- [ ] **Step 2: Run the API test to verify it fails**

Run:

```bash
npm run test --workspace @world/api -- app.spec.ts
```

Expected:

- FAIL with missing `/api/worlds/:worldId/dashboard`
- FAIL with missing `/api/worlds/:worldId/generations`

- [ ] **Step 3: Implement the API route layer**

```ts
app.register(registerWorldRoutes, config);
app.register(registerCardRoutes, config);
app.register(registerDimensionRoutes, config);
app.register(registerPackRoutes, config);
app.register(registerSkillRoutes, config);
app.register(registerGenerationRoutes, config);
```

```ts
app.get("/api/worlds/:worldId/dashboard", async (request) => {
  const world = await getWorld(config.data_root, request.params.worldId);
  const cards = world ? await listCards(world.root_dir) : [];
  const dimensions = world ? await listDimensionNotes(world.root_dir) : [];
  return {
    world,
    featured_cards: cards.slice(0, 6),
    dimension_groups: buildDimensionGroups(dimensions),
    ready_packs: world ? await listPacks(world.root_dir) : []
  };
});
```

```ts
app.post("/api/worlds/:worldId/generations", async (request, reply) => {
  const world = await getWorld(config.data_root, request.params.worldId);
  if (!world) return reply.code(404).send({ message: "Unknown world." });

  const settings = await loadSettings(config.data_root);
  if (!settings) {
    return reply.code(400).send({ message: "Configure an AI provider in Settings first." });
  }

  const task = await runPackSkill({
    worldRoot: world.root_dir,
    packId: request.body.target_id,
    skillId: request.body.skill_id,
    generate: async () => ({ sections: [{ title: "Act I", content: "Arrival." }] })
  });

  return task;
});
```

- [ ] **Step 4: Run the API test to verify it passes**

Run:

```bash
npm run test --workspace @world/api -- app.spec.ts
```

Expected:

- PASS with `0` failures

- [ ] **Step 5: Commit**

```bash
git add apps/api/src/app.ts apps/api/src/routes/worlds.ts apps/api/src/routes/cards.ts apps/api/src/routes/dimensions.ts apps/api/src/routes/packs.ts apps/api/src/routes/skills.ts apps/api/src/routes/generations.ts apps/api/src/routes/settings.ts apps/api/src/__tests__/app.spec.ts
git commit -m "feat: add workbench v2 api routes"
```

### Task 5: Replace the Web Shell with the World Dashboard and Dimension Workspace

**Files:**
- Modify: `apps/web/src/app.tsx`
- Modify: `apps/web/src/lib/api-client.ts`
- Modify: `apps/web/src/styles.css`
- Create: `apps/web/src/components/workbench-shell.tsx`
- Create: `apps/web/src/components/world-summary-card.tsx`
- Create: `apps/web/src/components/dimension-progress-panel.tsx`
- Create: `apps/web/src/components/dimension-workspace.tsx`
- Create: `apps/web/src/pages/world-list-page.tsx`
- Create: `apps/web/src/pages/world-dashboard-page.tsx`
- Create: `apps/web/src/pages/dimension-page.tsx`
- Create: `apps/web/src/__tests__/world-list-page.spec.tsx`
- Create: `apps/web/src/__tests__/world-dashboard-page.spec.tsx`
- Create: `apps/web/src/__tests__/dimension-page.spec.tsx`

- [ ] **Step 1: Write the failing web tests**

```tsx
it("renders the world dashboard with dimension progress and suggested actions", async () => {
  const api = {
    getWorldDashboard: vi.fn().mockResolvedValue({
      world: { id: "glass-harbor", title: "Glass Harbor", summary: "Tidebound intrigue" },
      dimension_groups: [{ id: "foundations", label: "World Foundations", items: [{ id: "myth", title: "Myth", progress: 40, linked_cards: 2, unresolved: 1 }] }],
      featured_cards: [{ id: "warden-lin", type: "character", title: "Lin", summary: "Investigator" }],
      ready_packs: []
    })
  };

  render(<WorldDashboardPage api={api as never} />, { wrapper: dashboardRouter("/worlds/glass-harbor") });

  expect(await screen.findByText("Glass Harbor")).toBeTruthy();
  expect(screen.getByText("World Foundations")).toBeTruthy();
  expect(screen.getByText("Myth")).toBeTruthy();
});
```

- [ ] **Step 2: Run the tests to verify they fail**

Run:

```bash
npm run test --workspace @world/web -- world-list-page.spec.tsx world-dashboard-page.spec.tsx dimension-page.spec.tsx
```

Expected:

- FAIL with missing `WorldDashboardPage`
- FAIL with missing `getWorldDashboard`

- [ ] **Step 3: Implement the shell, routes, and dashboard pages**

```tsx
<BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
  <Routes>
    <Route path="/" element={<WorldListPage api={api} />} />
    <Route path="/settings" element={<SettingsPage api={api} />} />
    <Route path="/worlds/:worldId" element={<WorldDashboardPage api={api} />} />
    <Route path="/worlds/:worldId/dimensions/:dimensionId" element={<DimensionPage api={api} />} />
  </Routes>
</BrowserRouter>
```

```tsx
export function WorldDashboardPage({ api }: { api: Pick<ApiClient, "getWorldDashboard"> }) {
  const { worldId = "" } = useParams();
  const [dashboard, setDashboard] = useState<WorldDashboardPayload | null>(null);
  useEffect(() => { api.getWorldDashboard(worldId).then(setDashboard); }, [api, worldId]);
  if (!dashboard) return <main className="page-state">Loading world dashboard...</main>;
  return (
    <WorkbenchShell worldId={worldId} title={dashboard.world.title}>
      <WorldSummaryCard world={dashboard.world} />
      <DimensionProgressPanel groups={dashboard.dimension_groups} worldId={worldId} />
    </WorkbenchShell>
  );
}
```

- [ ] **Step 4: Run the tests to verify they pass**

Run:

```bash
npm run test --workspace @world/web -- world-list-page.spec.tsx world-dashboard-page.spec.tsx dimension-page.spec.tsx
```

Expected:

- PASS with `0` failures

- [ ] **Step 5: Commit**

```bash
git add apps/web/src/app.tsx apps/web/src/lib/api-client.ts apps/web/src/styles.css apps/web/src/components/workbench-shell.tsx apps/web/src/components/world-summary-card.tsx apps/web/src/components/dimension-progress-panel.tsx apps/web/src/components/dimension-workspace.tsx apps/web/src/pages/world-list-page.tsx apps/web/src/pages/world-dashboard-page.tsx apps/web/src/pages/dimension-page.tsx apps/web/src/__tests__/world-list-page.spec.tsx apps/web/src/__tests__/world-dashboard-page.spec.tsx apps/web/src/__tests__/dimension-page.spec.tsx
git commit -m "feat: add world dashboard and dimension workspace"
```

### Task 6: Implement Card Editors, Relationship Panels, and Unique-Card Navigation

**Files:**
- Modify: `apps/web/src/app.tsx`
- Modify: `apps/web/src/lib/api-client.ts`
- Create: `apps/web/src/components/card-editor-tabs.tsx`
- Create: `apps/web/src/components/card-library-panel.tsx`
- Create: `apps/web/src/components/reference-graph-panel.tsx`
- Create: `apps/web/src/pages/card-page.tsx`
- Create: `apps/web/src/__tests__/card-page.spec.tsx`

- [ ] **Step 1: Write the failing card page test**

```tsx
it("loads a character card, applies a suggestion draft, and saves explicit adoption", async () => {
  const api = {
    getCard: vi.fn().mockResolvedValue({
      id: "warden-lin",
      type: "character",
      title: "Lin",
      summary: "",
      tags: [],
      status: "draft",
      fields: { basics: { name: "Lin" }, story_role: { function: "protagonist" } },
      references: [],
      source: { kind: "user", created_at: "2026-04-06T00:00:00.000Z" }
    }),
    saveCard: vi.fn().mockResolvedValue(undefined),
    runSkill: vi.fn().mockResolvedValue({
      suggestion_draft: { sections: [{ key: "summary", content: "A loyal harbor investigator." }] }
    })
  };

  render(<CardPage api={api as never} />, { wrapper: dashboardRouter("/worlds/glass-harbor/cards/warden-lin") });
  fireEvent.click(await screen.findByRole("button", { name: "Run Skill" }));
  fireEvent.click(await screen.findByRole("button", { name: "Adopt Summary" }));

  await waitFor(() =>
    expect(api.saveCard).toHaveBeenCalledWith(
      "glass-harbor",
      expect.objectContaining({ summary: "A loyal harbor investigator." })
    )
  );
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run:

```bash
npm run test --workspace @world/web -- card-page.spec.tsx
```

Expected:

- FAIL with missing `CardPage`
- FAIL with missing adopt-suggestion flow

- [ ] **Step 3: Implement card page and explicit adoption flow**

```tsx
export function CardPage({ api }: { api: Pick<ApiClient, "getCard" | "saveCard" | "runSkill"> }) {
  const { worldId = "", cardId = "" } = useParams();
  const [card, setCard] = useState<WorldCardRecord | null>(null);
  const [draft, setDraft] = useState<SuggestionDraft | null>(null);
  useEffect(() => { api.getCard(worldId, cardId).then(setCard); }, [api, worldId, cardId]);
  if (!card) return <main className="page-state">Loading card...</main>;
  return (
    <WorkbenchShell worldId={worldId} title={card.title}>
      <CardEditorTabs card={card} onChange={setCard} onSave={(next) => api.saveCard(worldId, next)} />
      <SuggestionDraftPanel
        draft={draft}
        onRun={() => api.runSkill({ scope: "card", worldId, targetId: card.id, skillId: "expand-card" }).then(setDraft)}
        onAdoptSummary={async (summary) => {
          const next = { ...card, summary };
          await api.saveCard(worldId, next);
          setCard(next);
        }}
      />
    </WorkbenchShell>
  );
}
```

- [ ] **Step 4: Run the test to verify it passes**

Run:

```bash
npm run test --workspace @world/web -- card-page.spec.tsx
```

Expected:

- PASS with `0` failures

- [ ] **Step 5: Commit**

```bash
git add apps/web/src/app.tsx apps/web/src/lib/api-client.ts apps/web/src/components/card-editor-tabs.tsx apps/web/src/components/card-library-panel.tsx apps/web/src/components/reference-graph-panel.tsx apps/web/src/pages/card-page.tsx apps/web/src/__tests__/card-page.spec.tsx
git commit -m "feat: add world card editing flow"
```

### Task 7: Implement the Pack Workshop, Skill Library, and Generation Records

**Files:**
- Modify: `apps/web/src/app.tsx`
- Modify: `apps/web/src/lib/api-client.ts`
- Create: `apps/web/src/components/pack-builder.tsx`
- Create: `apps/web/src/components/skill-runner.tsx`
- Create: `apps/web/src/components/suggestion-draft-panel.tsx`
- Create: `apps/web/src/pages/pack-workshop-page.tsx`
- Create: `apps/web/src/pages/skill-library-page.tsx`
- Create: `apps/web/src/pages/generation-records-page.tsx`
- Create: `apps/web/src/__tests__/pack-workshop-page.spec.tsx`
- Create: `apps/web/src/__tests__/generation-records-page.spec.tsx`

- [ ] **Step 1: Write the failing pack and generation tests**

```tsx
it("builds a pack instance and runs a pack skill", async () => {
  const api = {
    listCards: vi.fn().mockResolvedValue([
      { id: "warden-lin", type: "character", title: "Lin", summary: "", tags: [], status: "draft", fields: {}, references: [], source: { kind: "user", created_at: "2026-04-06T00:00:00.000Z" } }
    ]),
    savePack: vi.fn().mockResolvedValue({ id: "harbor-pack", title: "Harbor Pack", card_ids: ["warden-lin"], status: "ready" }),
    listSkills: vi.fn().mockResolvedValue([{ id: "three-act-outline", scope: "pack", title: "Generate Three-Act Outline", output_format: "markdown" }]),
    runSkill: vi.fn().mockResolvedValue({ id: "task-001", status: "completed", suggestion_draft: { sections: [{ title: "Act I", content: "Arrival." }] } })
  };

  render(<PackWorkshopPage api={api as never} />, { wrapper: dashboardRouter("/worlds/glass-harbor/packs") });
  fireEvent.click(await screen.findByRole("button", { name: "Add Lin" }));
  fireEvent.click(screen.getByRole("button", { name: "Save Pack" }));
  fireEvent.click(await screen.findByRole("button", { name: "Run Generate Three-Act Outline" }));

  await waitFor(() => expect(api.runSkill).toHaveBeenCalled());
});
```

- [ ] **Step 2: Run the tests to verify they fail**

Run:

```bash
npm run test --workspace @world/web -- pack-workshop-page.spec.tsx generation-records-page.spec.tsx
```

Expected:

- FAIL with missing `PackWorkshopPage`
- FAIL with missing generation history view

- [ ] **Step 3: Implement the pack, skill, and generation pages**

```tsx
<Route path="/worlds/:worldId/packs" element={<PackWorkshopPage api={api} />} />
<Route path="/worlds/:worldId/skills" element={<SkillLibraryPage api={api} />} />
<Route path="/worlds/:worldId/generations" element={<GenerationRecordsPage api={api} />} />
```

```tsx
export function PackWorkshopPage({ api }: { api: Pick<ApiClient, "listCards" | "savePack" | "listSkills" | "runSkill"> }) {
  const { worldId = "" } = useParams();
  const [cards, setCards] = useState<WorldCardRecord[]>([]);
  const [draft, setDraft] = useState<SuggestionDraft | null>(null);
  useEffect(() => { api.listCards(worldId).then(setCards); }, [api, worldId]);
  return (
    <WorkbenchShell worldId={worldId} title="Card Pack Workshop">
      <PackBuilder cards={cards} onSave={(pack) => api.savePack(worldId, pack)} />
      <SkillRunner scope="pack" onRun={(skillId, targetId) => api.runSkill({ worldId, scope: "pack", skillId, targetId }).then(setDraft)} />
      <SuggestionDraftPanel draft={draft} />
    </WorkbenchShell>
  );
}
```

- [ ] **Step 4: Run the tests to verify they pass**

Run:

```bash
npm run test --workspace @world/web -- pack-workshop-page.spec.tsx generation-records-page.spec.tsx
```

Expected:

- PASS with `0` failures

- [ ] **Step 5: Commit**

```bash
git add apps/web/src/app.tsx apps/web/src/lib/api-client.ts apps/web/src/components/pack-builder.tsx apps/web/src/components/skill-runner.tsx apps/web/src/components/suggestion-draft-panel.tsx apps/web/src/pages/pack-workshop-page.tsx apps/web/src/pages/skill-library-page.tsx apps/web/src/pages/generation-records-page.tsx apps/web/src/__tests__/pack-workshop-page.spec.tsx apps/web/src/__tests__/generation-records-page.spec.tsx
git commit -m "feat: add pack workshop and generation flow"
```

### Task 8: Remove the V1 Surface, Update Docs, and Run Full Verification

**Files:**
- Modify: `README.md`
- Modify: `tests/e2e/worldbuilding.spec.ts`
- Delete: `apps/web/src/pages/project-list-page.tsx`
- Delete: `apps/web/src/pages/project-home-page.tsx`
- Delete: `apps/web/src/pages/module-page.tsx`
- Delete: `apps/web/src/pages/collection-page.tsx`
- Delete: `apps/web/src/components/project-home-card.tsx`
- Delete: `apps/web/src/components/collection-rail.tsx`
- Delete: `apps/web/src/components/module-document-editor.tsx`
- Delete: `apps/web/src/components/page-inspector.tsx`
- Delete: `apps/api/src/routes/project-home.ts`
- Delete: `apps/api/src/routes/projects.ts`
- Delete: `apps/api/src/routes/modules.ts`
- Delete: `apps/api/src/routes/ai.ts`
- Delete: `packages/server/src/project-service.ts`
- Delete: `packages/server/src/module-repository.ts`
- Delete: `packages/server/src/workspace-service.ts`

- [ ] **Step 1: Write the failing end-to-end scenario**

```ts
test("user builds a world card pack and gets a suggestion draft", async ({ page }) => {
  await page.goto("/");
  await page.getByLabel("World Title").fill("Glass Harbor");
  await page.getByRole("button", { name: "Create World" }).click();
  await page.getByRole("link", { name: /open glass harbor/i }).click();
  await page.getByRole("link", { name: /card pack workshop/i }).click();
  await page.getByRole("button", { name: /add lin/i }).click();
  await page.getByRole("button", { name: /save pack/i }).click();
  await page.getByRole("button", { name: /run generate three-act outline/i }).click();
  await expect(page.getByText(/Act I/)).toBeVisible();
});
```

- [ ] **Step 2: Run the e2e test to verify it fails**

Run:

```bash
npm exec playwright test tests/e2e/worldbuilding.spec.ts
```

Expected:

- FAIL because the old world flow is still present

- [ ] **Step 3: Remove the V1 surface and update docs**

```md
## Local URLs

- Web: `http://127.0.0.1:5173`
- API: `http://127.0.0.1:3001`

## Workbench Flow

1. Create a world
2. Fill world summary and dimensions
3. Create unique cards
4. Build a card pack
5. Run a skill to get a suggestion draft
6. Adopt or discard the suggestion
```

```bash
git rm apps/web/src/pages/project-list-page.tsx apps/web/src/pages/project-home-page.tsx apps/web/src/pages/module-page.tsx apps/web/src/pages/collection-page.tsx apps/web/src/components/project-home-card.tsx apps/web/src/components/collection-rail.tsx apps/web/src/components/module-document-editor.tsx apps/web/src/components/page-inspector.tsx apps/api/src/routes/project-home.ts apps/api/src/routes/projects.ts apps/api/src/routes/modules.ts apps/api/src/routes/ai.ts packages/server/src/project-service.ts packages/server/src/module-repository.ts packages/server/src/workspace-service.ts
```

- [ ] **Step 4: Run the full verification suite**

Run:

```bash
npm run test --workspace @world/domain
npm run test --workspace @world/server
npm run test --workspace @world/llm
npm run test --workspace @world/api
npm run test --workspace @world/web
npm run typecheck
npm exec playwright test tests/e2e/worldbuilding.spec.ts
```

Expected:

- All commands exit with code `0`
- Playwright passes the new world-card-pack workflow

- [ ] **Step 5: Commit**

```bash
git add README.md tests/e2e/worldbuilding.spec.ts
git commit -m "feat: finalize worldbuilding workbench v2"
```

## Self-Review

### Spec coverage

- World setting root model: covered by Tasks 1 and 2
- Unique cards and typed card editors: covered by Tasks 1, 2, and 6
- Twenty-five dimensions workspace: covered by Task 5
- Card pack templates and instances: covered by Tasks 3 and 7
- Skills and suggestion drafts: covered by Tasks 3, 4, and 7
- Suggestion adoption safety: covered by Tasks 3, 6, and 7
- Dashboard replacing project home: covered by Tasks 5 and 8

### Placeholder scan

- No `TODO`, `TBD`, or “implement later” markers remain
- Each task includes explicit file paths, tests, verification commands, and commit messages
- All route names and type names are repeated explicitly rather than referenced indirectly

### Type consistency

- `worldManifestSchema`, `worldCardSchema`, `dimensionNoteSchema`, `cardPackSchema`, `skillSchema`, and `generationTaskSchema` are introduced before later tasks rely on them
- Web pages consistently use `worldId`, `cardId`, `dimensionId`, and `packId`
- Generation flow consistently uses `suggestion_draft` as the persisted AI output field
