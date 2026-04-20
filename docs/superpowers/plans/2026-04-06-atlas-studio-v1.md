# Atlas Studio V1 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Turn the current prototype into a usable Atlas Studio V1 with a document-first project workspace, local provider settings, OpenAI-compatible AI actions, and a polished UI.

**Architecture:** Keep the existing local file storage model, extend the domain and server packages to persist project workspace metadata and app settings, expose richer API routes for project-home and page-detail workflows, then replace the sparse frontend workspace with a routed document flow centered on project home and module pages.

**Tech Stack:** TypeScript, Zod, Fastify, React 18, React Router 6, Vite, Vitest, Playwright

---

## File Map

### Domain and server foundation

- Modify: `packages/domain/src/schemas.ts`
- Modify: `packages/domain/src/index.ts`
- Create: `packages/domain/src/__tests__/schemas.spec.ts`
- Modify: `packages/server/src/project-service.ts`
- Modify: `packages/server/src/module-repository.ts`
- Create: `packages/server/src/settings-service.ts`
- Create: `packages/server/src/workspace-service.ts`
- Modify: `packages/server/src/validation-service.ts`
- Modify: `packages/server/src/index.ts`
- Modify: `packages/server/src/__tests__/project-service.spec.ts`
- Create: `packages/server/src/__tests__/settings-service.spec.ts`
- Create: `packages/server/src/__tests__/workspace-service.spec.ts`

### LLM layer

- Modify: `packages/llm/src/contracts.ts`
- Modify: `packages/llm/src/provider-registry.ts`
- Modify: `packages/llm/src/providers/fake-adapter.ts`
- Create: `packages/llm/src/providers/openai-compatible-adapter.ts`
- Modify: `packages/llm/src/index.ts`
- Modify: `packages/llm/src/__tests__/provider-registry.spec.ts`
- Create: `packages/llm/src/__tests__/openai-compatible-adapter.spec.ts`

### API

- Modify: `apps/api/src/app.ts`
- Create: `apps/api/src/routes/settings.ts`
- Create: `apps/api/src/routes/project-home.ts`
- Modify: `apps/api/src/routes/projects.ts`
- Modify: `apps/api/src/routes/modules.ts`
- Modify: `apps/api/src/routes/ai.ts`
- Modify: `apps/api/src/__tests__/app.spec.ts`

### Web

- Modify: `apps/web/src/app.tsx`
- Modify: `apps/web/src/main.tsx`
- Modify: `apps/web/src/lib/api-client.ts`
- Modify: `apps/web/src/pages/project-list-page.tsx`
- Create: `apps/web/src/pages/project-home-page.tsx`
- Create: `apps/web/src/pages/collection-page.tsx`
- Create: `apps/web/src/pages/module-page.tsx`
- Modify: `apps/web/src/pages/settings-page.tsx`
- Create: `apps/web/src/components/app-shell.tsx`
- Create: `apps/web/src/components/project-home-card.tsx`
- Create: `apps/web/src/components/collection-rail.tsx`
- Create: `apps/web/src/components/module-document-editor.tsx`
- Create: `apps/web/src/components/page-inspector.tsx`
- Create: `apps/web/src/components/provider-settings-form.tsx`
- Modify: `apps/web/src/styles.css`
- Modify: `apps/web/src/__tests__/project-list-page.spec.tsx`
- Create: `apps/web/src/__tests__/project-home-page.spec.tsx`
- Create: `apps/web/src/__tests__/module-page.spec.tsx`
- Create: `apps/web/src/__tests__/settings-page.spec.tsx`
- Delete after migration: `apps/web/src/pages/workspace-page.tsx`
- Delete after migration: `apps/web/src/components/module-tree.tsx`
- Delete after migration: `apps/web/src/components/module-editor.tsx`
- Delete after migration: `apps/web/src/components/intelligent-panel.tsx`

### End-to-end and docs

- Modify: `tests/e2e/worldbuilding.spec.ts`
- Modify: `README.md`

---

### Task 1: Add Settings and Workspace Persistence Foundations

**Files:**
- Modify: `packages/domain/src/schemas.ts`
- Modify: `packages/domain/src/index.ts`
- Create: `packages/domain/src/__tests__/schemas.spec.ts`
- Modify: `packages/server/src/project-service.ts`
- Modify: `packages/server/src/module-repository.ts`
- Create: `packages/server/src/settings-service.ts`
- Modify: `packages/server/src/index.ts`
- Modify: `packages/server/src/__tests__/project-service.spec.ts`
- Create: `packages/server/src/__tests__/settings-service.spec.ts`

- [ ] **Step 1: Write the failing schema and persistence tests**

```ts
// packages/domain/src/__tests__/schemas.spec.ts
import { describe, expect, it } from "vitest";
import {
  appSettingsSchema,
  moduleSchema,
  projectManifestSchema
} from "../schemas";

describe("domain schemas", () => {
  it("parses project manifests with workspace metadata", () => {
    const parsed = projectManifestSchema.parse({
      id: "skyfall",
      title: "Skyfall",
      summary: "Storm-wrapped islands",
      default_language: "zh-CN",
      schema_version: 1,
      created_at: "2026-04-06T00:00:00.000Z",
      updated_at: "2026-04-06T00:00:00.000Z",
      workspace: {
        pinned_module_ids: ["rule-storm-oath"]
      }
    });

    expect(parsed.workspace.pinned_module_ids).toEqual(["rule-storm-oath"]);
  });

  it("requires module updated_at timestamps", () => {
    expect(() =>
      moduleSchema.parse({
        id: "rule-storm-oath",
        type: "rule",
        title: "Storm Oath",
        summary: "",
        parent_id: null,
        tags: [],
        references: [],
        constraints: [],
        status: "draft",
        content: "Silence during lightning.",
        source: {
          kind: "user",
          created_at: "2026-04-06T00:00:00.000Z"
        }
      })
    ).toThrow();
  });

  it("parses app settings for the OpenAI-compatible provider", () => {
    const parsed = appSettingsSchema.parse({
      provider: "openai-compatible",
      baseUrl: "https://gateway.example/v1",
      model: "deepseek-chat",
      apiKey: "secret",
      preset: "crazyrouter",
      updated_at: "2026-04-06T00:00:00.000Z"
    });

    expect(parsed.provider).toBe("openai-compatible");
  });
});
```

```ts
// packages/server/src/__tests__/settings-service.spec.ts
import { mkdtemp, rm } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { afterEach, describe, expect, it } from "vitest";
import { loadSettings, saveSettings } from "../settings-service";

describe("settings service", () => {
  const tempDirs: string[] = [];

  afterEach(async () => {
    await Promise.all(tempDirs.map((dir) => rm(dir, { recursive: true, force: true })));
    tempDirs.length = 0;
  });

  it("persists and reloads app settings under the data root", async () => {
    const dataRoot = await mkdtemp(join(tmpdir(), "world-settings-"));
    tempDirs.push(dataRoot);

    const saved = await saveSettings(dataRoot, {
      provider: "openai-compatible",
      baseUrl: "https://gateway.example/v1",
      model: "deepseek-chat",
      apiKey: "secret",
      preset: "crazyrouter"
    });

    expect(saved.updated_at).toMatch(/2026|20\\d\\d/);
    await expect(loadSettings(dataRoot)).resolves.toEqual(saved);
  });
});
```

```ts
// packages/server/src/__tests__/project-service.spec.ts
it("updateProject persists workspace pinning", async () => {
  const dataRoot = await mkdtemp(join(tmpdir(), "world-project-"));
  tempDirs.push(dataRoot);

  await createProject(dataRoot, {
    title: "Skyfall",
    summary: "Storm-wrapped islands",
    default_language: "zh-CN"
  });

  const updated = await updateProject(dataRoot, "skyfall", {
    workspace: {
      pinned_module_ids: ["rule-storm-oath", "geo-glass-harbor"]
    }
  });

  expect(updated.workspace.pinned_module_ids).toEqual([
    "rule-storm-oath",
    "geo-glass-harbor"
  ]);
});
```

- [ ] **Step 2: Run the tests to verify they fail**

Run:

```bash
npm run test --workspace @world/domain -- schemas.spec.ts
npm run test --workspace @world/server -- settings-service.spec.ts project-service.spec.ts
```

Expected:

- FAIL with missing `appSettingsSchema`
- FAIL with `moduleSchema` not enforcing `updated_at`
- FAIL with missing `loadSettings` / `saveSettings`
- FAIL with missing `updateProject`

- [ ] **Step 3: Implement the minimal schema and persistence changes**

```ts
// packages/domain/src/schemas.ts
export const projectWorkspaceSchema = z.object({
  pinned_module_ids: z.array(z.string()).default([])
});

export const appSettingsSchema = z.object({
  provider: z.enum(["fake", "openai-compatible"]),
  baseUrl: z.string().url(),
  model: z.string().min(1),
  apiKey: z.string().min(1),
  preset: z.enum(["custom", "crazyrouter"]).default("custom"),
  updated_at: z.string().datetime()
});

export const projectManifestSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  summary: z.string().default(""),
  default_language: z.string().min(1),
  schema_version: z.number().int().positive(),
  created_at: z.string().datetime(),
  updated_at: z.string().datetime(),
  workspace: projectWorkspaceSchema.default({
    pinned_module_ids: []
  })
});

export const moduleSchema = z.object({
  id: z.string().min(1),
  type: moduleTypeSchema,
  title: z.string().min(1),
  summary: z.string().default(""),
  parent_id: z.string().nullable(),
  tags: z.array(z.string()),
  references: z.array(z.string()),
  constraints: z.array(z.string()),
  timeline: z
    .object({
      start: z.string().optional(),
      end: z.string().optional(),
      label: z.string().optional()
    })
    .optional(),
  status: moduleStatusSchema,
  content: z.string(),
  updated_at: z.string().datetime(),
  source: moduleSourceSchema
});
```

```ts
// packages/server/src/settings-service.ts
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { appSettingsSchema, type AppSettings } from "@world/domain";

const SETTINGS_PATH = ["_app", "settings.json"] as const;

function getSettingsPath(dataRoot: string): string {
  return join(dataRoot, ...SETTINGS_PATH);
}

export async function loadSettings(dataRoot: string): Promise<AppSettings | null> {
  try {
    const raw = await readFile(getSettingsPath(dataRoot), "utf-8");
    return appSettingsSchema.parse(JSON.parse(raw));
  } catch (error) {
    if (typeof error === "object" && error !== null && "code" in error && error.code === "ENOENT") {
      return null;
    }

    throw error;
  }
}

export async function saveSettings(
  dataRoot: string,
  input: Omit<AppSettings, "updated_at">
): Promise<AppSettings> {
  const settings = appSettingsSchema.parse({
    ...input,
    updated_at: new Date().toISOString()
  });

  const filePath = getSettingsPath(dataRoot);
  await mkdir(join(dataRoot, "_app"), { recursive: true });
  await writeFile(filePath, JSON.stringify(settings, null, 2));
  return settings;
}
```

```ts
// packages/server/src/project-service.ts
export async function getProject(
  dataRoot: string,
  projectId: string
): Promise<(ProjectManifest & { root_dir: string }) | null> {
  try {
    const rootDir = join(dataRoot, projectId);
    const raw = await readFile(join(rootDir, "project.json"), "utf-8");
    const parsed = projectManifestSchema.parse(JSON.parse(raw));
    return { ...parsed, root_dir: rootDir };
  } catch (error) {
    if (isMissingDirectoryError(error)) {
      return null;
    }

    throw error;
  }
}

export async function updateProject(
  dataRoot: string,
  projectId: string,
  patch: Pick<ProjectManifest, "workspace"> | Partial<Pick<ProjectManifest, "title" | "summary">>
): Promise<ProjectManifest> {
  const existing = await getProject(dataRoot, projectId);

  if (!existing) {
    throw new Error(`Unknown project: ${projectId}`);
  }

  const next = projectManifestSchema.parse({
    ...existing,
    ...patch,
    workspace: patch.workspace ?? existing.workspace,
    updated_at: new Date().toISOString()
  });

  await writeFile(join(existing.root_dir, "project.json"), JSON.stringify(next, null, 2));
  return next;
}
```

```ts
// packages/server/src/module-repository.ts
export async function saveModule(
  projectRoot: string,
  input: WorldModule
): Promise<WorldModule> {
  const module = moduleSchema.parse({
    ...input,
    updated_at: new Date().toISOString()
  });

  const modulePath = getModulePath(projectRoot, module.type, module.id);
  await mkdir(dirname(modulePath), { recursive: true });
  await writeFile(modulePath, JSON.stringify(module, null, 2));
  await touchProjectManifest(projectRoot, module.updated_at);
  return module;
}

async function touchProjectManifest(projectRoot: string, updatedAt: string): Promise<void> {
  const manifestPath = join(projectRoot, "project.json");
  const raw = await readFile(manifestPath, "utf-8");
  const manifest = projectManifestSchema.parse(JSON.parse(raw));
  await writeFile(
    manifestPath,
    JSON.stringify({ ...manifest, updated_at: updatedAt }, null, 2)
  );
}
```

- [ ] **Step 4: Run the tests to verify they pass**

Run:

```bash
npm run test --workspace @world/domain -- schemas.spec.ts
npm run test --workspace @world/server -- settings-service.spec.ts project-service.spec.ts
```

Expected:

- PASS with `0` failures

- [ ] **Step 5: Commit**

```bash
git add packages/domain/src/schemas.ts packages/domain/src/index.ts packages/domain/src/__tests__/schemas.spec.ts packages/server/src/project-service.ts packages/server/src/module-repository.ts packages/server/src/settings-service.ts packages/server/src/index.ts packages/server/src/__tests__/project-service.spec.ts packages/server/src/__tests__/settings-service.spec.ts
git commit -m "feat: add workspace and settings persistence foundations"
```

### Task 2: Add Project Home Snapshot and Unified Review Types

**Files:**
- Create: `packages/server/src/workspace-service.ts`
- Create: `packages/server/src/__tests__/workspace-service.spec.ts`
- Modify: `packages/server/src/validation-service.ts`
- Modify: `packages/server/src/index.ts`

- [ ] **Step 1: Write the failing project-home snapshot tests**

```ts
// packages/server/src/__tests__/workspace-service.spec.ts
import { describe, expect, it } from "vitest";
import { buildProjectHomeSnapshot } from "../workspace-service";

describe("workspace service", () => {
  it("builds pinned, recent, and collection summaries for project home", () => {
    const snapshot = buildProjectHomeSnapshot(
      {
        id: "skyfall",
        title: "Skyfall",
        summary: "Storm-wrapped islands",
        default_language: "zh-CN",
        schema_version: 1,
        created_at: "2026-04-06T00:00:00.000Z",
        updated_at: "2026-04-06T00:00:00.000Z",
        workspace: {
          pinned_module_ids: ["geo-glass-harbor"]
        }
      },
      [
        {
          id: "geo-glass-harbor",
          type: "geography",
          title: "Glass Harbor",
          summary: "A floating port.",
          parent_id: null,
          tags: ["port"],
          references: [],
          constraints: [],
          status: "draft",
          content: "The harbor survives on mirrored docks.",
          updated_at: "2026-04-06T02:00:00.000Z",
          source: {
            kind: "user",
            created_at: "2026-04-06T00:00:00.000Z"
          }
        },
        {
          id: "rule-storm-oath",
          type: "rule",
          title: "Storm Oath",
          summary: "No ruler speaks during lightning.",
          parent_id: null,
          tags: [],
          references: [],
          constraints: [],
          status: "stable",
          content: "Silence marks legitimacy.",
          updated_at: "2026-04-06T03:00:00.000Z",
          source: {
            kind: "user",
            created_at: "2026-04-06T00:00:00.000Z"
          }
        }
      ],
      [
        {
          severity: "warning",
          code: "semantic_gap",
          module_id: "rule-storm-oath",
          message: "The oath has no enforcement body."
        }
      ]
    );

    expect(snapshot.pinned_modules.map((module) => module.id)).toEqual(["geo-glass-harbor"]);
    expect(snapshot.recent_modules.map((module) => module.id)).toEqual([
      "rule-storm-oath",
      "geo-glass-harbor"
    ]);
    expect(snapshot.collections).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ id: "type-rule", count: 1 }),
        expect.objectContaining({ id: "type-geography", count: 1 })
      ])
    );
  });
});
```

- [ ] **Step 2: Run the tests to verify they fail**

Run:

```bash
npm run test --workspace @world/server -- workspace-service.spec.ts
```

Expected:

- FAIL with missing `buildProjectHomeSnapshot`
- FAIL with `ValidationIssue` type too narrow for semantic warnings

- [ ] **Step 3: Implement the minimal workspace snapshot service**

```ts
// packages/server/src/validation-service.ts
export type ValidationIssue = {
  severity: "error" | "warning" | "suggestion";
  code: string;
  module_id: string;
  field?: string;
  message: string;
  source?: "deterministic" | "ai";
};

export function validateModules(modules: WorldModule[]): ValidationIssue[] {
  // keep existing deterministic logic, but annotate `source: "deterministic"`
}
```

```ts
// packages/server/src/workspace-service.ts
import type { ProjectManifest, WorldModule } from "@world/domain";
import type { ValidationIssue } from "./validation-service";

export function buildProjectHomeSnapshot(
  project: ProjectManifest,
  modules: WorldModule[],
  issues: ValidationIssue[]
) {
  const pinnedIds = new Set(project.workspace.pinned_module_ids);
  const recent = [...modules].sort(
    (left, right) => Date.parse(right.updated_at) - Date.parse(left.updated_at)
  );

  const collections = Object.entries(
    modules.reduce<Record<string, number>>((accumulator, module) => {
      accumulator[module.type] = (accumulator[module.type] ?? 0) + 1;
      return accumulator;
    }, {})
  ).map(([type, count]) => ({
    id: `type-${type}`,
    label: type,
    count
  }));

  return {
    project,
    pinned_modules: modules.filter((module) => pinnedIds.has(module.id)),
    recent_modules: recent.slice(0, 8),
    collections,
    issues
  };
}
```

- [ ] **Step 4: Run the tests to verify they pass**

Run:

```bash
npm run test --workspace @world/server -- workspace-service.spec.ts
```

Expected:

- PASS with `0` failures

- [ ] **Step 5: Commit**

```bash
git add packages/server/src/workspace-service.ts packages/server/src/validation-service.ts packages/server/src/index.ts packages/server/src/__tests__/workspace-service.spec.ts
git commit -m "feat: add project home snapshot service"
```

### Task 3: Implement the OpenAI-Compatible LLM Layer

**Files:**
- Modify: `packages/llm/src/contracts.ts`
- Modify: `packages/llm/src/provider-registry.ts`
- Modify: `packages/llm/src/providers/fake-adapter.ts`
- Create: `packages/llm/src/providers/openai-compatible-adapter.ts`
- Modify: `packages/llm/src/index.ts`
- Modify: `packages/llm/src/__tests__/provider-registry.spec.ts`
- Create: `packages/llm/src/__tests__/openai-compatible-adapter.spec.ts`

- [ ] **Step 1: Write the failing LLM tests**

```ts
// packages/llm/src/__tests__/openai-compatible-adapter.spec.ts
import { describe, expect, it, vi } from "vitest";
import { createOpenAiCompatibleAdapter } from "../providers/openai-compatible-adapter";

describe("openai-compatible adapter", () => {
  it("posts a normalized completion request and returns parsed suggestions", async () => {
    const fetchImpl = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        choices: [
          {
            message: {
              content: JSON.stringify({
                fieldSuggestions: [
                  {
                    field: "summary",
                    value: "A sacred silence law.",
                    reason: "The page lacks a concise summary."
                  }
                ],
                contentSuggestions: [],
                referenceSuggestions: [],
                derivedDrafts: []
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

    const result = await adapter.completeModule({
      module: {
        id: "rule-storm-oath",
        type: "rule",
        title: "Storm Oath",
        summary: "",
        content: "Silence during lightning."
      }
    });

    expect(fetchImpl).toHaveBeenCalledWith(
      "https://gateway.example/v1/chat/completions",
      expect.objectContaining({
        method: "POST",
        headers: expect.objectContaining({
          Authorization: "Bearer secret"
        })
      })
    );
    expect(result.fieldSuggestions[0].field).toBe("summary");
  });
});
```

```ts
// packages/llm/src/__tests__/provider-registry.spec.ts
it("routes project review calls through the selected provider", async () => {
  const reviewProject = vi.fn().mockResolvedValue({
    issues: [
      {
        severity: "warning",
        code: "semantic_gap",
        module_id: "rule-storm-oath",
        message: "No enforcement body is described."
      }
    ]
  });

  const registry = createProviderRegistry({
    fake: {
      ...fakeAdapter,
      reviewProject
    }
  });

  await registry.reviewProject("fake", {
    project: {
      id: "skyfall",
      title: "Skyfall",
      summary: "Storm-wrapped islands"
    },
    modules: []
  });

  expect(reviewProject).toHaveBeenCalledOnce();
});
```

- [ ] **Step 2: Run the tests to verify they fail**

Run:

```bash
npm run test --workspace @world/llm -- provider-registry.spec.ts openai-compatible-adapter.spec.ts
```

Expected:

- FAIL with missing `createOpenAiCompatibleAdapter`
- FAIL with missing `reviewProject`

- [ ] **Step 3: Implement the provider contract and adapter**

```ts
// packages/llm/src/contracts.ts
export type ModuleDescriptor = Pick<
  WorldModule,
  "id" | "type" | "title" | "summary" | "content" | "references" | "parent_id" | "status"
>;

export type ProjectDescriptor = {
  id: string;
  title: string;
  summary: string;
};

export type ReviewResult = {
  issues: Array<{
    severity: "warning" | "suggestion";
    code: string;
    module_id: string;
    message: string;
  }>;
};

export type ProviderAdapter = {
  completeModule(input: { module: ModuleDescriptor }): Promise<AiSuggestionResult>;
  deriveModules(input: { module: ModuleDescriptor }): Promise<AiSuggestionResult>;
  reviewProject(input: { project: ProjectDescriptor; modules: ModuleDescriptor[] }): Promise<ReviewResult>;
};
```

```ts
// packages/llm/src/providers/openai-compatible-adapter.ts
import { createEmptyAiSuggestionResult, type ProviderAdapter } from "../contracts";

type AdapterConfig = {
  baseUrl: string;
  apiKey: string;
  model: string;
  fetchImpl?: typeof fetch;
};

export function createOpenAiCompatibleAdapter({
  baseUrl,
  apiKey,
  model,
  fetchImpl = fetch
}: AdapterConfig): ProviderAdapter {
  async function runJsonPrompt(messages: Array<{ role: string; content: string }>) {
    const response = await fetchImpl(`${baseUrl.replace(/\/$/, "")}/chat/completions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`
      },
      body: JSON.stringify({
        model,
        response_format: { type: "json_object" },
        messages
      })
    });

    if (!response.ok) {
      throw new Error(`Provider request failed with status ${response.status}`);
    }

    const payload = await response.json();
    const content = payload.choices?.[0]?.message?.content ?? "{}";
    return JSON.parse(content);
  }

  return {
    async completeModule({ module }) {
      const parsed = await runJsonPrompt([
        {
          role: "system",
          content: "Return JSON suggestions for worldbuilding page completion."
        },
        {
          role: "user",
          content: JSON.stringify(module)
        }
      ]);

      return {
        ...createEmptyAiSuggestionResult(),
        ...parsed
      };
    },
    async deriveModules({ module }) {
      const parsed = await runJsonPrompt([
        {
          role: "system",
          content: "Return JSON derived draft modules for the provided page."
        },
        {
          role: "user",
          content: JSON.stringify(module)
        }
      ]);

      return {
        ...createEmptyAiSuggestionResult(),
        ...parsed
      };
    },
    async reviewProject({ project, modules }) {
      const parsed = await runJsonPrompt([
        {
          role: "system",
          content: "Return JSON review issues for worldbuilding consistency."
        },
        {
          role: "user",
          content: JSON.stringify({ project, modules })
        }
      ]);

      return {
        issues: parsed.issues ?? []
      };
    }
  };
}
```

- [ ] **Step 4: Run the tests to verify they pass**

Run:

```bash
npm run test --workspace @world/llm -- provider-registry.spec.ts openai-compatible-adapter.spec.ts
npm run typecheck --workspace @world/llm
```

Expected:

- PASS with `0` failures
- typecheck exits `0`

- [ ] **Step 5: Commit**

```bash
git add packages/llm/src/contracts.ts packages/llm/src/provider-registry.ts packages/llm/src/providers/fake-adapter.ts packages/llm/src/providers/openai-compatible-adapter.ts packages/llm/src/index.ts packages/llm/src/__tests__/provider-registry.spec.ts packages/llm/src/__tests__/openai-compatible-adapter.spec.ts
git commit -m "feat: add openai-compatible provider support"
```

### Task 4: Expose Project Home, Settings, and AI Through the API

**Files:**
- Modify: `apps/api/src/app.ts`
- Create: `apps/api/src/routes/settings.ts`
- Create: `apps/api/src/routes/project-home.ts`
- Modify: `apps/api/src/routes/projects.ts`
- Modify: `apps/api/src/routes/modules.ts`
- Modify: `apps/api/src/routes/ai.ts`
- Modify: `apps/api/src/__tests__/app.spec.ts`

- [ ] **Step 1: Write the failing API integration tests**

```ts
// apps/api/src/__tests__/app.spec.ts
it("GET /api/projects/:projectId/home returns project-home sections", async () => {
  const dataRoot = await mkdtemp(join(tmpdir(), "world-api-"));
  tempDirs.push(dataRoot);
  const app = buildApp({ data_root: dataRoot });

  await app.inject({
    method: "POST",
    url: "/api/projects",
    payload: {
      title: "Skyfall",
      summary: "Storm-wrapped islands",
      default_language: "zh-CN"
    }
  });

  await app.inject({
    method: "POST",
    url: "/api/projects/skyfall/modules",
    payload: {
      id: "rule-storm-oath",
      type: "rule",
      title: "Storm Oath",
      summary: "Silence during lightning.",
      parent_id: null,
      tags: [],
      references: [],
      constraints: [],
      status: "draft",
      content: "Breaking the oath strands the fleet.",
      updated_at: "2026-04-06T00:00:00.000Z",
      source: {
        kind: "user",
        created_at: "2026-04-06T00:00:00.000Z"
      }
    }
  });

  const response = await app.inject({
    method: "GET",
    url: "/api/projects/skyfall/home"
  });

  expect(response.statusCode).toBe(200);
  expect(response.json()).toEqual(
    expect.objectContaining({
      project: expect.objectContaining({ id: "skyfall" }),
      recent_modules: [expect.objectContaining({ id: "rule-storm-oath" })]
    })
  );

  await app.close();
});
```

```ts
// apps/api/src/__tests__/app.spec.ts
it("PUT /api/settings persists OpenAI-compatible settings", async () => {
  const dataRoot = await mkdtemp(join(tmpdir(), "world-api-"));
  tempDirs.push(dataRoot);
  const app = buildApp({ data_root: dataRoot });

  const response = await app.inject({
    method: "PUT",
    url: "/api/settings",
    payload: {
      provider: "openai-compatible",
      baseUrl: "https://gateway.example/v1",
      model: "deepseek-chat",
      apiKey: "secret",
      preset: "crazyrouter"
    }
  });

  expect(response.statusCode).toBe(200);
  expect(response.json()).toEqual(
    expect.objectContaining({
      provider: "openai-compatible",
      preset: "crazyrouter"
    })
  );

  await app.close();
});
```

- [ ] **Step 2: Run the tests to verify they fail**

Run:

```bash
npm run test --workspace @world/api -- app.spec.ts
```

Expected:

- FAIL with missing `/api/projects/:projectId/home`
- FAIL with missing `/api/settings`

- [ ] **Step 3: Implement the API routes and settings-aware AI logic**

```ts
// apps/api/src/routes/settings.ts
import { loadSettings, saveSettings } from "@world/server";
import type { AppSettings } from "@world/domain";
import type { FastifyInstance } from "fastify";
import type { AppConfig } from "../config";

export function registerSettingsRoutes(app: FastifyInstance, config: AppConfig): void {
  app.get("/api/settings", async () => {
    return (await loadSettings(config.data_root)) ?? null;
  });

  app.put<{ Body: Omit<AppSettings, "updated_at"> }>(
    "/api/settings",
    async (request) => saveSettings(config.data_root, request.body)
  );
}
```

```ts
// apps/api/src/routes/project-home.ts
import { getProject, listModules, buildProjectHomeSnapshot, validateModules } from "@world/server";
import type { FastifyInstance } from "fastify";
import type { AppConfig } from "../config";

export function registerProjectHomeRoutes(app: FastifyInstance, config: AppConfig): void {
  app.get<{ Params: { projectId: string } }>("/api/projects/:projectId/home", async (request, reply) => {
    const project = await getProject(config.data_root, request.params.projectId);

    if (!project) {
      return reply.code(404).send({ message: "Project not found" });
    }

    const modules = await listModules(project.root_dir);
    const issues = validateModules(modules);
    return buildProjectHomeSnapshot(project, modules, issues);
  });
}
```

```ts
// apps/api/src/routes/ai.ts
const settings = await loadSettings(config.data_root);

if (!settings || settings.provider !== "openai-compatible") {
  return reply.code(400).send({ message: "Configure an OpenAI-compatible provider in Settings first." });
}

const registry = createProviderRegistry({
  fake: fakeAdapter,
  "openai-compatible": createOpenAiCompatibleAdapter(settings)
});

const semantic = await registry.reviewProject("openai-compatible", {
  project: {
    id: request.params.projectId,
    title: project.title,
    summary: project.summary
  },
  modules: modules.map((module) => ({
    id: module.id,
    type: module.type,
    title: module.title,
    summary: module.summary,
    content: module.content,
    references: module.references,
    parent_id: module.parent_id,
    status: module.status
  }))
});
```

- [ ] **Step 4: Run the tests to verify they pass**

Run:

```bash
npm run test --workspace @world/api -- app.spec.ts
npm run typecheck --workspace @world/api
```

Expected:

- PASS with `0` failures
- typecheck exits `0`

- [ ] **Step 5: Commit**

```bash
git add apps/api/src/app.ts apps/api/src/routes/settings.ts apps/api/src/routes/project-home.ts apps/api/src/routes/projects.ts apps/api/src/routes/modules.ts apps/api/src/routes/ai.ts apps/api/src/__tests__/app.spec.ts
git commit -m "feat: add atlas studio api routes"
```

### Task 5: Build the Routed Web Shell, Project List Refresh, and Project Home

**Files:**
- Modify: `apps/web/src/app.tsx`
- Modify: `apps/web/src/main.tsx`
- Modify: `apps/web/src/lib/api-client.ts`
- Modify: `apps/web/src/pages/project-list-page.tsx`
- Create: `apps/web/src/pages/project-home-page.tsx`
- Create: `apps/web/src/pages/collection-page.tsx`
- Create: `apps/web/src/components/app-shell.tsx`
- Create: `apps/web/src/components/project-home-card.tsx`
- Create: `apps/web/src/components/collection-rail.tsx`
- Modify: `apps/web/src/styles.css`
- Modify: `apps/web/src/__tests__/project-list-page.spec.tsx`
- Create: `apps/web/src/__tests__/project-home-page.spec.tsx`

- [ ] **Step 1: Write the failing web tests for the new navigation flow**

```tsx
// apps/web/src/__tests__/project-home-page.spec.tsx
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { ProjectHomePage } from "../pages/project-home-page";

describe("ProjectHomePage", () => {
  it("renders recent pages and collection cards from the home payload", async () => {
    const api = {
      getProjectHome: vi.fn().mockResolvedValue({
        project: {
          id: "skyfall",
          title: "Skyfall",
          summary: "Storm-wrapped islands"
        },
        recent_modules: [
          {
            id: "rule-storm-oath",
            type: "rule",
            title: "Storm Oath",
            summary: "Silence during lightning."
          }
        ],
        pinned_modules: [],
        collections: [
          {
            id: "type-rule",
            label: "rule",
            count: 1
          }
        ],
        issues: []
      })
    };

    render(
      <MemoryRouter initialEntries={["/projects/skyfall"]}>
        <Routes>
          <Route path="/projects/:projectId" element={<ProjectHomePage api={api as never} />} />
        </Routes>
      </MemoryRouter>
    );

    expect(await screen.findByText("Skyfall")).toBeTruthy();
    expect(screen.getByText("Storm Oath")).toBeTruthy();
    expect(screen.getByRole("link", { name: /rule/i }).getAttribute("href")).toBe(
      "/projects/skyfall/collections/type-rule"
    );
  });
});
```

```tsx
// apps/web/src/__tests__/project-list-page.spec.tsx
expect(
  screen.getByRole("link", { name: "Open Skyfall" }).getAttribute("href")
).toBe("/projects/skyfall");
```

- [ ] **Step 2: Run the tests to verify they fail**

Run:

```bash
npm run test --workspace @world/web -- project-list-page.spec.tsx project-home-page.spec.tsx
```

Expected:

- FAIL with missing `getProjectHome`
- FAIL with missing `ProjectHomePage`

- [ ] **Step 3: Implement the routed shell and home page**

```tsx
// apps/web/src/app.tsx
import { BrowserRouter, Route, Routes } from "react-router-dom";
import { createApiClient } from "./lib/api-client";
import { ProjectListPage } from "./pages/project-list-page";
import { ProjectHomePage } from "./pages/project-home-page";
import { CollectionPage } from "./pages/collection-page";
import { SettingsPage } from "./pages/settings-page";

const api = createApiClient();

export function App() {
  return (
    <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <Routes>
        <Route path="/" element={<ProjectListPage api={api} />} />
        <Route path="/settings" element={<SettingsPage />} />
        <Route path="/projects/:projectId" element={<ProjectHomePage api={api} />} />
        <Route
          path="/projects/:projectId/collections/:collectionId"
          element={<CollectionPage api={api} />}
        />
      </Routes>
    </BrowserRouter>
  );
}
```

```ts
// apps/web/src/lib/api-client.ts
export type AppSettingsInput = {
  provider: "fake" | "openai-compatible";
  baseUrl: string;
  model: string;
  apiKey: string;
  preset: "custom" | "crazyrouter";
};

export type AppSettingsRecord = AppSettingsInput & {
  updated_at: string;
};

export type ProjectHomePayload = {
  project: ProjectSummary & { default_language?: string };
  recent_modules: WorldModuleRecord[];
  pinned_modules: WorldModuleRecord[];
  collections: Array<{ id: string; label: string; count: number }>;
  issues: ValidationIssue[];
};

export type ApiClient = {
  listProjects(): Promise<ProjectSummary[]>;
  createProject(input: { title: string; summary: string; default_language: string }): Promise<ProjectSummary>;
  getProjectHome(projectId: string): Promise<ProjectHomePayload>;
  listModules(projectId: string): Promise<WorldModuleRecord[]>;
  getModule(projectId: string, moduleId: string): Promise<WorldModuleRecord>;
  saveModule(projectId: string, module: WorldModuleRecord): Promise<void>;
  getSettings(): Promise<AppSettingsRecord | null>;
  saveSettings(input: AppSettingsInput): Promise<AppSettingsRecord>;
  reviewProject(projectId: string): Promise<ValidationIssue[]>;
  completeModule(projectId: string, moduleId: string): Promise<AiSuggestionResult>;
  deriveModule(projectId: string, moduleId: string): Promise<AiSuggestionResult>;
};
```

```tsx
// apps/web/src/pages/project-home-page.tsx
export function ProjectHomePage({ api }: { api: Pick<ApiClient, "getProjectHome"> }) {
  const { projectId = "" } = useParams();
  const [home, setHome] = useState<ProjectHomePayload | null>(null);

  useEffect(() => {
    api.getProjectHome(projectId).then(setHome);
  }, [api, projectId]);

  if (!home) {
    return <main className="page-state">Loading project home...</main>;
  }

  return (
    <AppShell projectId={projectId} title={home.project.title}>
      <section className="hero-card">
        <p className="eyebrow">Project Home</p>
        <h1>{home.project.title}</h1>
        <p>{home.project.summary}</p>
      </section>
      <section className="content-grid">
        <ProjectHomeCard title="Recent Pages" modules={home.recent_modules} projectId={projectId} />
        <ProjectHomeCard title="Pinned Pages" modules={home.pinned_modules} projectId={projectId} />
        <CollectionRail projectId={projectId} collections={home.collections} />
      </section>
    </AppShell>
  );
}
```

- [ ] **Step 4: Run the tests to verify they pass**

Run:

```bash
npm run test --workspace @world/web -- project-list-page.spec.tsx project-home-page.spec.tsx
```

Expected:

- PASS with `0` failures

- [ ] **Step 5: Commit**

```bash
git add apps/web/src/app.tsx apps/web/src/main.tsx apps/web/src/lib/api-client.ts apps/web/src/pages/project-list-page.tsx apps/web/src/pages/project-home-page.tsx apps/web/src/pages/collection-page.tsx apps/web/src/components/app-shell.tsx apps/web/src/components/project-home-card.tsx apps/web/src/components/collection-rail.tsx apps/web/src/styles.css apps/web/src/__tests__/project-list-page.spec.tsx apps/web/src/__tests__/project-home-page.spec.tsx
git commit -m "feat: add atlas studio project home flow"
```

### Task 6: Build the Module Page, AI Inspector, and Draft Creation Flow

**Files:**
- Modify: `apps/web/src/app.tsx`
- Create: `apps/web/src/pages/module-page.tsx`
- Create: `apps/web/src/components/module-document-editor.tsx`
- Create: `apps/web/src/components/page-inspector.tsx`
- Modify: `apps/web/src/lib/api-client.ts`
- Modify: `apps/web/src/styles.css`
- Create: `apps/web/src/__tests__/module-page.spec.tsx`
- Delete after migration: `apps/web/src/pages/workspace-page.tsx`
- Delete after migration: `apps/web/src/components/module-tree.tsx`
- Delete after migration: `apps/web/src/components/module-editor.tsx`
- Delete after migration: `apps/web/src/components/intelligent-panel.tsx`

- [ ] **Step 1: Write the failing module page tests**

```tsx
// apps/web/src/__tests__/module-page.spec.tsx
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import { ModulePage } from "../pages/module-page";

describe("ModulePage", () => {
  it("loads a page, saves edits, and applies AI suggestions", async () => {
    const api = {
      getModule: vi.fn().mockResolvedValue({
        id: "rule-storm-oath",
        type: "rule",
        title: "Storm Oath",
        summary: "",
        parent_id: null,
        tags: ["ritual"],
        references: [],
        constraints: [],
        status: "draft",
        content: "Silence during lightning.",
        updated_at: "2026-04-06T00:00:00.000Z",
        source: {
          kind: "user",
          created_at: "2026-04-06T00:00:00.000Z"
        }
      }),
      saveModule: vi.fn().mockResolvedValue(undefined),
      reviewProject: vi.fn().mockResolvedValue([]),
      completeModule: vi.fn().mockResolvedValue({
        fieldSuggestions: [
          {
            field: "summary",
            value: "A sacred silence law.",
            reason: "The page lacks a concise summary."
          }
        ],
        contentSuggestions: [],
        referenceSuggestions: [],
        derivedDrafts: []
      }),
      deriveModule: vi.fn().mockResolvedValue({
        fieldSuggestions: [],
        contentSuggestions: [],
        referenceSuggestions: [],
        derivedDrafts: [
          {
            type: "derived-faction",
            title: "Wardens of the Oath",
            summary: "A ceremonial enforcement body."
          }
        ]
      })
    };

    render(
      <MemoryRouter initialEntries={["/projects/skyfall/pages/rule-storm-oath"]}>
        <Routes>
          <Route
            path="/projects/:projectId/pages/:moduleId"
            element={<ModulePage api={api as never} />}
          />
        </Routes>
      </MemoryRouter>
    );

    expect(await screen.findByDisplayValue("Storm Oath")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Complete Module" }));
    fireEvent.click(await screen.findByRole("button", { name: "Apply summary" }));

    await waitFor(() =>
      expect((screen.getByLabelText("Summary") as HTMLTextAreaElement).value).toBe(
        "A sacred silence law."
      )
    );

    fireEvent.click(screen.getByRole("button", { name: "Create Draft: Wardens of the Oath" }));

    await waitFor(() =>
      expect(api.saveModule).toHaveBeenCalledWith(
        "skyfall",
        expect.objectContaining({
          title: "Wardens of the Oath",
          type: "derived-faction"
        })
      )
    );
  });
});
```

- [ ] **Step 2: Run the tests to verify they fail**

Run:

```bash
npm run test --workspace @world/web -- module-page.spec.tsx
```

Expected:

- FAIL with missing `ModulePage`
- FAIL with missing `getModule`
- FAIL with missing draft-creation action

- [ ] **Step 3: Implement the module page and inspector**

```tsx
// apps/web/src/pages/module-page.tsx
export function ModulePage({
  api
}: {
  api: Pick<
    ApiClient,
    "getModule" | "saveModule" | "reviewProject" | "completeModule" | "deriveModule"
  >;
}) {
  const { projectId = "", moduleId = "" } = useParams();
  const [module, setModule] = useState<WorldModuleRecord | null>(null);
  const [issues, setIssues] = useState<ValidationIssue[]>([]);
  const [result, setResult] = useState<AiSuggestionResult | null>(null);

  useEffect(() => {
    api.getModule(projectId, moduleId).then(setModule);
  }, [api, projectId, moduleId]);

  if (!module) {
    return <main className="page-state">Loading page...</main>;
  }

  return (
    <AppShell projectId={projectId} title={module.title}>
      <div className="module-layout">
        <ModuleDocumentEditor
          module={module}
          onChange={setModule}
          onSave={async (nextModule) => {
            await api.saveModule(projectId, nextModule);
            setModule(nextModule);
          }}
        />
        <PageInspector
          module={module}
          issues={issues}
          result={result}
          onReview={async () => setIssues(await api.reviewProject(projectId))}
          onComplete={async () => setResult(await api.completeModule(projectId, module.id))}
          onDerive={async () => setResult(await api.deriveModule(projectId, module.id))}
          onApplyField={(field, value) =>
            setModule((current) => (current ? { ...current, [field]: value } : current))
          }
          onCreateDraft={async (draft) => {
            const createdAt = new Date().toISOString();
            await api.saveModule(projectId, {
              id: draft.title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, ""),
              type: draft.type,
              title: draft.title,
              summary: draft.summary,
              parent_id: module.id,
              tags: [],
              references: [module.id],
              constraints: [],
              status: "draft",
              content: "",
              updated_at: createdAt,
              source: {
                kind: "derived",
                created_at: createdAt
              }
            });
          }}
        />
      </div>
    </AppShell>
  );
}
```

```tsx
// apps/web/src/app.tsx
<Route
  path="/projects/:projectId/pages/:moduleId"
  element={<ModulePage api={api} />}
/>
```

```tsx
// apps/web/src/components/page-inspector.tsx
export function PageInspector({
  module,
  issues,
  result,
  onReview,
  onComplete,
  onDerive,
  onApplyField,
  onCreateDraft
}: {
  module: WorldModuleRecord;
  issues: ValidationIssue[];
  result: AiSuggestionResult | null;
  onReview(): Promise<void>;
  onComplete(): Promise<void>;
  onDerive(): Promise<void>;
  onApplyField(field: string, value: string): void;
  onCreateDraft(draft: DerivedDraft): Promise<void>;
}) {
  return (
    <aside className="inspector-card">
      <h2>Inspector</h2>
      <p>Focused on {module.title}.</p>
      <div className="inspector-actions">
        <button type="button" onClick={() => void onReview()}>Run Review</button>
        <button type="button" onClick={() => void onComplete()}>Complete Module</button>
        <button type="button" onClick={() => void onDerive()}>Derive Drafts</button>
      </div>
      {result?.fieldSuggestions.map((suggestion) => (
        <button
          key={`${suggestion.field}-${suggestion.value}`}
          type="button"
          onClick={() => onApplyField(suggestion.field, suggestion.value)}
        >
          Apply {suggestion.field}
        </button>
      ))}
      {result?.derivedDrafts.map((draft) => (
        <button
          key={`${draft.type}-${draft.title}`}
          type="button"
          onClick={() => void onCreateDraft(draft)}
        >
          Create Draft: {draft.title}
        </button>
      ))}
    </aside>
  );
}
```

- [ ] **Step 4: Run the tests to verify they pass**

Run:

```bash
npm run test --workspace @world/web -- module-page.spec.tsx
```

Expected:

- PASS with `0` failures

- [ ] **Step 5: Commit**

```bash
git add apps/web/src/app.tsx apps/web/src/pages/module-page.tsx apps/web/src/components/module-document-editor.tsx apps/web/src/components/page-inspector.tsx apps/web/src/lib/api-client.ts apps/web/src/styles.css apps/web/src/__tests__/module-page.spec.tsx
git commit -m "feat: add atlas studio module page"
```

### Task 7: Finish Settings UX, Visual Polish, End-to-End Coverage, and Cleanup

**Files:**
- Modify: `apps/web/src/app.tsx`
- Modify: `apps/web/src/pages/settings-page.tsx`
- Create: `apps/web/src/components/provider-settings-form.tsx`
- Modify: `apps/web/src/styles.css`
- Create: `apps/web/src/__tests__/settings-page.spec.tsx`
- Modify: `tests/e2e/worldbuilding.spec.ts`
- Modify: `README.md`
- Delete: `apps/web/src/pages/workspace-page.tsx`
- Delete: `apps/web/src/components/module-tree.tsx`
- Delete: `apps/web/src/components/module-editor.tsx`
- Delete: `apps/web/src/components/intelligent-panel.tsx`

- [ ] **Step 1: Write the failing settings and end-to-end tests**

```tsx
// apps/web/src/__tests__/settings-page.spec.tsx
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import { SettingsPage } from "../pages/settings-page";

describe("SettingsPage", () => {
  it("loads saved settings and applies the CrazyRouter preset", async () => {
    const api = {
      getSettings: vi.fn().mockResolvedValue(null),
      saveSettings: vi.fn().mockResolvedValue({
        provider: "openai-compatible",
        baseUrl: "https://gateway.example/v1",
        model: "deepseek-chat",
        apiKey: "secret",
        preset: "crazyrouter",
        updated_at: "2026-04-06T00:00:00.000Z"
      })
    };

    render(
      <MemoryRouter>
        <SettingsPage api={api as never} />
      </MemoryRouter>
    );

    fireEvent.change(await screen.findByLabelText("Provider"), {
      target: { value: "openai-compatible" }
    });
    fireEvent.click(screen.getByRole("button", { name: "Use CrazyRouter Preset" }));
    fireEvent.change(screen.getByLabelText("API Key"), {
      target: { value: "secret" }
    });
    fireEvent.click(screen.getByRole("button", { name: "Save Settings" }));

    await waitFor(() =>
      expect(api.saveSettings).toHaveBeenCalledWith(
        expect.objectContaining({
          provider: "openai-compatible",
          preset: "crazyrouter"
        })
      )
    );
  });
});
```

```ts
// tests/e2e/worldbuilding.spec.ts
test("user configures settings and opens a module page", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: /settings/i }).click();
  await page.getByLabel("Provider").selectOption("openai-compatible");
  await page.getByRole("button", { name: "Use CrazyRouter Preset" }).click();
  await page.getByLabel("API Key").fill("test-secret");
  await page.getByRole("button", { name: "Save Settings" }).click();
  await expect(page.getByText(/Settings saved/i)).toBeVisible();
});
```

- [ ] **Step 2: Run the tests to verify they fail**

Run:

```bash
npm run test --workspace @world/web -- settings-page.spec.tsx
npm exec playwright test tests/e2e/worldbuilding.spec.ts
```

Expected:

- FAIL with missing provider settings form
- FAIL with missing settings success state or route flow

- [ ] **Step 3: Implement settings, finish the visual system, and delete legacy prototype files**

```tsx
// apps/web/src/pages/settings-page.tsx
export function SettingsPage({
  api
}: {
  api: Pick<ApiClient, "getSettings" | "saveSettings">;
}) {
  const [form, setForm] = useState<AppSettingsInput>({
    provider: "fake",
    baseUrl: "",
    model: "",
    apiKey: "",
    preset: "custom"
  });
  const [status, setStatus] = useState<string>("");

  useEffect(() => {
    api.getSettings().then((settings) => {
      if (settings) {
        setForm({
          provider: settings.provider,
          baseUrl: settings.baseUrl,
          model: settings.model,
          apiKey: settings.apiKey,
          preset: settings.preset
        });
      }
    });
  }, [api]);

  return (
    <main className="settings-page">
      <ProviderSettingsForm
        value={form}
        onChange={setForm}
        onApplyCrazyRouterPreset={() =>
          setForm((current) => ({
            ...current,
            provider: "openai-compatible",
            preset: "crazyrouter"
          }))
        }
        onSave={async () => {
          await api.saveSettings(form);
          setStatus("Settings saved.");
        }}
      />
      {status ? <p className="inline-status">{status}</p> : null}
    </main>
  );
}
```

```tsx
// apps/web/src/app.tsx
<Route path="/settings" element={<SettingsPage api={api} />} />
```

```css
/* apps/web/src/styles.css */
:root {
  --bg: #eef1f4;
  --panel: rgba(255, 255, 255, 0.86);
  --panel-strong: #ffffff;
  --border: #cfd8e3;
  --text: #18212b;
  --muted: #617384;
  --accent: #1f6aa5;
  --accent-soft: #d9eafb;
  --shadow: 0 24px 60px rgba(33, 52, 72, 0.12);
}

body {
  margin: 0;
  min-height: 100vh;
  color: var(--text);
  background:
    radial-gradient(circle at top left, rgba(74, 122, 168, 0.14), transparent 32%),
    linear-gradient(180deg, #f7fafc 0%, #ecf1f5 100%);
  font-family: "Aptos", "Segoe UI", sans-serif;
}

.app-shell {
  display: grid;
  grid-template-columns: 220px minmax(0, 1fr);
  min-height: 100vh;
}

.hero-card,
.inspector-card,
.settings-card,
.home-card {
  background: var(--panel);
  border: 1px solid var(--border);
  border-radius: 24px;
  box-shadow: var(--shadow);
  backdrop-filter: blur(18px);
}
```

```bash
git rm apps/web/src/pages/workspace-page.tsx apps/web/src/components/module-tree.tsx apps/web/src/components/module-editor.tsx apps/web/src/components/intelligent-panel.tsx
```

- [ ] **Step 4: Run full verification**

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
- Playwright passes the updated project-home and settings flow

- [ ] **Step 5: Commit**

```bash
git add apps/web/src/app.tsx apps/web/src/pages/settings-page.tsx apps/web/src/components/provider-settings-form.tsx apps/web/src/styles.css apps/web/src/__tests__/settings-page.spec.tsx tests/e2e/worldbuilding.spec.ts README.md
git commit -m "feat: finalize atlas studio v1 experience"
```

## Self-Review

### Spec coverage

- Project home entry point: covered by Tasks 2, 4, and 5
- Module page document workflow: covered by Task 6
- Local settings persistence: covered by Tasks 1, 4, and 7
- OpenAI-compatible provider with CrazyRouter preset: covered by Tasks 3 and 7
- Project review, completion, and derivation: covered by Tasks 2, 3, 4, and 6
- UI refresh and responsive shell: covered by Tasks 5, 6, and 7

### Placeholder scan

- No red-flag markers remain
- Every task includes explicit files, commands, and code snippets

### Type consistency

- Shared setting shape is introduced once in `packages/domain/src/schemas.ts` and reused in API and web
- `ValidationIssue` is widened once in `packages/server/src/validation-service.ts` and then reused through API and web
- Web route paths match the route recommendations in the approved spec
