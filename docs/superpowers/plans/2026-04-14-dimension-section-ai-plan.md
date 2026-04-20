# Dimension Section AI Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the current generic dimension section AI flow with a dedicated section-generation path that uses section title/body, sibling sections, summary, and evidence context to draft or revise one target section.

**Architecture:** Add a dedicated `generateDimensionSection` contract to `@world/llm`, a server-side `section-generation-service` that assembles normalized context from a saved dimension record, and switch the existing `/ai/section/:sectionId` API route to call that service instead of `coWriteDimension(mode="custom-section")`. Keep the frontend route and AI suggestion UI unchanged.

**Tech Stack:** TypeScript, Fastify, Vitest, workspace packages `@world/api`, `@world/server`, `@world/llm`, `@world/domain`

---

## File Map

### Create
- `packages/server/src/section-generation-service.ts` — builds section generation context from world + dimension + evidence + sibling sections and calls the provider registry
- `packages/server/src/__tests__/section-generation-service.spec.ts` — unit tests for context assembly and target-section handling

### Modify
- `packages/llm/src/contracts.ts` — add section-generation input type and provider method
- `packages/llm/src/provider-registry.ts` — route dedicated section-generation requests
- `packages/llm/src/providers/openai-compatible-adapter.ts` — implement dedicated section-generation prompt and strict JSON output parsing
- `packages/llm/src/providers/fake-adapter.ts` — implement deterministic section-generation response for tests
- `packages/llm/src/__tests__/provider-registry.spec.ts` — add dedicated section-generation routing test
- `packages/llm/src/__tests__/openai-compatible-adapter.spec.ts` — add request/response test for section generation
- `packages/llm/src/__tests__/dimension-cowriting.spec.ts` — stop relying on section generation through `coWriteDimension`
- `packages/server/src/index.ts` — export new section-generation service
- `apps/api/src/routes/worlds.ts` — switch `/ai/section/:sectionId` to the new service and add section-not-found handling
- `apps/api/src/__tests__/app.spec.ts` — add route-level tests for section AI generation

### Keep unchanged
- `apps/web/src/pages/dimension-page.tsx` — still calls `suggestDimensionSection`
- `apps/web/src/components/dimension-ai-panel.tsx` — still displays `section_suggestions`
- `apps/web/src/lib/dimension-workbench.ts` — still merges/adopts `section_suggestions`

---

### Task 1: Add dedicated section-generation types to `@world/llm`

**Files:**
- Modify: `packages/llm/src/contracts.ts`
- Modify: `packages/llm/src/provider-registry.ts`
- Test: `packages/llm/src/__tests__/provider-registry.spec.ts`

- [ ] **Step 1: Write the failing registry test**

```ts
it("routes dimension section generation calls through the selected provider", async () => {
  const generateDimensionSection = vi.fn().mockResolvedValue({
    section_suggestions: [
      {
        section_id: "pinned-origin-myth-0",
        content: "The harbor's official founding myth says the drowned oracle opened the first tide gate.",
        reason: "Uses summary and evidence context."
      }
    ],
    structure_suggestions: [],
    essay_suggestions: [],
    evidence_suggestions: []
  });

  const registry = createProviderRegistry({
    fake: {
      ...fakeAdapter,
      generateDimensionSection
    }
  });

  const input = {
    world: {
      id: "glass-harbor",
      title: "Glass Harbor",
      summary: "Tidebound intrigue"
    },
    dimension: {
      id: "origin-myth",
      title: "起源母题",
      summary: "A drowned oracle founded the port."
    },
    target_section: {
      id: "pinned-origin-myth-0",
      title: "起源传说",
      body: "",
      pinned: true
    },
    sibling_sections: [],
    evidence: [],
    user_prompt: ""
  };

  const result = await registry.generateDimensionSection("fake", input);

  expect(generateDimensionSection).toHaveBeenCalledWith(input);
  expect(result.section_suggestions[0]?.section_id).toBe("pinned-origin-myth-0");
});
```

- [ ] **Step 2: Run test to verify it fails**

Run:
```bash
npm run test --workspace @world/llm -- provider-registry.spec.ts
```

Expected: FAIL with a TypeScript or runtime error because `generateDimensionSection` does not exist on the contracts/registry yet.

- [ ] **Step 3: Add the new contract types and registry method**

Update `packages/llm/src/contracts.ts` to add:

```ts
export type DimensionSectionGenerationInput = {
  world: {
    id: string;
    title: string;
    summary?: string;
  };
  dimension: {
    id: DimensionRecord["dimension_id"];
    title: string;
    summary: string;
  };
  target_section: {
    id: string;
    title: string;
    body: string;
    pinned: boolean;
  };
  sibling_sections: Array<{
    id: string;
    title: string;
    body_excerpt: string;
  }>;
  evidence: Array<{
    entity_id: string;
    entity_kind: string;
    group_id: "direct" | "indirect" | "exception";
    title?: string;
    summary?: string;
    reason: string;
  }>;
  user_prompt: string;
};
```

Extend `ProviderAdapter`:

```ts
generateDimensionSection(
  input: DimensionSectionGenerationInput
): Promise<DimensionSuggestionResult>;
```

Extend `ProviderRegistry` in `packages/llm/src/provider-registry.ts`:

```ts
generateDimensionSection(
  provider: string,
  input: DimensionSectionGenerationInput
): Promise<DimensionSuggestionResult>;
```

And implement the registry forwarding method:

```ts
generateDimensionSection(provider, input) {
  return getProvider(provider).generateDimensionSection(input);
}
```

- [ ] **Step 4: Run test to verify it passes**

Run:
```bash
npm run test --workspace @world/llm -- provider-registry.spec.ts
```

Expected: PASS, with the new registry method forwarding calls correctly.

- [ ] **Step 5: Commit**

```bash
git add packages/llm/src/contracts.ts packages/llm/src/provider-registry.ts packages/llm/src/__tests__/provider-registry.spec.ts
git commit -m "feat: add dedicated dimension section generation contract"
```

---

### Task 2: Implement provider support for dedicated section generation

**Files:**
- Modify: `packages/llm/src/providers/openai-compatible-adapter.ts`
- Modify: `packages/llm/src/providers/fake-adapter.ts`
- Test: `packages/llm/src/__tests__/openai-compatible-adapter.spec.ts`
- Test: `packages/llm/src/__tests__/dimension-cowriting.spec.ts`

- [ ] **Step 1: Write the failing adapter test**

Add to `packages/llm/src/__tests__/openai-compatible-adapter.spec.ts`:

```ts
it("posts a dedicated section-generation request and returns normalized section suggestions", async () => {
  const fetchImpl = vi.fn().mockResolvedValue({
    ok: true,
    json: async () => ({
      choices: [
        {
          message: {
            content: JSON.stringify({
              section_suggestions: [
                {
                  section_id: "pinned-origin-myth-0",
                  content: "The public legend says the drowned oracle called the harbor out of the tide.",
                  reason: "Uses dimension summary, sibling sections, and evidence."
                }
              ]
            })
          }
        }
      ]
    })
  });

  const adapter = createOpenAiCompatibleAdapter({
    baseUrl: "https://gateway.example/v1",
    apiKey: "secret",
    model: "deepseek-chat",
    fetchImpl
  });

  const result = await adapter.generateDimensionSection({
    world: { id: "glass-harbor", title: "Glass Harbor", summary: "Tidebound intrigue" },
    dimension: { id: "origin-myth", title: "起源母题", summary: "A drowned oracle founded the port." },
    target_section: { id: "pinned-origin-myth-0", title: "起源传说", body: "", pinned: true },
    sibling_sections: [{ id: "pinned-origin-myth-1", title: "起源真相", body_excerpt: "The council hides the real bargain." }],
    evidence: [{ entity_id: "rule-tide-oath", entity_kind: "rule", group_id: "direct", title: "潮誓", summary: "Ships recite the oracle's oath.", reason: "Matches harbor ritual." }],
    user_prompt: ""
  });

  expect(fetchImpl).toHaveBeenCalledWith(
    "https://gateway.example/v1/chat/completions",
    expect.objectContaining({ method: "POST" })
  );
  expect(result.section_suggestions).toEqual([
    expect.objectContaining({ section_id: "pinned-origin-myth-0" })
  ]);
});
```

- [ ] **Step 2: Run test to verify it fails**

Run:
```bash
npm run test --workspace @world/llm -- openai-compatible-adapter.spec.ts
```

Expected: FAIL because `generateDimensionSection` does not exist yet.

- [ ] **Step 3: Implement the provider method in both adapters**

Add to `packages/llm/src/providers/openai-compatible-adapter.ts`:

```ts
async generateDimensionSection(input) {
  const parsed = await runJsonPrompt([
    {
      role: "system",
      content:
        "你是世界观维度写作助手。当前任务是只为一个子版面生成可直接采纳的修订稿。" +
        "若正文为空，则根据标题、维度摘要、同级版面、证据与引用起草首稿。" +
        "若正文非空，则允许大幅重写，但必须保留用户原文中的核心信息、立场和事实关系。" +
        "不要生成其他版面的内容。输出必须是严格 JSON，顶层只能有 section_suggestions。" +
        "section_suggestions 必须是长度为 1 的数组，元素包含 section_id、content、reason。"
    },
    {
      role: "user",
      content: JSON.stringify(input)
    }
  ]);

  return {
    ...createEmptyDimensionSuggestionResult(),
    section_suggestions: Array.isArray(parsed.section_suggestions)
      ? parsed.section_suggestions
      : []
  };
}
```

Add to `packages/llm/src/providers/fake-adapter.ts`:

```ts
async generateDimensionSection(input) {
  return {
    ...createEmptyDimensionSuggestionResult(),
    section_suggestions: [
      {
        section_id: input.target_section.id,
        content:
          input.target_section.body.trim().length > 0
            ? `${input.target_section.body}\n\n补充说明：这段内容已根据维度摘要与证据进行了整理。`
            : `${input.target_section.title}：根据当前维度摘要与证据整理出的首稿。`,
        reason: "Fake adapter section generation"
      }
    ]
  };
}
```

Also update the old `dimension-cowriting.spec.ts` expectations so section generation is no longer assumed to go through `coWriteDimension`.

- [ ] **Step 4: Run tests to verify they pass**

Run:
```bash
npm run test --workspace @world/llm -- openai-compatible-adapter.spec.ts dimension-cowriting.spec.ts provider-registry.spec.ts
```

Expected: PASS, with the dedicated section-generation path working independently of `coWriteDimension`.

- [ ] **Step 5: Commit**

```bash
git add packages/llm/src/providers/openai-compatible-adapter.ts packages/llm/src/providers/fake-adapter.ts packages/llm/src/__tests__/openai-compatible-adapter.spec.ts packages/llm/src/__tests__/dimension-cowriting.spec.ts packages/llm/src/__tests__/provider-registry.spec.ts
git commit -m "feat: add dedicated provider support for dimension section generation"
```

---

### Task 3: Add a server-side section-generation service

**Files:**
- Create: `packages/server/src/section-generation-service.ts`
- Modify: `packages/server/src/index.ts`
- Test: `packages/server/src/__tests__/section-generation-service.spec.ts`

- [ ] **Step 1: Write the failing service test**

Create `packages/server/src/__tests__/section-generation-service.spec.ts`:

```ts
import { mkdtemp, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { afterEach, describe, expect, it, vi } from "vitest";
import { generateDimensionSectionSuggestion } from "../section-generation-service";

const tempDirs: string[] = [];
afterEach(async () => {
  await Promise.all(tempDirs.map((dir) => import("node:fs/promises").then(({ rm }) => rm(dir, { recursive: true, force: true }))));
  tempDirs.length = 0;
});

it("builds section context with target section, siblings, and evidence summaries", async () => {
  const root = await mkdtemp(join(tmpdir(), "section-gen-"));
  tempDirs.push(root);

  await writeFile(join(root, "world.json"), JSON.stringify({ id: "glass-harbor", title: "Glass Harbor", summary: "Tidebound intrigue", default_language: "zh-CN", schema_version: 2, created_at: "2026-04-14T00:00:00.000Z", updated_at: "2026-04-14T00:00:00.000Z" }));
  await import("node:fs/promises").then(({ mkdir }) => mkdir(join(root, "dimensions"), { recursive: true }));
  await writeFile(join(root, "dimensions", "origin-myth.json"), JSON.stringify({
    dimension_id: "origin-myth",
    title: "起源母题",
    summary: "A drowned oracle founded the port.",
    structure: { thesis: "", current_conclusion: "", preconditions: [], carriers: [], main_tensions: [], failure_effects: [], affects: [], depends_on: [], open_points: [] },
    essay: { definition: "", operation: "", exceptions: "", typical_scenes: "", misreading: "", narrative_value: "" },
    sections: [
      { id: "pinned-origin-myth-0", title: "起源传说", body: "", order: 0, pinned: true, created_at: "2026-04-14T00:00:00.000Z" },
      { id: "pinned-origin-myth-1", title: "起源真相", body: "The council hides the real bargain.", order: 1, pinned: true, created_at: "2026-04-14T00:00:00.000Z" }
    ],
    evidence: [
      { entity_id: "rule-tide-oath", entity_kind: "rule", group_id: "direct", reason: "Matches harbor ritual." }
    ],
    review: { status: "draft", progress: 0, issue_count: 0 },
    llm_workspace: { structure_suggestions: [], essay_suggestions: [], evidence_suggestions: [], section_suggestions: [] },
    updated_at: "2026-04-14T00:00:00.000Z"
  }));
  await import("node:fs/promises").then(({ mkdir }) => mkdir(join(root, "cards"), { recursive: true }));
  await writeFile(join(root, "cards", "rule-tide-oath.json"), JSON.stringify({ id: "rule-tide-oath", type: "rule", title: "潮誓", summary: "Ships recite the oracle's oath.", fields: {}, tags: [], status: "draft", references: [], source: { kind: "user", created_at: "2026-04-14T00:00:00.000Z" }, created_at: "2026-04-14T00:00:00.000Z", updated_at: "2026-04-14T00:00:00.000Z" }));

  const generateDimensionSection = vi.fn().mockResolvedValue({
    structure_suggestions: [],
    essay_suggestions: [],
    evidence_suggestions: [],
    section_suggestions: [
      { section_id: "pinned-origin-myth-0", content: "The public legend says the drowned oracle opened the first tide gate.", reason: "Uses summary and evidence." }
    ]
  });

  const result = await generateDimensionSectionSuggestion({
    worldRoot: root,
    dimensionId: "origin-myth",
    sectionId: "pinned-origin-myth-0",
    prompt: "",
    generateDimensionSection
  });

  expect(generateDimensionSection).toHaveBeenCalledWith(
    expect.objectContaining({
      target_section: expect.objectContaining({ id: "pinned-origin-myth-0", title: "起源传说" }),
      sibling_sections: [expect.objectContaining({ id: "pinned-origin-myth-1" })],
      evidence: [expect.objectContaining({ entity_id: "rule-tide-oath", title: "潮誓" })]
    })
  );
  expect(result.section_suggestions[0]?.section_id).toBe("pinned-origin-myth-0");
});
```

- [ ] **Step 2: Run test to verify it fails**

Run:
```bash
npm run test --workspace @world/server -- section-generation-service.spec.ts
```

Expected: FAIL because `section-generation-service.ts` does not exist yet.

- [ ] **Step 3: Implement the service**

Create `packages/server/src/section-generation-service.ts` with this shape:

```ts
import { getWorld } from "./world-service";
import { getDimensionRecord } from "./dimension-repository";
import { listCards } from "./card-repository";
import { listCharacters } from "./character-repository";
import type { DimensionSuggestionResult } from "@world/llm";

export async function generateDimensionSectionSuggestion({
  worldRoot,
  dimensionId,
  sectionId,
  prompt,
  generateDimensionSection
}: {
  worldRoot: string;
  dimensionId: string;
  sectionId: string;
  prompt: string;
  generateDimensionSection: (input: Parameters<never>[0]) => Promise<DimensionSuggestionResult>;
}): Promise<DimensionSuggestionResult> {
  const world = await getWorld(dirname(worldRoot), basename(worldRoot));
  const record = await getDimensionRecord(worldRoot, dimensionId);
  if (!record) {
    throw new Error("Dimension not found.");
  }

  const targetSection = (record.sections ?? []).find((section) => section.id === sectionId);
  if (!targetSection) {
    throw new Error("Section not found.");
  }

  const cards = await listCards(worldRoot);
  const characters = await listCharacters(worldRoot);
  const entityMap = new Map([
    ...cards.map((card) => [card.id, { title: card.title, summary: card.summary }]),
    ...characters.map((character) => [character.id, { title: character.name, summary: character.summary }])
  ]);

  return generateDimensionSection({
    world: {
      id: world?.id ?? "",
      title: world?.title ?? "",
      summary: world?.summary
    },
    dimension: {
      id: record.dimension_id,
      title: record.title,
      summary: record.summary
    },
    target_section: {
      id: targetSection.id,
      title: targetSection.title,
      body: targetSection.body,
      pinned: Boolean(targetSection.pinned)
    },
    sibling_sections: (record.sections ?? [])
      .filter((section) => section.id !== sectionId)
      .map((section) => ({
        id: section.id,
        title: section.title,
        body_excerpt: section.body.slice(0, 240)
      })),
    evidence: record.evidence.map((entry) => ({
      ...entry,
      title: entityMap.get(entry.entity_id)?.title,
      summary: entityMap.get(entry.entity_id)?.summary
    })),
    user_prompt: prompt
  });
}
```

Export it from `packages/server/src/index.ts`:

```ts
export * from "./section-generation-service";
```

- [ ] **Step 4: Run test to verify it passes**

Run:
```bash
npm run test --workspace @world/server -- section-generation-service.spec.ts
```

Expected: PASS, with the service assembling section context correctly.

- [ ] **Step 5: Commit**

```bash
git add packages/server/src/section-generation-service.ts packages/server/src/index.ts packages/server/src/__tests__/section-generation-service.spec.ts
git commit -m "feat: add dimension section generation service"
```

---

### Task 4: Switch the API route to the new service

**Files:**
- Modify: `apps/api/src/routes/worlds.ts`
- Test: `apps/api/src/__tests__/app.spec.ts`

- [ ] **Step 1: Write the failing route test**

Add to `apps/api/src/__tests__/app.spec.ts`:

```ts
it("POST /api/worlds/:worldId/dimensions/:dimensionId/ai/section/:sectionId returns section suggestions for the target section", async () => {
  const dataRoot = await mkdtemp(join(tmpdir(), "world-api-v2-"));
  tempDirs.push(dataRoot);
  const app = buildApp({ data_root: dataRoot });

  await app.inject({
    method: "POST",
    url: "/api/worlds",
    payload: {
      title: "Glass Harbor",
      summary: "Tidebound intrigue",
      default_language: "zh-CN"
    }
  });

  await app.inject({
    method: "PUT",
    url: "/api/worlds/glass-harbor/dimensions/origin-myth",
    payload: {
      title: "Origin Myth",
      summary: "A drowned oracle founded the port.",
      structure: { thesis: "", current_conclusion: "", preconditions: [], carriers: [], main_tensions: [], failure_effects: [], affects: [], depends_on: [], open_points: [] },
      essay: { definition: "", operation: "", exceptions: "", typical_scenes: "", misreading: "", narrative_value: "" },
      sections: [
        { id: "pinned-origin-myth-0", title: "起源传说", body: "", order: 0, pinned: true, created_at: "2026-04-14T00:00:00.000Z" },
        { id: "pinned-origin-myth-1", title: "起源真相", body: "The council hides the real bargain.", order: 1, pinned: true, created_at: "2026-04-14T00:00:00.000Z" }
      ],
      evidence: [],
      llm_workspace: { structure_suggestions: [], essay_suggestions: [], evidence_suggestions: [], section_suggestions: [] }
    }
  });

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
    url: "/api/worlds/glass-harbor/dimensions/origin-myth/ai/section/pinned-origin-myth-0",
    payload: { prompt: "补全起源传说", dimension_id: "origin-myth" }
  });

  expect(response.statusCode).toBe(200);
  expect(response.json()).toEqual(
    expect.objectContaining({
      structure_suggestions: [],
      essay_suggestions: [],
      evidence_suggestions: [],
      section_suggestions: [
        expect.objectContaining({ section_id: "pinned-origin-myth-0" })
      ]
    })
  );

  await app.close();
});
```

Also add a 404 test:

```ts
it("POST /api/worlds/:worldId/dimensions/:dimensionId/ai/section/:sectionId returns 404 for unknown section", async () => {
  // same world + dimension setup as above
  const response = await app.inject({
    method: "POST",
    url: "/api/worlds/glass-harbor/dimensions/origin-myth/ai/section/missing-section",
    payload: { prompt: "补全", dimension_id: "origin-myth" }
  });

  expect(response.statusCode).toBe(404);
  expect(response.json()).toEqual({ message: "Section not found." });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run:
```bash
npm run test --workspace @world/api -- app.spec.ts
```

Expected: FAIL because the route still goes through `coWriteDimension(mode="custom-section")` and cannot guarantee the new behavior.

- [ ] **Step 3: Replace the route implementation**

Update `apps/api/src/routes/worlds.ts` imports:

```ts
import {
  // existing imports...
  generateDimensionSectionSuggestion
} from "@world/server";
```

Replace the section AI route body with:

```ts
app.post<{ Params: DimensionEssayParams; Body: DimensionSuggestionBody }>(
  "/api/worlds/:worldId/dimensions/:dimensionId/ai/section/:sectionId",
  async (request, reply) => {
    const world = await requireWorld(config, request.params.worldId, reply);
    if (!world) {
      return;
    }

    const registry = await requireDimensionRegistry(config, reply);
    if (!registry) {
      return;
    }

    try {
      return await generateDimensionSectionSuggestion({
        worldRoot: world.root_dir,
        dimensionId: request.params.dimensionId,
        sectionId: request.params.sectionId,
        prompt: request.body.prompt ?? "",
        generateDimensionSection: (input) =>
          registry.registry.generateDimensionSection(registry.provider, input)
      });
    } catch (error) {
      if (error instanceof Error && error.message === "Dimension not found.") {
        return reply.code(404).send({ message: "Dimension not found." });
      }
      if (error instanceof Error && error.message === "Section not found.") {
        return reply.code(404).send({ message: "Section not found." });
      }
      throw error;
    }
  }
);
```

Adjust `requireDimensionRegistry` to return the actual registry object as well:

```ts
return {
  provider: settings.provider,
  registry,
  coWriteDimension: registry.coWriteDimension.bind(registry)
};
```

- [ ] **Step 4: Run test to verify it passes**

Run:
```bash
npm run test --workspace @world/api -- app.spec.ts
```

Expected: PASS, with the section route returning one `section_suggestions` item and 404 for unknown sections.

- [ ] **Step 5: Commit**

```bash
git add apps/api/src/routes/worlds.ts apps/api/src/__tests__/app.spec.ts
git commit -m "feat: route dimension section ai through dedicated generator"
```

---

### Task 5: Add provider-context verification and regression coverage

**Files:**
- Test: `packages/server/src/__tests__/section-generation-service.spec.ts`
- Test: `packages/llm/src/__tests__/openai-compatible-adapter.spec.ts`
- Test: `apps/api/src/__tests__/app.spec.ts`

- [ ] **Step 1: Extend the server test to verify empty-vs-revision mode context**

Add this assertion case to `packages/server/src/__tests__/section-generation-service.spec.ts`:

```ts
it("passes through an existing body so providers can revise instead of drafting from scratch", async () => {
  // setup like the previous test, but set target section body to a non-empty string
  expect(generateDimensionSection).toHaveBeenCalledWith(
    expect.objectContaining({
      target_section: expect.objectContaining({
        body: "The old founding version says the sea itself chose the harbor."
      })
    })
  );
});
```

- [ ] **Step 2: Extend the adapter test to verify strict output normalization**

Add this test to `packages/llm/src/__tests__/openai-compatible-adapter.spec.ts`:

```ts
it("returns an empty section suggestion list when the provider omits section_suggestions", async () => {
  const fetchImpl = vi.fn().mockResolvedValue({
    ok: true,
    json: async () => ({
      choices: [{ message: { content: JSON.stringify({ wrong_key: [] }) } }]
    })
  });

  const adapter = createOpenAiCompatibleAdapter({
    baseUrl: "https://gateway.example/v1",
    apiKey: "secret",
    model: "deepseek-chat",
    fetchImpl
  });

  const result = await adapter.generateDimensionSection({
    world: { id: "glass-harbor", title: "Glass Harbor" },
    dimension: { id: "origin-myth", title: "起源母题", summary: "A drowned oracle founded the port." },
    target_section: { id: "pinned-origin-myth-0", title: "起源传说", body: "", pinned: true },
    sibling_sections: [],
    evidence: [],
    user_prompt: ""
  });

  expect(result.section_suggestions).toEqual([]);
});
```

- [ ] **Step 3: Add route regression coverage for empty-vs-nonempty sections**

Add to `apps/api/src/__tests__/app.spec.ts`:

```ts
it("POST /api/worlds/:worldId/dimensions/:dimensionId/ai/section/:sectionId returns suggestions for a non-empty section body", async () => {
  // same setup, but target section body is non-empty before the request
  expect(response.statusCode).toBe(200);
  expect(response.json().section_suggestions[0]).toEqual(
    expect.objectContaining({ section_id: "pinned-origin-myth-0" })
  );
});
```

- [ ] **Step 4: Run the focused test suites**

Run:
```bash
npm run test --workspace @world/llm -- openai-compatible-adapter.spec.ts provider-registry.spec.ts dimension-cowriting.spec.ts && npm run test --workspace @world/server -- section-generation-service.spec.ts && npm run test --workspace @world/api -- app.spec.ts
```

Expected: PASS across all three workspaces.

- [ ] **Step 5: Commit**

```bash
git add packages/server/src/__tests__/section-generation-service.spec.ts packages/llm/src/__tests__/openai-compatible-adapter.spec.ts apps/api/src/__tests__/app.spec.ts
git commit -m "test: cover dimension section generation context and route behavior"
```

---

### Task 6: Typecheck and end-to-end verification

**Files:**
- Modify: none
- Test: workspace typecheck + targeted API behavior in dev server

- [ ] **Step 1: Run package typechecks**

Run:
```bash
npm run typecheck --workspace @world/llm && npm run typecheck --workspace @world/server && npm run typecheck --workspace @world/api
```

Expected: all three commands exit 0.

- [ ] **Step 2: Run the full targeted test set**

Run:
```bash
npm run test --workspace @world/llm -- openai-compatible-adapter.spec.ts provider-registry.spec.ts dimension-cowriting.spec.ts && npm run test --workspace @world/server -- section-generation-service.spec.ts && npm run test --workspace @world/api -- app.spec.ts
```

Expected: PASS.

- [ ] **Step 3: Verify the API manually against a running dev server**

Run the app:
```bash
npm run dev
```

Then in another shell, trigger a real section suggestion:

```bash
curl -s -X POST http://127.0.0.1:3001/api/worlds/world/dimensions/origin-myth/ai/section/pinned-origin-myth-0 -H "Content-Type: application/json" -d '{"prompt":""}'
```

Expected JSON shape:

```json
{
  "structure_suggestions": [],
  "essay_suggestions": [],
  "evidence_suggestions": [],
  "section_suggestions": [
    {
      "section_id": "pinned-origin-myth-0",
      "content": "...",
      "reason": "..."
    }
  ]
}
```

- [ ] **Step 4: Verify the UI behavior manually**

Open the dimension page in the browser and verify:
- Clicking “AI 生成内容” on an empty section yields one new AI suggestion card
- Clicking it again after editing the section body yields a revised suggestion, not an empty result
- The generated suggestion appears only once and targets the correct section
- Clicking “采纳” updates that section’s body

Expected: no 404s, no empty suggestion arrays for valid saved sections, no duplicate-target confusion in the AI panel.

- [ ] **Step 5: Commit**

```bash
git add -A
git commit -m "test: verify dedicated dimension section ai flow end to end"
```
