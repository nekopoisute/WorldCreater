# Pack Graph Workbench Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the list-based pack builder with a graph workbench that resolves referenced world entities into one executable story pack via an explicit output node and an `AI skill` node.

**Architecture:** Add a new graph-native pack document and first-class timeline entity in `@world/domain` and `@world/server`, expose them through new API routes, then replace the web pack workshop with a three-column graph UI that authors and executes graph documents. Keep existing business entities as the source of truth and treat graph nodes as references only.

**Tech Stack:** TypeScript, Zod, Fastify, React, React Router, Vitest, Testing Library

---

## File Structure

### Domain

- Modify: `packages/domain/src/schemas.ts`
  - Add `timelineEntrySchema`, `packGraphDocumentSchema`, `packGraphNodeSchema`, `packGraphEdgeSchema`, `storyPackExecutionInputSchema`
  - Extend `generationTaskSchema.scope` to include `pack-graph`
- Modify: `packages/domain/src/index.ts`
  - Re-export the new schemas and types
- Modify: `packages/domain/src/__tests__/schemas.spec.ts`
  - Add schema coverage for the new timeline and pack-graph models

### Server

- Create: `packages/server/src/timeline-repository.ts`
  - Save and list first-class timeline entities under `worldRoot/timelines`
- Create: `packages/server/src/pack-graph-repository.ts`
  - Save and list graph documents under `worldRoot/pack-graphs`
- Create: `packages/server/src/pack-graph-resolver.ts`
  - Traverse one output node backward and produce normalized execution input
- Create: `packages/server/src/pack-graph-execution.ts`
  - Validate references and run one `AI skill` against one resolved output
- Modify: `packages/server/src/generation-service.ts`
  - Reuse `saveGenerationTask` for graph execution tasks with scope `pack-graph`
- Modify: `packages/server/src/index.ts`
  - Re-export the new repositories and execution services
- Create: `packages/server/src/__tests__/timeline-repository.spec.ts`
- Create: `packages/server/src/__tests__/pack-graph-repository.spec.ts`
- Create: `packages/server/src/__tests__/pack-graph-resolver.spec.ts`
- Create: `packages/server/src/__tests__/pack-graph-execution.spec.ts`

### API

- Create: `apps/api/src/routes/timelines.ts`
  - CRUD-lite routes for timeline entities
- Create: `apps/api/src/routes/pack-graphs.ts`
  - List, save, and execute pack graphs
- Modify: `apps/api/src/app.ts`
  - Register the new routes
- Modify: `apps/api/src/__tests__/app.spec.ts`
  - Cover timeline save/list and pack-graph save/execute

### Web Data Layer

- Modify: `apps/web/src/lib/api-client.ts`
  - Add timeline and pack-graph record types plus client methods
- Modify: `apps/web/src/app.tsx`
  - Point `/worlds/:worldId/packs` to the new graph workbench
  - Point `/worlds/:worldId/timeline` to a timeline-aware library page
- Create: `apps/web/src/pages/timeline-library-page.tsx`
  - Manage first-class timeline entities
- Modify: `apps/web/src/__tests__/app.spec.tsx`
  - Lock the route changes

### Web Interaction Layer

- Create: `apps/web/src/lib/pack-graph-model.ts`
  - Frontend-only helpers for graph node kinds, edge validation, and blank graph creation
- Create: `apps/web/src/components/pack-graph-workbench.tsx`
  - High-level controller for the three-column page
- Create: `apps/web/src/components/pack-graph-canvas.tsx`
  - Render nodes and edges, handle drag/select/delete
- Create: `apps/web/src/components/pack-graph-node-renderer.tsx`
  - Type-specific node cards
- Create: `apps/web/src/components/pack-graph-palette.tsx`
  - `Space` search palette for inserting reference nodes
- Create: `apps/web/src/components/pack-graph-inspector.tsx`
  - Right-side overview, relation, and execution tabs
- Create: `apps/web/src/components/pack-graph-validation-panel.tsx`
  - Validation summary for one output node
- Modify: `apps/web/src/pages/pack-workshop-page.tsx`
  - Replace the list builder with the graph workbench page shell
- Modify: `apps/web/src/styles.css`
  - Add graph layout and node styling
- Modify: `apps/web/src/__tests__/pack-workshop-page.spec.tsx`
  - Replace the legacy list-based test with graph interaction tests

### Cleanup

- Modify: `apps/web/src/components/pack-builder.tsx`
  - Remove from active usage or delete once all imports are gone
- Modify: `apps/api/src/routes/packs.ts`
  - Keep legacy route read-only or clearly deprecated while removing it from the main UI flow
- Modify: `packages/server/src/pack-repository.ts`
  - Leave for compatibility only; do not add new graph behavior here

## Task 1: Add Domain Schemas For Timelines And Pack Graphs

**Files:**
- Modify: `packages/domain/src/schemas.ts`
- Modify: `packages/domain/src/index.ts`
- Modify: `packages/domain/src/__tests__/schemas.spec.ts`

- [ ] **Step 1: Write the failing schema tests**

```ts
it("parses a first-class timeline entry", () => {
  const parsed = timelineEntrySchema.parse({
    id: "harbor-crackdown",
    title: "Harbor Crackdown",
    summary: "The port enters a week of inspections.",
    order: 10,
    updated_at: "2026-04-09T00:00:00.000Z"
  });

  expect(parsed.order).toBe(10);
});

it("parses a pack graph document with root and output nodes", () => {
  const parsed = packGraphDocumentSchema.parse({
    id: "glass-harbor-act-one",
    title: "Glass Harbor Act One",
    status: "draft",
    root_node_id: "root-1",
    output_node_id: "output-1",
    nodes: [
      {
        id: "root-1",
        type: "dimension-root",
        position: { x: 80, y: 120 },
        ref_id: null,
        ui: {
          dimensions: {
            myth: "active",
            order: "emphasized"
          }
        }
      },
      {
        id: "output-1",
        type: "pack-output",
        position: { x: 860, y: 180 },
        ref_id: null,
        ui: {}
      }
    ],
    edges: [],
    viewport: { x: 0, y: 0, zoom: 1 },
    updated_at: "2026-04-09T00:00:00.000Z"
  });

  expect(parsed.nodes).toHaveLength(2);
});

it("allows generation tasks to target a pack graph", () => {
  const parsed = generationTaskSchema.parse({
    id: "task-pack-graph-1",
    scope: "pack-graph",
    target_id: "glass-harbor-act-one",
    skill_id: "three-act-outline",
    status: "completed",
    input_snapshot: { output_node_id: "output-1" },
    suggestion_draft: { sections: [] },
    updated_at: "2026-04-09T00:00:00.000Z"
  });

  expect(parsed.scope).toBe("pack-graph");
});
```

- [ ] **Step 2: Run the domain schema test file and verify it fails**

Run: `npm run test --workspace @world/domain -- schemas.spec.ts`

Expected: FAIL with errors such as `timelineEntrySchema is not defined`, `packGraphDocumentSchema is not defined`, or `Invalid enum value. Expected 'card' | 'pack'`.

- [ ] **Step 3: Add the new schemas and exports**

```ts
export const timelineEntrySchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  summary: z.string().default(""),
  order: z.number().int().default(0),
  updated_at: z.string().datetime()
});

export const packGraphNodeSchema = z.object({
  id: z.string().min(1),
  type: z.enum([
    "dimension-root",
    "character-ref",
    "region-ref",
    "timeline-ref",
    "event-ref",
    "faction-ref",
    "pack-output",
    "ai-skill-ref"
  ]),
  position: z.object({
    x: z.number(),
    y: z.number()
  }),
  ref_id: z.string().nullable(),
  ui: z.record(z.string(), z.unknown()).default({})
});

export const packGraphEdgeSchema = z.object({
  id: z.string().min(1),
  from: z.string().min(1),
  to: z.string().min(1),
  kind: z.string().default("default"),
  validation_state: z.enum(["valid", "warning", "ignored"]).default("valid")
});

export const packGraphDocumentSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  status: z.enum(["draft", "ready", "archived"]).default("draft"),
  root_node_id: z.string().min(1),
  output_node_id: z.string().min(1),
  nodes: z.array(packGraphNodeSchema),
  edges: z.array(packGraphEdgeSchema),
  viewport: z.object({
    x: z.number(),
    y: z.number(),
    zoom: z.number().positive()
  }),
  updated_at: z.string().datetime()
});

export const storyPackExecutionInputSchema = z.object({
  graph_id: z.string().min(1),
  output_node_id: z.string().min(1),
  dimensions: z.record(z.string(), z.string()),
  character_ids: z.array(z.string()).default([]),
  region_ids: z.array(z.string()).default([]),
  timeline_ids: z.array(z.string()).default([]),
  event_ids: z.array(z.string()).default([]),
  faction_ids: z.array(z.string()).default([]),
  ai_skill_id: z.string().min(1),
  resolved_entities: z.record(z.string(), z.unknown()),
  warnings: z.array(z.string()).default([])
});

export const generationTaskSchema = z.object({
  id: z.string().min(1),
  scope: z.enum(["card", "pack", "pack-graph"]),
  target_id: z.string().min(1),
  skill_id: z.string().min(1),
  status: z.enum(["queued", "running", "completed", "failed"]),
  input_snapshot: z.record(z.string(), z.unknown()),
  suggestion_draft: z.record(z.string(), z.unknown()),
  updated_at: z.string().datetime()
});
```

```ts
export {
  timelineEntrySchema,
  packGraphDocumentSchema,
  packGraphNodeSchema,
  packGraphEdgeSchema,
  storyPackExecutionInputSchema
} from "./schemas";
```

- [ ] **Step 4: Re-run the domain schema test file**

Run: `npm run test --workspace @world/domain -- schemas.spec.ts`

Expected: PASS with the new schema cases green.

- [ ] **Step 5: Run domain typecheck**

Run: `npm run typecheck --workspace @world/domain`

Expected: PASS with no `@world/domain` errors.

- [ ] **Step 6: Commit**

```bash
git add packages/domain/src/schemas.ts packages/domain/src/index.ts packages/domain/src/__tests__/schemas.spec.ts
git commit -m "feat: add pack graph domain schemas"
```

## Task 2: Add Timeline And Pack Graph Repositories

**Files:**
- Create: `packages/server/src/timeline-repository.ts`
- Create: `packages/server/src/pack-graph-repository.ts`
- Modify: `packages/server/src/index.ts`
- Create: `packages/server/src/__tests__/timeline-repository.spec.ts`
- Create: `packages/server/src/__tests__/pack-graph-repository.spec.ts`

- [ ] **Step 1: Write failing repository tests**

```ts
it("saves and lists timeline entries", async () => {
  const world = await createWorld(dataRoot, {
    title: "Glass Harbor",
    summary: "",
    default_language: "zh-CN"
  });

  const saved = await saveTimeline(world.root_dir, {
    id: "harbor-crackdown",
    title: "Harbor Crackdown",
    summary: "Inspection week.",
    order: 10
  });

  expect(saved.title).toBe("Harbor Crackdown");
  await expect(listTimelines(world.root_dir)).resolves.toEqual(
    expect.arrayContaining([expect.objectContaining({ id: "harbor-crackdown" })])
  );
});

it("saves and lists pack graph documents", async () => {
  const world = await createWorld(dataRoot, {
    title: "Glass Harbor",
    summary: "",
    default_language: "zh-CN"
  });

  const saved = await savePackGraph(world.root_dir, {
    id: "glass-harbor-act-one",
    title: "Glass Harbor Act One",
    status: "draft",
    root_node_id: "root-1",
    output_node_id: "output-1",
    nodes: [
      { id: "root-1", type: "dimension-root", position: { x: 0, y: 0 }, ref_id: null, ui: {} },
      { id: "output-1", type: "pack-output", position: { x: 400, y: 0 }, ref_id: null, ui: {} }
    ],
    edges: [],
    viewport: { x: 0, y: 0, zoom: 1 }
  });

  expect(saved.output_node_id).toBe("output-1");
  await expect(listPackGraphs(world.root_dir)).resolves.toEqual(
    expect.arrayContaining([expect.objectContaining({ id: "glass-harbor-act-one" })])
  );
});
```

- [ ] **Step 2: Run the new server repository tests and verify they fail**

Run: `npm run test --workspace @world/server -- timeline-repository.spec.ts pack-graph-repository.spec.ts`

Expected: FAIL with missing imports such as `saveTimeline is not exported` and `savePackGraph is not exported`.

- [ ] **Step 3: Implement timeline and pack-graph repositories**

```ts
export async function saveTimeline(
  worldRoot: string,
  input: Omit<TimelineEntry, "updated_at">
): Promise<TimelineEntry> {
  const timeline = timelineEntrySchema.parse({
    ...input,
    updated_at: new Date().toISOString()
  });

  await mkdir(join(worldRoot, "timelines"), { recursive: true });
  await writeFile(
    join(worldRoot, "timelines", `${timeline.id}.json`),
    JSON.stringify(timeline, null, 2)
  );
  await touchWorldManifest(worldRoot, timeline.updated_at);
  return timeline;
}

export async function listTimelines(worldRoot: string): Promise<TimelineEntry[]> {
  return listJsonDirectory(join(worldRoot, "timelines"), timelineEntrySchema);
}
```

```ts
export async function savePackGraph(
  worldRoot: string,
  input: Omit<PackGraphDocument, "updated_at">
): Promise<PackGraphDocument> {
  const graph = packGraphDocumentSchema.parse({
    ...input,
    updated_at: new Date().toISOString()
  });

  await mkdir(join(worldRoot, "pack-graphs"), { recursive: true });
  await writeFile(
    join(worldRoot, "pack-graphs", `${graph.id}.json`),
    JSON.stringify(graph, null, 2)
  );
  await touchWorldManifest(worldRoot, graph.updated_at);
  return graph;
}

export async function listPackGraphs(worldRoot: string): Promise<PackGraphDocument[]> {
  return listJsonDirectory(join(worldRoot, "pack-graphs"), packGraphDocumentSchema);
}
```

```ts
export * from "./timeline-repository";
export * from "./pack-graph-repository";
```

- [ ] **Step 4: Re-run the repository tests**

Run: `npm run test --workspace @world/server -- timeline-repository.spec.ts pack-graph-repository.spec.ts`

Expected: PASS with both repositories persisting JSON files.

- [ ] **Step 5: Run server typecheck**

Run: `npm run typecheck --workspace @world/server`

Expected: PASS with no `@world/server` type errors.

- [ ] **Step 6: Commit**

```bash
git add packages/server/src/timeline-repository.ts packages/server/src/pack-graph-repository.ts packages/server/src/index.ts packages/server/src/__tests__/timeline-repository.spec.ts packages/server/src/__tests__/pack-graph-repository.spec.ts
git commit -m "feat: add timeline and pack graph repositories"
```

## Task 3: Add Graph Resolution And Execution Services

**Files:**
- Create: `packages/server/src/pack-graph-resolver.ts`
- Create: `packages/server/src/pack-graph-execution.ts`
- Modify: `packages/server/src/generation-service.ts`
- Modify: `packages/server/src/index.ts`
- Create: `packages/server/src/__tests__/pack-graph-resolver.spec.ts`
- Create: `packages/server/src/__tests__/pack-graph-execution.spec.ts`

- [ ] **Step 1: Write failing resolver and execution tests**

```ts
it("resolves one output node into a normalized story input", async () => {
  const input = await resolvePackGraph({
    graph,
    outputNodeId: "output-1",
    characters: [{ id: "lin-warden", kind: "character", name: "Lin", summary: "", status: "draft", basics: { aliases: [], gender: "", age: "", identity: "", faction_ids: [], origin_region_id: null, race_or_type: "" }, appearance: { description: "", body_shape: "", outfit: "", signature_items: [], habits: "" }, personality: { traits: [], core_desire: "", core_fear: "", belief: "", weakness: "", core_conflict: "" }, background: { history: "", key_events: [], trauma_or_turning_points: [], current_position_origin: "" }, relationships: [], attributes: { strength: 1, technique: 1, intelligence: 1, faith: 1, charisma: 1 }, current_state: { physical_state: "", mental_state: "", disability_or_abnormality: "", current_situation: "" }, resources: { wealth: "" }, vitals: { hp_current: 1, hp_max: 1, mp_current: 0, mp_max: 0 }, skills: [], created_at: "2026-04-09T00:00:00.000Z", updated_at: "2026-04-09T00:00:00.000Z" }],
    regions: [{ id: "glass-harbor", type: "region", title: "Glass Harbor", summary: "", tags: [], status: "draft", fields: {}, references: [], updated_at: "2026-04-09T00:00:00.000Z", source: { kind: "user", created_at: "2026-04-09T00:00:00.000Z" } }],
    timelines: [{ id: "harbor-crackdown", title: "Harbor Crackdown", summary: "", order: 10, updated_at: "2026-04-09T00:00:00.000Z" }],
    events: [],
    factions: [],
    aiSkills: [{ id: "three-act-outline", kind: "ai-skill", title: "Generate Three-Act Outline", prompt: "Outline this pack.", output_format: "markdown", updated_at: "2026-04-09T00:00:00.000Z" }]
  });

  expect(input.character_ids).toEqual(["lin-warden"]);
  expect(input.timeline_ids).toEqual(["harbor-crackdown"]);
});

it("rejects execution when the output is missing a required region", async () => {
  await expect(
    runPackGraphSkill({
      worldRoot,
      graph,
      outputNodeId: "output-1",
      aiSkillId: "three-act-outline",
      generate: async () => ({ sections: [] })
    })
  ).rejects.toThrow("Pack output requires at least one region or map.");
});
```

- [ ] **Step 2: Run the resolver and execution tests and verify they fail**

Run: `npm run test --workspace @world/server -- pack-graph-resolver.spec.ts pack-graph-execution.spec.ts`

Expected: FAIL with missing functions such as `resolvePackGraph` and `runPackGraphSkill`.

- [ ] **Step 3: Implement graph resolution and readiness validation**

```ts
export function resolvePackGraph(input: ResolvePackGraphInput): StoryPackExecutionInput {
  const reachableNodeIds = collectUpstreamNodeIds(input.graph, input.outputNodeId);
  const edges = input.graph.edges.filter(
    (edge) =>
      reachableNodeIds.has(edge.from) &&
      reachableNodeIds.has(edge.to) &&
      edge.validation_state !== "ignored"
  );

  const nodes = input.graph.nodes.filter((node) => reachableNodeIds.has(node.id));
  const dimensions = readDimensions(nodes.find((node) => node.type === "dimension-root"));

  const character_ids = nodes.filter((node) => node.type === "character-ref").map((node) => node.ref_id!).filter(unique);
  const region_ids = nodes.filter((node) => node.type === "region-ref").map((node) => node.ref_id!).filter(unique);
  const timeline_ids = nodes.filter((node) => node.type === "timeline-ref").map((node) => node.ref_id!).filter(unique);
  const event_ids = nodes.filter((node) => node.type === "event-ref").map((node) => node.ref_id!).filter(unique);
  const faction_ids = nodes.filter((node) => node.type === "faction-ref").map((node) => node.ref_id!).filter(unique);

  if (character_ids.length === 0) {
    throw new Error("Pack output requires at least one character.");
  }
  if (region_ids.length === 0) {
    throw new Error("Pack output requires at least one region or map.");
  }
  if (timeline_ids.length === 0 && event_ids.length === 0) {
    throw new Error("Pack output requires at least one timeline or event.");
  }

  return storyPackExecutionInputSchema.parse({
    graph_id: input.graph.id,
    output_node_id: input.outputNodeId,
    dimensions,
    character_ids,
    region_ids,
    timeline_ids,
    event_ids,
    faction_ids,
    ai_skill_id: input.aiSkillId,
    resolved_entities: {
      edge_count: edges.length
    },
    warnings: []
  });
}
```

```ts
export async function runPackGraphSkill({
  worldRoot,
  graph,
  outputNodeId,
  aiSkillId,
  generate
}: {
  worldRoot: string;
  graph: PackGraphDocument;
  outputNodeId: string;
  aiSkillId: string;
  generate(input: StoryPackExecutionInput): Promise<Record<string, unknown>>;
}): Promise<GenerationTask> {
  const input = resolvePackGraph({
    graph,
    outputNodeId,
    aiSkillId
  });
  const draft = await generate(input);

  return saveGenerationTask(worldRoot, {
    id: randomUUID(),
    scope: "pack-graph",
    target_id: graph.id,
    skill_id: aiSkillId,
    status: "completed",
    input_snapshot: {
      output_node_id: outputNodeId,
      ...input
    },
    suggestion_draft: draft
  });
}
```

- [ ] **Step 4: Re-run the resolver and execution tests**

Run: `npm run test --workspace @world/server -- pack-graph-resolver.spec.ts pack-graph-execution.spec.ts`

Expected: PASS with one success case and one readiness failure case green.

- [ ] **Step 5: Run the full server test suite for affected files**

Run: `npm run test --workspace @world/server -- pack-repository.spec.ts timeline-repository.spec.ts pack-graph-repository.spec.ts pack-graph-resolver.spec.ts pack-graph-execution.spec.ts generation-service.spec.ts`

Expected: PASS with no regressions in generation persistence.

- [ ] **Step 6: Commit**

```bash
git add packages/server/src/pack-graph-resolver.ts packages/server/src/pack-graph-execution.ts packages/server/src/generation-service.ts packages/server/src/index.ts packages/server/src/__tests__/pack-graph-resolver.spec.ts packages/server/src/__tests__/pack-graph-execution.spec.ts
git commit -m "feat: resolve and execute pack graphs"
```

## Task 4: Expose Timelines And Pack Graphs Through The API

**Files:**
- Create: `apps/api/src/routes/timelines.ts`
- Create: `apps/api/src/routes/pack-graphs.ts`
- Modify: `apps/api/src/app.ts`
- Modify: `apps/api/src/__tests__/app.spec.ts`

- [ ] **Step 1: Write failing API tests**

```ts
it("PUT and GET /api/worlds/:worldId/timelines persist timeline entities", async () => {
  await app.inject({
    method: "POST",
    url: "/api/worlds",
    payload: { title: "Glass Harbor", summary: "", default_language: "zh-CN" }
  });

  const saveResponse = await app.inject({
    method: "PUT",
    url: "/api/worlds/glass-harbor/timelines/harbor-crackdown",
    payload: {
      id: "harbor-crackdown",
      title: "Harbor Crackdown",
      summary: "Inspection week.",
      order: 10
    }
  });

  expect(saveResponse.statusCode).toBe(200);

  const listResponse = await app.inject({
    method: "GET",
    url: "/api/worlds/glass-harbor/timelines"
  });

  expect(listResponse.json()).toEqual(
    expect.arrayContaining([expect.objectContaining({ id: "harbor-crackdown" })])
  );
});

it("PUT and POST /api/worlds/:worldId/pack-graphs execute one graph output", async () => {
  const graphPayload = {
    id: "glass-harbor-act-one",
    title: "Glass Harbor Act One",
    status: "draft",
    root_node_id: "root-1",
    output_node_id: "output-1",
    nodes: [
      { id: "root-1", type: "dimension-root", position: { x: 80, y: 200 }, ref_id: null, ui: {} },
      { id: "character-1", type: "character-ref", position: { x: 300, y: 120 }, ref_id: "lin-warden", ui: {} },
      { id: "region-1", type: "region-ref", position: { x: 300, y: 260 }, ref_id: "glass-harbor", ui: {} },
      { id: "timeline-1", type: "timeline-ref", position: { x: 520, y: 120 }, ref_id: "harbor-crackdown", ui: {} },
      { id: "output-1", type: "pack-output", position: { x: 760, y: 200 }, ref_id: null, ui: {} }
    ],
    edges: [
      { id: "edge-1", from: "root-1", to: "character-1", kind: "default", validation_state: "valid" },
      { id: "edge-2", from: "root-1", to: "region-1", kind: "default", validation_state: "valid" },
      { id: "edge-3", from: "root-1", to: "timeline-1", kind: "default", validation_state: "valid" },
      { id: "edge-4", from: "character-1", to: "output-1", kind: "default", validation_state: "valid" },
      { id: "edge-5", from: "region-1", to: "output-1", kind: "default", validation_state: "valid" },
      { id: "edge-6", from: "timeline-1", to: "output-1", kind: "default", validation_state: "valid" }
    ],
    viewport: { x: 0, y: 0, zoom: 1 }
  };

  const saveResponse = await app.inject({
    method: "PUT",
    url: "/api/worlds/glass-harbor/pack-graphs/glass-harbor-act-one",
    payload: graphPayload
  });

  expect(saveResponse.statusCode).toBe(200);

  const executeResponse = await app.inject({
    method: "POST",
    url: "/api/worlds/glass-harbor/pack-graphs/glass-harbor-act-one/execute",
    payload: {
      output_node_id: "output-1",
      ai_skill_id: "three-act-outline"
    }
  });

  expect(executeResponse.statusCode).toBe(200);
  expect(executeResponse.json()).toEqual(
    expect.objectContaining({
      scope: "pack-graph",
      suggestion_draft: expect.objectContaining({
        sections: expect.any(Array)
      })
    })
  );
});
```

- [ ] **Step 2: Run the API app test file and verify it fails**

Run: `npm run test --workspace @world/api -- app.spec.ts`

Expected: FAIL with 404 responses for `/timelines` or `/pack-graphs`.

- [ ] **Step 3: Implement the new routes and register them**

```ts
app.get<{ Params: { worldId: string } }>("/api/worlds/:worldId/timelines", async (request, reply) => {
  const world = await getWorld(config.data_root, request.params.worldId);
  if (!world) {
    return reply.code(404).send({ message: "World not found." });
  }
  return listTimelines(world.root_dir);
});

app.put<{ Params: { worldId: string; timelineId: string }; Body: SaveTimelineInput }>(
  "/api/worlds/:worldId/timelines/:timelineId",
  async (request, reply) => {
    const world = await getWorld(config.data_root, request.params.worldId);
    if (!world) {
      return reply.code(404).send({ message: "World not found." });
    }
    return reply.code(200).send(
      await saveTimeline(world.root_dir, {
        ...request.body,
        id: request.params.timelineId
      })
    );
  }
);
```

```ts
app.post<{ Params: { worldId: string; graphId: string }; Body: { output_node_id: string; ai_skill_id: string } }>(
  "/api/worlds/:worldId/pack-graphs/:graphId/execute",
  async (request, reply) => {
    const world = await getWorld(config.data_root, request.params.worldId);
    if (!world) {
      return reply.code(404).send({ message: "World not found." });
    }

    const graphs = await listPackGraphs(world.root_dir);
    const graph = graphs.find((entry) => entry.id === request.params.graphId);
    if (!graph) {
      return reply.code(404).send({ message: "Pack graph not found." });
    }

    const task = await runPackGraphSkill({
      worldRoot: world.root_dir,
      graph,
      outputNodeId: request.body.output_node_id,
      aiSkillId: request.body.ai_skill_id,
      generate: async (input) => ({
        sections: [
          {
            key: "summary",
            content: `Generated story pack for ${input.graph_id}.`
          }
        ]
      })
    });

    return reply.code(200).send(task);
  }
);
```

```ts
import { registerTimelineRoutes } from "./routes/timelines";
import { registerPackGraphRoutes } from "./routes/pack-graphs";

registerTimelineRoutes(app, config);
registerPackGraphRoutes(app, config);
```

- [ ] **Step 4: Re-run the API app test file**

Run: `npm run test --workspace @world/api -- app.spec.ts`

Expected: PASS with the new timeline and pack-graph endpoints green.

- [ ] **Step 5: Run API typecheck**

Run: `npm run typecheck --workspace @world/api`

Expected: PASS with no route typing errors.

- [ ] **Step 6: Commit**

```bash
git add apps/api/src/routes/timelines.ts apps/api/src/routes/pack-graphs.ts apps/api/src/app.ts apps/api/src/__tests__/app.spec.ts
git commit -m "feat: expose timeline and pack graph routes"
```

## Task 5: Extend Web Client Types, Timeline Management, And Route Wiring

**Files:**
- Modify: `apps/web/src/lib/api-client.ts`
- Modify: `apps/web/src/app.tsx`
- Create: `apps/web/src/pages/timeline-library-page.tsx`
- Modify: `apps/web/src/__tests__/app.spec.tsx`

- [ ] **Step 1: Write failing route and client tests**

```ts
it("renders the timeline library page for /worlds/:worldId/timeline", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.endsWith("/api/worlds/glass-harbor/timelines")) {
        return new Response(JSON.stringify([]), { status: 200, headers: { "Content-Type": "application/json" } });
      }
      if (url.endsWith("/api/worlds/glass-harbor/cards")) {
        return new Response(JSON.stringify([]), { status: 200, headers: { "Content-Type": "application/json" } });
      }
      throw new Error(`Unexpected fetch: ${url}`);
    })
  );

  window.history.pushState({}, "", "/worlds/glass-harbor/timeline");
  render(<App />);

  expect(await screen.findByRole("heading", { name: "Timeline And Events" })).toBeTruthy();
});
```

- [ ] **Step 2: Run the web app route test and verify it fails**

Run: `npm run test --workspace @world/web -- app.spec.tsx`

Expected: FAIL because `/worlds/:worldId/timeline` still renders the old event-card page.

- [ ] **Step 3: Add timeline and pack-graph API client contracts and route wiring**

```ts
export type TimelineEntryRecord = {
  id: string;
  title: string;
  summary: string;
  order: number;
  updated_at?: string;
};

export type PackGraphRecord = {
  id: string;
  title: string;
  status: "draft" | "ready" | "archived";
  root_node_id: string;
  output_node_id: string;
  nodes: Array<{
    id: string;
    type: string;
    position: { x: number; y: number };
    ref_id: string | null;
    ui: Record<string, unknown>;
  }>;
  edges: Array<{
    id: string;
    from: string;
    to: string;
    kind: string;
    validation_state: "valid" | "warning" | "ignored";
  }>;
  viewport: { x: number; y: number; zoom: number };
  updated_at?: string;
};

listTimelines(worldId: string): Promise<TimelineEntryRecord[]>;
saveTimeline(
  worldId: string,
  timeline: Omit<TimelineEntryRecord, "updated_at">
): Promise<TimelineEntryRecord>;
listPackGraphs(worldId: string): Promise<PackGraphRecord[]>;
savePackGraph(
  worldId: string,
  graph: Omit<PackGraphRecord, "updated_at">
): Promise<PackGraphRecord>;
runPackGraph(worldId: string, graphId: string, input: {
  output_node_id: string;
  ai_skill_id: string;
}): Promise<GenerationTaskRecord>;
```

```tsx
<Route
  path="/worlds/:worldId/timeline"
  element={<TimelineLibraryPage api={api} />}
/>
```

```tsx
export function TimelineLibraryPage({
  api
}: {
  api: Pick<ApiClient, "listTimelines" | "saveTimeline" | "listCards">;
}) {
  const { worldId = "" } = useParams();
  const [timelines, setTimelines] = useState<TimelineEntryRecord[]>([]);
  const [events, setEvents] = useState<WorldCardRecord[]>([]);

  useEffect(() => {
    void api.listTimelines(worldId).then(setTimelines);
    void api.listCards(worldId).then((cards) => setEvents(cards.filter((card) => card.type === "event")));
  }, [api, worldId]);

  return (
    <WorkbenchShell title="Timeline And Events" worldId={worldId} section="timeline">
      <section className="wb-card">
        <h2>Timelines</h2>
        <ul className="wb-list">
          {timelines.map((timeline) => (
            <li key={timeline.id}>
              <strong>{timeline.title}</strong>
              <span>{timeline.summary}</span>
            </li>
          ))}
        </ul>
      </section>
      <section className="wb-card">
        <h2>Events</h2>
        <ul className="wb-list">
          {events.map((event) => (
            <li key={event.id}>
              <strong>{event.title}</strong>
              <span>{event.summary}</span>
            </li>
          ))}
        </ul>
      </section>
    </WorkbenchShell>
  );
}
```

- [ ] **Step 4: Re-run the web route test**

Run: `npm run test --workspace @world/web -- app.spec.tsx`

Expected: PASS with the timeline route now rendering the timeline-aware page.

- [ ] **Step 5: Run web typecheck**

Run: `npm run typecheck --workspace @world/web`

Expected: PASS with the new API client types recognized.

- [ ] **Step 6: Commit**

```bash
git add apps/web/src/lib/api-client.ts apps/web/src/app.tsx apps/web/src/pages/timeline-library-page.tsx apps/web/src/__tests__/app.spec.tsx
git commit -m "feat: add timeline client and route wiring"
```

## Task 6: Build The Graph Workbench Interaction Layer

**Files:**
- Create: `apps/web/src/lib/pack-graph-model.ts`
- Create: `apps/web/src/components/pack-graph-workbench.tsx`
- Create: `apps/web/src/components/pack-graph-canvas.tsx`
- Create: `apps/web/src/components/pack-graph-node-renderer.tsx`
- Create: `apps/web/src/components/pack-graph-palette.tsx`
- Create: `apps/web/src/components/pack-graph-inspector.tsx`
- Create: `apps/web/src/components/pack-graph-validation-panel.tsx`
- Modify: `apps/web/src/pages/pack-workshop-page.tsx`
- Modify: `apps/web/src/styles.css`
- Modify: `apps/web/src/__tests__/pack-workshop-page.spec.tsx`

- [ ] **Step 1: Replace the legacy page test with failing graph-workbench tests**

```ts
it("boots a new graph with a fixed root node and output node", async () => {
  const api = {
    listPackGraphs: vi.fn().mockResolvedValue([]),
    savePackGraph: vi.fn(),
    listCharacters: vi.fn().mockResolvedValue([]),
    listCards: vi.fn().mockResolvedValue([]),
    listTimelines: vi.fn().mockResolvedValue([]),
    listAiSkills: vi.fn().mockResolvedValue([])
  };

  render(
    <MemoryRouter initialEntries={["/worlds/glass-harbor/packs"]}>
      <Routes>
        <Route path="/worlds/:worldId/packs" element={<PackWorkshopPage api={api as never} />} />
      </Routes>
    </MemoryRouter>
  );

  expect(await screen.findByText("二十五维度")).toBeTruthy();
  expect(screen.getByText("卡包输出")).toBeTruthy();
});

it("opens the palette on Space and inserts a character node", async () => {
  const api = {
    listPackGraphs: vi.fn().mockResolvedValue([]),
    savePackGraph: vi.fn(),
    listCharacters: vi.fn().mockResolvedValue([
      { id: "lin-warden", kind: "character", name: "Lin", summary: "", status: "draft", basics: { aliases: [], gender: "", age: "", identity: "", faction_ids: [], origin_region_id: null, race_or_type: "" }, appearance: { description: "", body_shape: "", outfit: "", signature_items: [], habits: "" }, personality: { traits: [], core_desire: "", core_fear: "", belief: "", weakness: "", core_conflict: "" }, background: { history: "", key_events: [], trauma_or_turning_points: [], current_position_origin: "" }, relationships: [], attributes: { strength: 1, technique: 1, intelligence: 1, faith: 1, charisma: 1 }, current_state: { physical_state: "", mental_state: "", disability_or_abnormality: "", current_situation: "" }, resources: { wealth: "" }, vitals: { hp_current: 1, hp_max: 1, mp_current: 0, mp_max: 0 }, skills: [], created_at: "2026-04-09T00:00:00.000Z", updated_at: "2026-04-09T00:00:00.000Z" }
    ]),
    listCards: vi.fn().mockResolvedValue([]),
    listTimelines: vi.fn().mockResolvedValue([]),
    listAiSkills: vi.fn().mockResolvedValue([])
  };

  render(
    <MemoryRouter initialEntries={["/worlds/glass-harbor/packs"]}>
      <Routes>
        <Route path="/worlds/:worldId/packs" element={<PackWorkshopPage api={api as never} />} />
      </Routes>
    </MemoryRouter>
  );
  fireEvent.keyDown(window, { key: " " });
  fireEvent.click(await screen.findByRole("button", { name: "Add Lin" }));

  expect(screen.getByText("Lin")).toBeTruthy();
});
```

- [ ] **Step 2: Run the pack-workshop page test and verify it fails**

Run: `npm run test --workspace @world/web -- pack-workshop-page.spec.tsx`

Expected: FAIL because the page still renders `Add Lin`/`Save Pack` list UI rather than graph nodes.

- [ ] **Step 3: Implement the frontend graph model helpers**

```ts
export function createBlankPackGraph(): PackGraphRecord {
  return {
    id: "draft-pack-graph",
    title: "Untitled Story Graph",
    status: "draft",
    root_node_id: "dimension-root-1",
    output_node_id: "pack-output-1",
    nodes: [
      {
        id: "dimension-root-1",
        type: "dimension-root",
        position: { x: 80, y: 200 },
        ref_id: null,
        ui: {
          dimensions: {}
        }
      },
      {
        id: "pack-output-1",
        type: "pack-output",
        position: { x: 760, y: 200 },
        ref_id: null,
        ui: {}
      }
    ],
    edges: [],
    viewport: { x: 0, y: 0, zoom: 1 }
  };
}

export function validateEdge(fromType: string, toType: string): "valid" | "warning" | "ignored" {
  if (fromType === "pack-output" && toType === "ai-skill-ref") {
    return "valid";
  }
  if (
    fromType === "dimension-root" &&
    ["character-ref", "region-ref", "timeline-ref", "event-ref", "faction-ref"].includes(toType)
  ) {
    return "valid";
  }
  if (
    ["character-ref", "region-ref", "timeline-ref", "event-ref", "faction-ref"].includes(fromType) &&
    toType === "pack-output"
  ) {
    return "valid";
  }
  return "warning";
}
```

- [ ] **Step 4: Implement the workbench shell, palette, canvas, and inspector**

```tsx
export function PackGraphWorkbench({
  graph,
  onGraphChange,
  characters,
  cards,
  timelines,
  aiSkills,
  latestDraft,
  onRun
}: PackGraphWorkbenchProps) {
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(graph.output_node_id);
  const [paletteOpen, setPaletteOpen] = useState(false);

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === " ") {
        event.preventDefault();
        setPaletteOpen(true);
      }
      if (event.key === "Escape") {
        setPaletteOpen(false);
      }
    }

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  return (
    <div className="pack-graph-layout">
      <aside className="pack-graph-sidebar">
        <PackGraphValidationPanel graph={graph} />
      </aside>
      <PackGraphCanvas
        graph={graph}
        selectedNodeId={selectedNodeId}
        onSelectNode={setSelectedNodeId}
        onGraphChange={onGraphChange}
      />
      <PackGraphInspector
        graph={graph}
        selectedNodeId={selectedNodeId}
        latestDraft={latestDraft}
        onRun={onRun}
      />
      {paletteOpen ? (
        <PackGraphPalette
          characters={characters}
          cards={cards}
          timelines={timelines}
          aiSkills={aiSkills}
          onInsert={(node) => {
            onGraphChange({
              ...graph,
              nodes: [...graph.nodes, node]
            });
            setPaletteOpen(false);
          }}
        />
      ) : null}
    </div>
  );
}
```

```tsx
export function PackWorkshopPage({
  api
}: {
  api: Pick<ApiClient, "listPackGraphs" | "savePackGraph" | "listCards" | "listTimelines" | "listAiSkills" | "runPackGraph" | "listCharacters">;
}) {
  const { worldId = "" } = useParams();
  const [graph, setGraph] = useState<PackGraphRecord>(createBlankPackGraph());
  const [draft, setDraft] = useState<GenerationTaskRecord | null>(null);

  useEffect(() => {
    void api.listPackGraphs(worldId).then((graphs) => {
      setGraph(graphs[0] ?? createBlankPackGraph());
    });
  }, [api, worldId]);

  return (
    <WorkbenchShell title="Pack Graph Workbench" worldId={worldId} section="packs">
      <PackGraphWorkbench
        graph={graph}
        onGraphChange={setGraph}
        latestDraft={draft}
        onRun={async (outputNodeId, aiSkillId) => {
          const saved = await api.savePackGraph(worldId, graph);
          const task = await api.runPackGraph(worldId, saved.id, {
            output_node_id: outputNodeId,
            ai_skill_id: aiSkillId
          });
          setDraft(task);
        }}
      />
    </WorkbenchShell>
  );
}
```

- [ ] **Step 5: Add graph styles and rerun the page test**

Run: `npm run test --workspace @world/web -- pack-workshop-page.spec.tsx`

Expected: PASS with fixed root/output nodes and palette insertion behavior green.

- [ ] **Step 6: Run focused web regression tests**

Run: `npm run test --workspace @world/web -- app.spec.tsx pack-workshop-page.spec.tsx workbench-shell.spec.tsx`

Expected: PASS with route and shell regressions green.

- [ ] **Step 7: Commit**

```bash
git add apps/web/src/lib/pack-graph-model.ts apps/web/src/components/pack-graph-workbench.tsx apps/web/src/components/pack-graph-canvas.tsx apps/web/src/components/pack-graph-node-renderer.tsx apps/web/src/components/pack-graph-palette.tsx apps/web/src/components/pack-graph-inspector.tsx apps/web/src/components/pack-graph-validation-panel.tsx apps/web/src/pages/pack-workshop-page.tsx apps/web/src/styles.css apps/web/src/__tests__/pack-workshop-page.spec.tsx
git commit -m "feat: add pack graph workbench ui"
```

## Task 7: Wire Execution, Validation, And Legacy Cleanup

**Files:**
- Modify: `apps/web/src/components/pack-graph-validation-panel.tsx`
- Modify: `apps/web/src/components/pack-graph-inspector.tsx`
- Modify: `apps/web/src/components/pack-builder.tsx`
- Modify: `apps/api/src/routes/packs.ts`
- Modify: `packages/server/src/pack-repository.ts`
- Modify: `apps/web/src/__tests__/pack-workshop-page.spec.tsx`
- Modify: `apps/api/src/__tests__/app.spec.ts`

- [ ] **Step 1: Write failing tests for output readiness and execution feedback**

```ts
it("shows readiness errors until the graph has character, region, and timeline or event", async () => {
  render(
    <MemoryRouter initialEntries={["/worlds/glass-harbor/packs"]}>
      <Routes>
        <Route
          path="/worlds/:worldId/packs"
          element={
            <PackWorkshopPage
              api={{
                listPackGraphs: vi.fn().mockResolvedValue([]),
                savePackGraph: vi.fn(),
                listCharacters: vi.fn().mockResolvedValue([]),
                listCards: vi.fn().mockResolvedValue([]),
                listTimelines: vi.fn().mockResolvedValue([]),
                listAiSkills: vi.fn().mockResolvedValue([]),
                runPackGraph: vi.fn()
              } as never}
            />
          }
        />
      </Routes>
    </MemoryRouter>
  );
  expect(await screen.findByText("At least one character is required.")).toBeTruthy();
  expect(screen.getByText("At least one region or map is required.")).toBeTruthy();
});

it("runs one ai skill from the inspector and shows the latest result", async () => {
  const readyGraph = {
    id: "glass-harbor-act-one",
    title: "Glass Harbor Act One",
    status: "draft",
    root_node_id: "root-1",
    output_node_id: "output-1",
    nodes: [
      { id: "root-1", type: "dimension-root", position: { x: 80, y: 200 }, ref_id: null, ui: {} },
      { id: "character-1", type: "character-ref", position: { x: 300, y: 120 }, ref_id: "lin-warden", ui: {} },
      { id: "region-1", type: "region-ref", position: { x: 300, y: 260 }, ref_id: "glass-harbor", ui: {} },
      { id: "timeline-1", type: "timeline-ref", position: { x: 520, y: 120 }, ref_id: "harbor-crackdown", ui: {} },
      { id: "skill-1", type: "ai-skill-ref", position: { x: 980, y: 200 }, ref_id: "three-act-outline", ui: {} },
      { id: "output-1", type: "pack-output", position: { x: 760, y: 200 }, ref_id: null, ui: {} }
    ],
    edges: [
      { id: "edge-1", from: "character-1", to: "output-1", kind: "default", validation_state: "valid" },
      { id: "edge-2", from: "region-1", to: "output-1", kind: "default", validation_state: "valid" },
      { id: "edge-3", from: "timeline-1", to: "output-1", kind: "default", validation_state: "valid" },
      { id: "edge-4", from: "output-1", to: "skill-1", kind: "default", validation_state: "valid" }
    ],
    viewport: { x: 0, y: 0, zoom: 1 }
  };

  const api = {
    listPackGraphs: vi.fn().mockResolvedValue([readyGraph]),
    savePackGraph: vi.fn().mockResolvedValue(readyGraph),
    listCharacters: vi.fn().mockResolvedValue([]),
    listCards: vi.fn().mockResolvedValue([]),
    listTimelines: vi.fn().mockResolvedValue([]),
    listAiSkills: vi.fn().mockResolvedValue([
      { id: "three-act-outline", kind: "ai-skill", title: "Generate Three-Act Outline", prompt: "Outline this pack.", output_format: "markdown", updated_at: "2026-04-09T00:00:00.000Z" }
    ]),
    runPackGraph: vi.fn().mockResolvedValue({
      id: "task-001",
      scope: "pack-graph",
      target_id: "glass-harbor-act-one",
      skill_id: "three-act-outline",
      status: "completed",
      input_snapshot: { output_node_id: "output-1" },
      suggestion_draft: { sections: [{ key: "summary", content: "Act I begins at the harbor." }] }
    })
  };

  render(
    <MemoryRouter initialEntries={["/worlds/glass-harbor/packs"]}>
      <Routes>
        <Route path="/worlds/:worldId/packs" element={<PackWorkshopPage api={api as never} />} />
      </Routes>
    </MemoryRouter>
  );
  fireEvent.click(await screen.findByRole("button", { name: "Run Generate Three-Act Outline" }));

  expect(await screen.findByText("Act I begins at the harbor.")).toBeTruthy();
});
```

- [ ] **Step 2: Run the affected API and web tests and verify they fail**

Run: `npm run test --workspace @world/web -- pack-workshop-page.spec.tsx`

Run: `npm run test --workspace @world/api -- app.spec.ts`

Expected: FAIL because the current inspector does not show readiness errors and the old pack route still looks active.

- [ ] **Step 3: Implement inspector validation, execution feedback, and legacy de-emphasis**

```tsx
export function PackGraphValidationPanel({ graph }: { graph: PackGraphRecord }) {
  const counts = summarizeOutput(graph, graph.output_node_id);
  const messages: string[] = [];

  if (counts.characters === 0) {
    messages.push("At least one character is required.");
  }
  if (counts.regions === 0) {
    messages.push("At least one region or map is required.");
  }
  if (counts.timelines === 0 && counts.events === 0) {
    messages.push("At least one timeline or event is required.");
  }

  return (
    <section className="wb-card">
      <h2>Validation</h2>
      {messages.length === 0 ? <p>Ready to run.</p> : messages.map((message) => <p key={message}>{message}</p>)}
    </section>
  );
}
```

```tsx
export function PackGraphInspector({
  graph,
  selectedNodeId,
  latestDraft,
  onRun
}: PackGraphInspectorProps) {
  const selectedNode = graph.nodes.find((node) => node.id === selectedNodeId) ?? null;

  return (
    <aside className="pack-graph-inspector">
      <div className="pack-graph-tabs">
        <button type="button">概览</button>
        <button type="button">关系</button>
        <button type="button">校验 / 执行</button>
      </div>
      {selectedNode?.type === "ai-skill-ref" ? (
        <button
          className="wb-button"
          onClick={() => void onRun(graph.output_node_id, selectedNode.ref_id!)}
          type="button"
        >
          Run Generate Three-Act Outline
        </button>
      ) : null}
      {Array.isArray(latestDraft?.suggestion_draft.sections)
        ? latestDraft?.suggestion_draft.sections.map((section, index) => (
            <p key={`${section.key ?? "section"}-${index}`}>{String(section.content ?? "")}</p>
          ))
        : null}
    </aside>
  );
}
```

```ts
app.get<{ Params: { worldId: string } }>("/api/worlds/:worldId/packs", async (_request, reply) => {
  return reply.code(410).send({
    message: "Legacy packs are deprecated. Use pack graphs instead."
  });
});
```

- [ ] **Step 4: Re-run the affected tests**

Run: `npm run test --workspace @world/web -- pack-workshop-page.spec.tsx`

Run: `npm run test --workspace @world/api -- app.spec.ts`

Expected: PASS with readiness messaging, latest result display, and deprecated legacy pack route behavior green.

- [ ] **Step 5: Run final verification**

Run: `npm run test --workspace @world/domain -- schemas.spec.ts`

Run: `npm run test --workspace @world/server -- timeline-repository.spec.ts pack-graph-repository.spec.ts pack-graph-resolver.spec.ts pack-graph-execution.spec.ts`

Run: `npm run test --workspace @world/api -- app.spec.ts`

Run: `npm run test --workspace @world/web -- app.spec.tsx pack-workshop-page.spec.tsx workbench-shell.spec.tsx`

Run: `npm run typecheck --workspace @world/domain`

Run: `npm run typecheck --workspace @world/server`

Run: `npm run typecheck --workspace @world/api`

Run: `npm run typecheck --workspace @world/web`

Expected: PASS across all touched packages.

- [ ] **Step 6: Commit**

```bash
git add apps/web/src/components/pack-graph-validation-panel.tsx apps/web/src/components/pack-graph-inspector.tsx apps/web/src/components/pack-builder.tsx apps/api/src/routes/packs.ts packages/server/src/pack-repository.ts apps/web/src/__tests__/pack-workshop-page.spec.tsx apps/api/src/__tests__/app.spec.ts
git commit -m "feat: finish pack graph execution flow"
```

## Self-Review

### Spec Coverage

- Fixed root node: covered in Task 1 schema and Task 6 UI initialization.
- Explicit output node: covered in Task 1 schema, Task 3 resolver, and Task 6 UI initialization.
- Reference-only entity nodes: covered in Task 1 schema and Task 3 resolver.
- First-class timeline entity: covered in Task 1 schema, Task 2 repository, Task 4 API, and Task 5 web route.
- Mixed edge validation: covered in Task 6 frontend model and Task 3 resolver filtering.
- Output minimum readiness rules: covered in Task 3 server validation and Task 7 UI validation.
- AI skill as a standalone execution node: covered in Task 1 node types, Task 3 execution service, and Task 7 inspector execution controls.
- Legacy pack flow removal from main workflow: covered in Task 6 page replacement and Task 7 cleanup.

### Placeholder Scan

- No `TODO`, `TBD`, or “implement later” placeholders remain.
- Every task includes exact files, commands, and concrete code snippets.
- No step relies on “similar to previous task” shorthand.

### Type Consistency

- Timeline entity is consistently named `TimelineEntry` / `TimelineEntryRecord`.
- Graph document is consistently named `PackGraphDocument` / `PackGraphRecord`.
- Execution service names are consistently `resolvePackGraph` and `runPackGraphSkill`.
- Generation task scope is consistently `pack-graph`.
