# Worldbuilding Tool Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a local-first worldbuilding web app that stores projects on disk, edits structured `rule` / `geography` / `civilization` modules, and supports manual LLM completion, review, and derivation.

**Architecture:** Use an npm-workspace TypeScript monorepo. Keep canonical project data as JSON files on disk, build runtime indexes in the backend, expose a Fastify API for project/module/AI actions, and implement a React workspace UI with a three-panel editor that consumes normalized backend responses.

**Tech Stack:** TypeScript, npm workspaces, React, Vite, Fastify, Zod, Vitest, React Testing Library, Playwright

---

## File Structure

### Root files

- Create: `package.json`
- Create: `.gitignore`
- Create: `tsconfig.base.json`

### Shared packages

- Create: `packages/domain/package.json`
- Create: `packages/domain/tsconfig.json`
- Create: `packages/domain/src/index.ts`
- Create: `packages/domain/src/schemas.ts`
- Create: `packages/domain/src/__tests__/schemas.spec.ts`
- Create: `packages/server/package.json`
- Create: `packages/server/tsconfig.json`
- Create: `packages/server/src/index.ts`
- Create: `packages/server/src/project-service.ts`
- Create: `packages/server/src/module-repository.ts`
- Create: `packages/server/src/index-service.ts`
- Create: `packages/server/src/validation-service.ts`
- Create: `packages/server/src/__tests__/project-service.spec.ts`
- Create: `packages/server/src/__tests__/validation-service.spec.ts`
- Create: `packages/llm/package.json`
- Create: `packages/llm/tsconfig.json`
- Create: `packages/llm/src/index.ts`
- Create: `packages/llm/src/contracts.ts`
- Create: `packages/llm/src/provider-registry.ts`
- Create: `packages/llm/src/providers/openai-adapter.ts`
- Create: `packages/llm/src/providers/openrouter-adapter.ts`
- Create: `packages/llm/src/providers/ollama-adapter.ts`
- Create: `packages/llm/src/providers/fake-adapter.ts`
- Create: `packages/llm/src/__tests__/provider-registry.spec.ts`

### API app

- Create: `apps/api/package.json`
- Create: `apps/api/tsconfig.json`
- Create: `apps/api/src/app.ts`
- Create: `apps/api/src/server.ts`
- Create: `apps/api/src/config.ts`
- Create: `apps/api/src/routes/projects.ts`
- Create: `apps/api/src/routes/modules.ts`
- Create: `apps/api/src/routes/ai.ts`
- Create: `apps/api/src/__tests__/app.spec.ts`

### Web app

- Create: `apps/web/package.json`
- Create: `apps/web/tsconfig.json`
- Create: `apps/web/vite.config.ts`
- Create: `apps/web/src/main.tsx`
- Create: `apps/web/src/app.tsx`
- Create: `apps/web/src/styles.css`
- Create: `apps/web/src/lib/api-client.ts`
- Create: `apps/web/src/pages/project-list-page.tsx`
- Create: `apps/web/src/pages/workspace-page.tsx`
- Create: `apps/web/src/pages/settings-page.tsx`
- Create: `apps/web/src/components/project-create-form.tsx`
- Create: `apps/web/src/components/module-tree.tsx`
- Create: `apps/web/src/components/module-editor.tsx`
- Create: `apps/web/src/components/intelligent-panel.tsx`
- Create: `apps/web/src/components/issue-list.tsx`
- Create: `apps/web/src/components/suggestion-list.tsx`
- Create: `apps/web/src/__tests__/project-list-page.spec.tsx`
- Create: `apps/web/src/__tests__/workspace-page.spec.tsx`

### End-to-end and docs

- Create: `tests/e2e/worldbuilding.spec.ts`
- Create: `playwright.config.ts`
- Create: `README.md`

## Task 1: Bootstrap the Monorepo and Shared Schemas

**Files:**
- Create: `package.json`
- Create: `.gitignore`
- Create: `tsconfig.base.json`
- Create: `packages/domain/package.json`
- Create: `packages/domain/tsconfig.json`
- Create: `packages/domain/src/index.ts`
- Create: `packages/domain/src/schemas.ts`
- Test: `packages/domain/src/__tests__/schemas.spec.ts`

- [ ] **Step 1: Write the failing schema tests and the minimum workspace scaffolding**

```json
{
  "name": "worldcreator",
  "private": true,
  "workspaces": ["apps/*", "packages/*"],
  "scripts": {
    "build": "npm run build --workspaces --if-present",
    "dev": "npm run dev --workspace @world/api & npm run dev --workspace @world/web",
    "test": "npm run test --workspaces --if-present",
    "typecheck": "npm run typecheck --workspaces --if-present"
  }
}
```

```gitignore
node_modules/
dist/
.vite/
playwright-report/
test-results/
.env
.env.local
```

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "ESNext",
    "moduleResolution": "Bundler",
    "strict": true,
    "esModuleInterop": true,
    "forceConsistentCasingInFileNames": true,
    "skipLibCheck": true,
    "resolveJsonModule": true,
    "types": ["node"]
  }
}
```

```json
{
  "name": "@world/domain",
  "version": "0.0.1",
  "private": true,
  "type": "module",
  "main": "src/index.ts",
  "scripts": {
    "test": "vitest run",
    "typecheck": "tsc -p tsconfig.json --noEmit"
  },
  "dependencies": {
    "zod": "^3.25.0"
  },
  "devDependencies": {
    "typescript": "^5.6.3",
    "vitest": "^2.1.1"
  }
}
```

```json
{
  "extends": "../../tsconfig.base.json",
  "compilerOptions": {
    "outDir": "dist"
  },
  "include": ["src/**/*.ts"]
}
```

```ts
import { describe, expect, it } from "vitest";
import { moduleSchema, projectManifestSchema, type WorldModule } from "../index";

describe("projectManifestSchema", () => {
  it("accepts a valid project manifest", () => {
    const manifest = projectManifestSchema.parse({
      id: "proj-skyfall",
      title: "Skyfall",
      summary: "A windswept archipelago ruled by ritual law.",
      default_language: "zh-CN",
      schema_version: 1,
      created_at: "2026-04-05T00:00:00.000Z",
      updated_at: "2026-04-05T00:00:00.000Z"
    });

    expect(manifest.title).toBe("Skyfall");
  });

  it("accepts a valid civilization module", () => {
    const module = moduleSchema.parse({
      id: "civ-cloudcourt",
      type: "civilization",
      title: "Cloud Court",
      summary: "A ritual monarchy living above permanent storms.",
      parent_id: null,
      tags: ["ritual", "storm"],
      references: ["rule-storm-oath"],
      constraints: ["Must obey the Storm Oath"],
      status: "draft",
      content: "The Cloud Court trades weather predictions for tribute.",
      source: { kind: "user", created_at: "2026-04-05T00:00:00.000Z" }
    } satisfies WorldModule);

    expect(module.type).toBe("civilization");
  });

  it("rejects unknown module types", () => {
    expect(() =>
      moduleSchema.parse({
        id: "m-1",
        type: "character",
        title: "Bad Type",
        summary: "Should fail.",
        parent_id: null,
        tags: [],
        references: [],
        constraints: [],
        status: "draft",
        content: "Invalid.",
        source: { kind: "user", created_at: "2026-04-05T00:00:00.000Z" }
      })
    ).toThrowError(/Invalid enum value/);
  });
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run:

```bash
npm install
npm run test --workspace @world/domain -- schemas.spec.ts
```

Expected: FAIL with missing `moduleSchema` / `projectManifestSchema` exports.

- [ ] **Step 3: Write the minimal schema implementation**

```ts
import { z } from "zod";

export const moduleTypeSchema = z.enum([
  "rule",
  "geography",
  "civilization",
  "derived-faction",
  "derived-character",
  "derived-event"
]);

export const moduleStatusSchema = z.enum(["draft", "stable", "conflicted"]);

export const moduleSourceSchema = z.object({
  kind: z.enum(["user", "llm", "derived"]),
  provider: z.string().optional(),
  model: z.string().optional(),
  created_at: z.string().datetime()
});

export const projectManifestSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  summary: z.string().default(""),
  default_language: z.string().min(1),
  schema_version: z.number().int().positive(),
  created_at: z.string().datetime(),
  updated_at: z.string().datetime()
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
  source: moduleSourceSchema
});

export type ProjectManifest = z.infer<typeof projectManifestSchema>;
export type WorldModule = z.infer<typeof moduleSchema>;
```

```ts
export * from "./schemas";
```

- [ ] **Step 4: Run the tests and typecheck to verify they pass**

Run:

```bash
npm run test --workspace @world/domain -- schemas.spec.ts
npm run typecheck --workspace @world/domain
```

Expected:

```text
Test Files  1 passed
Tests       3 passed
```

- [ ] **Step 5: Commit**

```bash
git add package.json .gitignore tsconfig.base.json packages/domain
git commit -m "chore: bootstrap monorepo schemas"
```

## Task 2: Implement Project Creation and Module File Persistence

**Files:**
- Create: `packages/server/package.json`
- Create: `packages/server/tsconfig.json`
- Create: `packages/server/src/index.ts`
- Create: `packages/server/src/project-service.ts`
- Create: `packages/server/src/module-repository.ts`
- Test: `packages/server/src/__tests__/project-service.spec.ts`

- [ ] **Step 1: Write the failing repository tests**

```json
{
  "name": "@world/server",
  "version": "0.0.1",
  "private": true,
  "type": "module",
  "main": "src/index.ts",
  "scripts": {
    "test": "vitest run",
    "typecheck": "tsc -p tsconfig.json --noEmit"
  },
  "dependencies": {
    "@world/domain": "0.0.1"
  },
  "devDependencies": {
    "typescript": "^5.6.3",
    "vitest": "^2.1.1"
  }
}
```

```json
{
  "extends": "../../tsconfig.base.json",
  "compilerOptions": {
    "outDir": "dist",
    "baseUrl": ".",
    "paths": {
      "@world/domain": ["../domain/src/index.ts"]
    }
  },
  "include": ["src/**/*.ts"]
}
```

```ts
import { mkdtemp, readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { createProject, getModulePath, listProjects, saveModule } from "../index";

describe("project service", () => {
  const roots: string[] = [];

  afterEach(async () => {
    const { rm } = await import("node:fs/promises");
    await Promise.all(roots.map((root) => rm(root, { recursive: true, force: true })));
  });

  it("creates a project with the expected directories", async () => {
    const dataRoot = await mkdtemp(path.join(tmpdir(), "worldcreator-"));
    roots.push(dataRoot);
    const project = await createProject(dataRoot, {
      title: "Skyfall",
      summary: "Storm-wrapped islands",
      default_language: "zh-CN"
    });
    const manifest = JSON.parse(await readFile(path.join(project.root_dir, "project.json"), "utf8"));
    expect(manifest.title).toBe("Skyfall");
    expect(project.root_dir).toContain("skyfall");
  });

  it("saves a rule module under the rules folder", async () => {
    const dataRoot = await mkdtemp(path.join(tmpdir(), "worldcreator-"));
    roots.push(dataRoot);
    const project = await createProject(dataRoot, {
      title: "Skyfall",
      summary: "Storm-wrapped islands",
      default_language: "zh-CN"
    });

    await saveModule(project.root_dir, {
      id: "rule-storm-oath",
      type: "rule",
      title: "Storm Oath",
      summary: "No ruler may speak during lightning.",
      parent_id: null,
      tags: ["ritual"],
      references: [],
      constraints: ["Applies to all royal ceremonies"],
      status: "draft",
      content: "Breaking the oath causes the airships to fail.",
      source: { kind: "user", created_at: new Date().toISOString() }
    });

    const savedPath = getModulePath(project.root_dir, "rule", "rule-storm-oath");
    const savedModule = JSON.parse(await readFile(savedPath, "utf8"));
    expect(savedModule.title).toBe("Storm Oath");
  });

  it("lists existing projects from the data root", async () => {
    const dataRoot = await mkdtemp(path.join(tmpdir(), "worldcreator-"));
    roots.push(dataRoot);
    await createProject(dataRoot, {
      title: "Skyfall",
      summary: "Storm-wrapped islands",
      default_language: "zh-CN"
    });
    const projects = await listProjects(dataRoot);
    expect(projects).toHaveLength(1);
    expect(projects[0]?.title).toBe("Skyfall");
  });
});
```

- [ ] **Step 2: Run the tests to verify they fail**

Run:

```bash
npm run test --workspace @world/server -- project-service.spec.ts
```

Expected: FAIL with missing exports for `createProject`, `saveModule`, `listProjects`, or `getModulePath`.

- [ ] **Step 3: Implement project creation and module persistence**

```ts
import { mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { moduleSchema, projectManifestSchema, type ProjectManifest, type WorldModule } from "@world/domain";

export type CreateProjectInput = {
  title: string;
  summary: string;
  default_language: string;
};

const folderByType: Record<WorldModule["type"], string> = {
  rule: "modules/rules",
  geography: "modules/geography",
  civilization: "modules/civilizations",
  "derived-faction": "derived/factions",
  "derived-character": "derived/characters",
  "derived-event": "derived/events"
};

export async function createProject(dataRoot: string, input: CreateProjectInput) {
  const id = slugify(input.title);
  const now = new Date().toISOString();
  const root_dir = path.join(dataRoot, id);

  for (const directory of [
    "modules/rules",
    "modules/geography",
    "modules/civilizations",
    "derived/factions",
    "derived/characters",
    "derived/events",
    "indexes",
    "assets"
  ]) {
    await mkdir(path.join(root_dir, directory), { recursive: true });
  }

  const manifest = projectManifestSchema.parse({
    id,
    title: input.title,
    summary: input.summary,
    default_language: input.default_language,
    schema_version: 1,
    created_at: now,
    updated_at: now
  });

  await writeFile(path.join(root_dir, "project.json"), JSON.stringify(manifest, null, 2), "utf8");
  return { ...manifest, root_dir };
}

export async function listProjects(dataRoot: string): Promise<ProjectManifest[]> {
  const entries = await readdir(dataRoot, { withFileTypes: true });
  const manifests = await Promise.all(
    entries
      .filter((entry) => entry.isDirectory())
      .map(async (entry) => {
        const raw = await readFile(path.join(dataRoot, entry.name, "project.json"), "utf8");
        return projectManifestSchema.parse(JSON.parse(raw));
      })
  );
  return manifests.sort((a, b) => b.updated_at.localeCompare(a.updated_at));
}

export function getModulePath(projectRoot: string, type: WorldModule["type"], id: string) {
  return path.join(projectRoot, folderByType[type], `${id}.json`);
}

export async function saveModule(projectRoot: string, input: WorldModule) {
  const module = moduleSchema.parse(input);
  const filePath = getModulePath(projectRoot, module.type, module.id);
  await writeFile(filePath, JSON.stringify(module, null, 2), "utf8");
  return module;
}

export async function listModules(projectRoot: string) {
  const groups = await Promise.all(
    Object.values(folderByType).map(async (folder) => {
      const dir = path.join(projectRoot, folder);
      const entries = await readdir(dir, { withFileTypes: true });
      return Promise.all(
        entries
          .filter((entry) => entry.isFile())
          .map(async (entry) =>
            moduleSchema.parse(JSON.parse(await readFile(path.join(dir, entry.name), "utf8")))
          )
      );
    })
  );
  return groups.flat();
}

function slugify(value: string) {
  return value.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
}
```

```ts
export * from "./project-service";
export * from "./module-repository";
```

- [ ] **Step 4: Run the tests and typecheck**

Run:

```bash
npm run test --workspace @world/server -- project-service.spec.ts
npm run typecheck --workspace @world/server
```

Expected:

```text
Test Files  1 passed
Tests       3 passed
```

- [ ] **Step 5: Commit**

```bash
git add packages/server
git commit -m "feat: add project and module persistence"
```

## Task 3: Build Runtime Indexing and Deterministic Validation

**Files:**
- Create: `packages/server/src/index-service.ts`
- Create: `packages/server/src/validation-service.ts`
- Modify: `packages/server/src/index.ts`
- Test: `packages/server/src/__tests__/validation-service.spec.ts`

- [ ] **Step 1: Write the failing index and validation tests**

```ts
import { describe, expect, it } from "vitest";
import { buildProjectIndex, validateModules } from "../index";

const base = {
  summary: "",
  tags: [],
  constraints: [],
  content: "",
  status: "draft" as const,
  source: { kind: "user" as const, created_at: "2026-04-05T00:00:00.000Z" }
};

describe("buildProjectIndex", () => {
  it("groups modules by parent-child relationships", () => {
    const index = buildProjectIndex([
      { ...base, id: "geo-isles", type: "geography", title: "The Isles", parent_id: null, references: [] },
      { ...base, id: "civ-cloudcourt", type: "civilization", title: "Cloud Court", parent_id: "geo-isles", references: [] }
    ]);

    expect(index.root_ids).toEqual(["geo-isles"]);
    expect(index.children_by_parent["geo-isles"]).toEqual(["civ-cloudcourt"]);
  });
});

describe("validateModules", () => {
  it("reports broken references", () => {
    const issues = validateModules([
      { ...base, id: "civ-cloudcourt", type: "civilization", title: "Cloud Court", parent_id: null, references: ["rule-missing"] }
    ]);

    expect(issues).toEqual([
      expect.objectContaining({ severity: "error", module_id: "civ-cloudcourt", code: "missing_reference" })
    ]);
  });

  it("reports invalid parents", () => {
    const issues = validateModules([
      { ...base, id: "civ-cloudcourt", type: "civilization", title: "Cloud Court", parent_id: "geo-unknown", references: [] }
    ]);

    expect(issues).toEqual([
      expect.objectContaining({ severity: "error", module_id: "civ-cloudcourt", code: "invalid_parent" })
    ]);
  });
});
```

- [ ] **Step 2: Run the tests to verify they fail**

Run:

```bash
npm run test --workspace @world/server -- validation-service.spec.ts
```

Expected: FAIL with missing exports for `buildProjectIndex` and `validateModules`.

- [ ] **Step 3: Implement indexing and validation**

```ts
import type { WorldModule } from "@world/domain";

export type ProjectIndex = {
  by_id: Record<string, WorldModule>;
  root_ids: string[];
  children_by_parent: Record<string, string[]>;
  inbound_references: Record<string, string[]>;
};

export function buildProjectIndex(modules: WorldModule[]): ProjectIndex {
  const by_id: Record<string, WorldModule> = {};
  const children_by_parent: Record<string, string[]> = {};
  const inbound_references: Record<string, string[]> = {};
  const root_ids: string[] = [];

  for (const module of modules) {
    by_id[module.id] = module;
    if (module.parent_id === null) {
      root_ids.push(module.id);
    } else {
      children_by_parent[module.parent_id] ??= [];
      children_by_parent[module.parent_id].push(module.id);
    }

    for (const reference of module.references) {
      inbound_references[reference] ??= [];
      inbound_references[reference].push(module.id);
    }
  }

  return { by_id, root_ids, children_by_parent, inbound_references };
}
```

```ts
import type { WorldModule } from "@world/domain";
import { buildProjectIndex } from "./index-service";

export type ValidationIssue = {
  severity: "error" | "warning" | "suggestion";
  code: string;
  module_id: string;
  field?: string;
  message: string;
};

export function validateModules(modules: WorldModule[]): ValidationIssue[] {
  const index = buildProjectIndex(modules);
  const issues: ValidationIssue[] = [];

  for (const module of modules) {
    if (module.parent_id !== null && !index.by_id[module.parent_id]) {
      issues.push({
        severity: "error",
        code: "invalid_parent",
        module_id: module.id,
        field: "parent_id",
        message: `Parent ${module.parent_id} does not exist.`
      });
    }

    for (const reference of module.references) {
      if (!index.by_id[reference]) {
        issues.push({
          severity: "error",
          code: "missing_reference",
          module_id: module.id,
          field: "references",
          message: `Reference ${reference} does not exist.`
        });
      }
    }
  }

  return issues;
}
```

```ts
export * from "./project-service";
export * from "./module-repository";
export * from "./index-service";
export * from "./validation-service";
```

- [ ] **Step 4: Run the tests**

Run:

```bash
npm run test --workspace @world/server -- validation-service.spec.ts
npm run typecheck --workspace @world/server
```

Expected:

```text
Test Files  1 passed
Tests       3 passed
```

- [ ] **Step 5: Commit**

```bash
git add packages/server/src/index-service.ts packages/server/src/validation-service.ts packages/server/src/index.ts packages/server/src/__tests__/validation-service.spec.ts
git commit -m "feat: add runtime indexing and validation"
```

## Task 4: Expose Project and Module APIs with Fastify

**Files:**
- Create: `apps/api/package.json`
- Create: `apps/api/tsconfig.json`
- Create: `apps/api/src/app.ts`
- Create: `apps/api/src/server.ts`
- Create: `apps/api/src/config.ts`
- Create: `apps/api/src/routes/projects.ts`
- Create: `apps/api/src/routes/modules.ts`
- Test: `apps/api/src/__tests__/app.spec.ts`

- [ ] **Step 1: Write the failing API tests and API package scaffolding**

```json
{
  "name": "@world/api",
  "version": "0.0.1",
  "private": true,
  "type": "module",
  "scripts": {
    "dev": "tsx watch src/server.ts",
    "test": "vitest run",
    "typecheck": "tsc -p tsconfig.json --noEmit"
  },
  "dependencies": {
    "@world/domain": "0.0.1",
    "@world/server": "0.0.1",
    "fastify": "^5.0.0"
  },
  "devDependencies": {
    "tsx": "^4.19.1",
    "typescript": "^5.6.3",
    "vitest": "^2.1.1"
  }
}
```

```json
{
  "extends": "../../tsconfig.base.json",
  "compilerOptions": {
    "outDir": "dist",
    "baseUrl": ".",
    "paths": {
      "@world/domain": ["../../packages/domain/src/index.ts"],
      "@world/server": ["../../packages/server/src/index.ts"]
    }
  },
  "include": ["src/**/*.ts"]
}
```

```ts
import { afterEach, describe, expect, it } from "vitest";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { buildApp } from "../app";

describe("api app", () => {
  const roots: string[] = [];

  afterEach(async () => {
    await Promise.all(roots.map((root) => rm(root, { recursive: true, force: true })));
  });

  it("creates and lists projects", async () => {
    const dataRoot = await mkdtemp(path.join(tmpdir(), "world-api-"));
    roots.push(dataRoot);
    const app = buildApp({ data_root: dataRoot });

    const create = await app.inject({
      method: "POST",
      url: "/api/projects",
      payload: { title: "Skyfall", summary: "Storm-wrapped islands", default_language: "zh-CN" }
    });

    expect(create.statusCode).toBe(201);

    const list = await app.inject({ method: "GET", url: "/api/projects" });
    expect(list.statusCode).toBe(200);
    expect(list.json()).toEqual([expect.objectContaining({ title: "Skyfall" })]);
  });

  it("creates and lists modules for a project", async () => {
    const dataRoot = await mkdtemp(path.join(tmpdir(), "world-api-"));
    roots.push(dataRoot);
    const app = buildApp({ data_root: dataRoot });

    const project = await app.inject({
      method: "POST",
      url: "/api/projects",
      payload: { title: "Skyfall", summary: "Storm-wrapped islands", default_language: "zh-CN" }
    });

    const createdProject = project.json();

    const save = await app.inject({
      method: "POST",
      url: `/api/projects/${createdProject.id}/modules`,
      payload: {
        id: "rule-storm-oath",
        type: "rule",
        title: "Storm Oath",
        summary: "No ruler may speak during lightning.",
        parent_id: null,
        tags: [],
        references: [],
        constraints: [],
        status: "draft",
        content: "Breaking the oath strands the fleet.",
        source: { kind: "user", created_at: "2026-04-05T00:00:00.000Z" }
      }
    });

    expect(save.statusCode).toBe(201);

    const list = await app.inject({
      method: "GET",
      url: `/api/projects/${createdProject.id}/modules`
    });

    expect(list.json()).toEqual([expect.objectContaining({ id: "rule-storm-oath" })]);
  });
});
```

- [ ] **Step 2: Run the API tests to verify they fail**

Run:

```bash
npm run test --workspace @world/api -- app.spec.ts
```

Expected: FAIL with missing `buildApp` export or missing `/api/projects` routes.

- [ ] **Step 3: Implement the Fastify app and routes**

```ts
export type AppConfig = {
  data_root: string;
};
```

```ts
import type { FastifyInstance } from "fastify";
import { createProject, listProjects } from "@world/server";
import type { AppConfig } from "../config";

export async function registerProjectRoutes(app: FastifyInstance, config: AppConfig) {
  app.get("/api/projects", async () => listProjects(config.data_root));

  app.post("/api/projects", async (request, reply) => {
    const payload = request.body as {
      title: string;
      summary: string;
      default_language: string;
    };
    const project = await createProject(config.data_root, payload);
    return reply.code(201).send(project);
  });
}
```

```ts
import path from "node:path";
import type { FastifyInstance } from "fastify";
import { listModules, saveModule } from "@world/server";
import type { AppConfig } from "../config";

export async function registerModuleRoutes(app: FastifyInstance, config: AppConfig) {
  app.get("/api/projects/:projectId/modules", async (request) => {
    const { projectId } = request.params as { projectId: string };
    return listModules(path.join(config.data_root, projectId));
  });

  app.post("/api/projects/:projectId/modules", async (request, reply) => {
    const { projectId } = request.params as { projectId: string };
    const rootDir = path.join(config.data_root, projectId);
    const module = await saveModule(rootDir, request.body as never);
    return reply.code(201).send(module);
  });
}
```

```ts
import Fastify from "fastify";
import type { AppConfig } from "./config";
import { registerProjectRoutes } from "./routes/projects";
import { registerModuleRoutes } from "./routes/modules";

export function buildApp(config: AppConfig) {
  const app = Fastify({ logger: false });
  app.register(registerProjectRoutes, config);
  app.register(registerModuleRoutes, config);
  return app;
}
```

```ts
import path from "node:path";
import { buildApp } from "./app";

const data_root = path.resolve(process.cwd(), "data");
const app = buildApp({ data_root });

app.listen({ port: 3001, host: "127.0.0.1" }).catch((error) => {
  app.log.error(error);
  process.exit(1);
});
```

- [ ] **Step 4: Run the tests and typecheck**

Run:

```bash
npm run test --workspace @world/api -- app.spec.ts
npm run typecheck --workspace @world/api
```

Expected:

```text
Test Files  1 passed
Tests       2 passed
```

- [ ] **Step 5: Commit**

```bash
git add apps/api
git commit -m "feat: add project and module api routes"
```

## Task 5: Build the Project List UI

**Files:**
- Create: `apps/web/package.json`
- Create: `apps/web/tsconfig.json`
- Create: `apps/web/vite.config.ts`
- Create: `apps/web/src/main.tsx`
- Create: `apps/web/src/app.tsx`
- Create: `apps/web/src/styles.css`
- Create: `apps/web/src/lib/api-client.ts`
- Create: `apps/web/src/pages/project-list-page.tsx`
- Create: `apps/web/src/components/project-create-form.tsx`
- Test: `apps/web/src/__tests__/project-list-page.spec.tsx`

- [ ] **Step 1: Write the failing project list page test and web package scaffolding**

```json
{
  "name": "@world/web",
  "version": "0.0.1",
  "private": true,
  "type": "module",
  "scripts": {
    "dev": "vite",
    "build": "vite build",
    "test": "vitest run",
    "typecheck": "tsc -p tsconfig.json --noEmit"
  },
  "dependencies": {
    "react": "^18.3.1",
    "react-dom": "^18.3.1",
    "react-router-dom": "^6.28.0"
  },
  "devDependencies": {
    "@testing-library/react": "^16.0.1",
    "@types/react": "^18.3.12",
    "@types/react-dom": "^18.3.1",
    "@vitejs/plugin-react": "^4.3.3",
    "jsdom": "^25.0.1",
    "typescript": "^5.6.3",
    "vite": "^5.4.10",
    "vitest": "^2.1.1"
  }
}
```

```json
{
  "extends": "../../tsconfig.base.json",
  "compilerOptions": {
    "jsx": "react-jsx"
  },
  "include": ["src/**/*.ts", "src/**/*.tsx", "vite.config.ts"]
}
```

```ts
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173
  },
  test: {
    environment: "jsdom"
  }
});
```

```tsx
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { ProjectListPage } from "../pages/project-list-page";

describe("ProjectListPage", () => {
  it("renders projects and creates a new one", async () => {
    const api = {
      listProjects: vi.fn().mockResolvedValue([
        {
          id: "skyfall",
          title: "Skyfall",
          summary: "Storm-wrapped islands",
          updated_at: "2026-04-05T00:00:00.000Z"
        }
      ]),
      createProject: vi.fn().mockResolvedValue({
        id: "sunken-court",
        title: "Sunken Court",
        summary: "A drowned legal empire",
        updated_at: "2026-04-05T00:00:00.000Z"
      })
    };

    render(<ProjectListPage api={api as never} />);

    expect(await screen.findByText("Skyfall")).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText("Project Title"), {
      target: { value: "Sunken Court" }
    });
    fireEvent.change(screen.getByLabelText("Summary"), {
      target: { value: "A drowned legal empire" }
    });
    fireEvent.click(screen.getByRole("button", { name: "Create Project" }));

    await waitFor(() =>
      expect(api.createProject).toHaveBeenCalledWith({
        title: "Sunken Court",
        summary: "A drowned legal empire",
        default_language: "zh-CN"
      })
    );
  });
});
```

- [ ] **Step 2: Run the web test to verify it fails**

Run:

```bash
npm run test --workspace @world/web -- project-list-page.spec.tsx
```

Expected: FAIL with missing `ProjectListPage`.

- [ ] **Step 3: Implement the project list UI**

```ts
export type ProjectSummary = {
  id: string;
  title: string;
  summary: string;
  updated_at: string;
};

export type ApiClient = {
  listProjects(): Promise<ProjectSummary[]>;
  createProject(input: {
    title: string;
    summary: string;
    default_language: string;
  }): Promise<ProjectSummary>;
  listModules(projectId: string): Promise<any[]>;
  saveModule(projectId: string, module: any): Promise<void>;
  reviewProject(projectId: string): Promise<any[]>;
  completeModule(projectId: string, moduleId: string): Promise<any>;
  deriveModule(projectId: string, moduleId: string): Promise<any>;
};

export function createApiClient(baseUrl = "http://127.0.0.1:3001"): ApiClient {
  return {
    async listProjects() {
      const response = await fetch(`${baseUrl}/api/projects`);
      return response.json();
    },
    async createProject(input) {
      const response = await fetch(`${baseUrl}/api/projects`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(input)
      });
      return response.json();
    },
    async listModules(projectId) {
      const response = await fetch(`${baseUrl}/api/projects/${projectId}/modules`);
      return response.json();
    },
    async saveModule(projectId, module) {
      await fetch(`${baseUrl}/api/projects/${projectId}/modules`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(module)
      });
    },
    async reviewProject(projectId) {
      const response = await fetch(`${baseUrl}/api/projects/${projectId}/review`, {
        method: "POST"
      });
      return response.json();
    },
    async completeModule(projectId, moduleId) {
      const response = await fetch(
        `${baseUrl}/api/projects/${projectId}/ai/complete/${moduleId}`,
        { method: "POST" }
      );
      return response.json();
    },
    async deriveModule(projectId, moduleId) {
      const response = await fetch(
        `${baseUrl}/api/projects/${projectId}/ai/derive/${moduleId}`,
        { method: "POST" }
      );
      return response.json();
    }
  };
}
```

```tsx
import { useState } from "react";

export function ProjectCreateForm({
  onCreate
}: {
  onCreate(input: { title: string; summary: string; default_language: string }): Promise<void>;
}) {
  const [title, setTitle] = useState("");
  const [summary, setSummary] = useState("");

  return (
    <form
      onSubmit={async (event) => {
        event.preventDefault();
        await onCreate({ title, summary, default_language: "zh-CN" });
        setTitle("");
        setSummary("");
      }}
    >
      <label>
        Project Title
        <input value={title} onChange={(event) => setTitle(event.target.value)} />
      </label>
      <label>
        Summary
        <textarea value={summary} onChange={(event) => setSummary(event.target.value)} />
      </label>
      <button type="submit">Create Project</button>
    </form>
  );
}
```

```tsx
import { useEffect, useState } from "react";
import type { ApiClient, ProjectSummary } from "../lib/api-client";
import { ProjectCreateForm } from "../components/project-create-form";

export function ProjectListPage({ api }: { api: ApiClient }) {
  const [projects, setProjects] = useState<ProjectSummary[]>([]);

  useEffect(() => {
    api.listProjects().then(setProjects);
  }, [api]);

  return (
    <main>
      <h1>World Projects</h1>
      <ProjectCreateForm
        onCreate={async (input) => {
          const created = await api.createProject(input);
          setProjects((current) => [created, ...current]);
        }}
      />
      <ul>
        {projects.map((project) => (
          <li key={project.id}>
            <h2>{project.title}</h2>
            <p>{project.summary}</p>
          </li>
        ))}
      </ul>
    </main>
  );
}
```

```tsx
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { createApiClient } from "./lib/api-client";
import { ProjectListPage } from "./pages/project-list-page";

const api = createApiClient();

export function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<ProjectListPage api={api} />} />
      </Routes>
    </BrowserRouter>
  );
}
```

```tsx
import React from "react";
import ReactDOM from "react-dom/client";
import { App } from "./app";
import "./styles.css";

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
```

```css
body {
  margin: 0;
  font-family: "Segoe UI", sans-serif;
  background: #f5efe5;
  color: #1e1d1a;
}
```

- [ ] **Step 4: Run the tests and typecheck**

Run:

```bash
npm run test --workspace @world/web -- project-list-page.spec.tsx
npm run typecheck --workspace @world/web
```

Expected:

```text
Test Files  1 passed
Tests       1 passed
```

- [ ] **Step 5: Commit**

```bash
git add apps/web
git commit -m "feat: add project list workspace shell"
```

## Task 6: Build the Workspace Tree and Module Editor

**Files:**
- Create: `apps/web/src/pages/workspace-page.tsx`
- Create: `apps/web/src/components/module-tree.tsx`
- Create: `apps/web/src/components/module-editor.tsx`
- Modify: `apps/web/src/app.tsx`
- Test: `apps/web/src/__tests__/workspace-page.spec.tsx`

- [ ] **Step 1: Write the failing workspace interaction test**

```tsx
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { WorkspacePage } from "../pages/workspace-page";

describe("WorkspacePage", () => {
  it("loads modules, selects one, and saves edits", async () => {
    const api = {
      listModules: vi.fn().mockResolvedValue([
        {
          id: "rule-storm-oath",
          type: "rule",
          title: "Storm Oath",
          summary: "No ruler may speak during lightning.",
          parent_id: null,
          tags: ["ritual"],
          references: [],
          constraints: [],
          status: "draft",
          content: "Breaking the oath strands the fleet.",
          source: { kind: "user", created_at: "2026-04-05T00:00:00.000Z" }
        }
      ]),
      saveModule: vi.fn().mockResolvedValue(undefined),
      reviewProject: vi.fn().mockResolvedValue([]),
      completeModule: vi.fn().mockResolvedValue({ fieldSuggestions: [] }),
      deriveModule: vi.fn().mockResolvedValue({ derivedDrafts: [] })
    };

    render(<WorkspacePage api={api as never} projectId="skyfall" />);

    fireEvent.click(await screen.findByText("Storm Oath"));
    fireEvent.change(screen.getByLabelText("Title"), {
      target: { value: "Greater Storm Oath" }
    });
    fireEvent.click(screen.getByRole("button", { name: "Save Module" }));

    await waitFor(() =>
      expect(api.saveModule).toHaveBeenCalledWith(
        "skyfall",
        expect.objectContaining({
          id: "rule-storm-oath",
          title: "Greater Storm Oath"
        })
      )
    );
  });
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run:

```bash
npm run test --workspace @world/web -- workspace-page.spec.tsx
```

Expected: FAIL with missing `WorkspacePage`.

- [ ] **Step 3: Implement the workspace layout, tree, and editor**

```tsx
export function ModuleTree({
  modules,
  selectedId,
  onSelect
}: {
  modules: Array<{ id: string; title: string; type: string }>;
  selectedId: string | null;
  onSelect(id: string): void;
}) {
  return (
    <aside>
      <h2>Modules</h2>
      <ul>
        {modules.map((module) => (
          <li key={module.id}>
            <button
              type="button"
              aria-pressed={selectedId === module.id}
              onClick={() => onSelect(module.id)}
            >
              {module.title}
            </button>
          </li>
        ))}
      </ul>
    </aside>
  );
}
```

```tsx
import { useEffect, useState } from "react";

export function ModuleEditor({
  module,
  onSave
}: {
  module: any | null;
  onSave(module: any): Promise<void>;
}) {
  const [draft, setDraft] = useState<any | null>(module);

  useEffect(() => {
    setDraft(module);
  }, [module]);

  if (!draft) return <section>Select a module to edit.</section>;

  return (
    <section>
      <label>
        Title
        <input
          aria-label="Title"
          value={draft.title}
          onChange={(event) => setDraft({ ...draft, title: event.target.value })}
        />
      </label>
      <label>
        Summary
        <textarea
          aria-label="Summary"
          value={draft.summary}
          onChange={(event) => setDraft({ ...draft, summary: event.target.value })}
        />
      </label>
      <label>
        Content
        <textarea
          aria-label="Content"
          value={draft.content}
          onChange={(event) => setDraft({ ...draft, content: event.target.value })}
        />
      </label>
      <button type="button" onClick={() => onSave(draft)}>
        Save Module
      </button>
    </section>
  );
}
```

```tsx
import { useEffect, useMemo, useState } from "react";
import { ModuleTree } from "../components/module-tree";
import { ModuleEditor } from "../components/module-editor";

export function WorkspacePage({
  api,
  projectId
}: {
  api: any;
  projectId: string;
}) {
  const [modules, setModules] = useState<any[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  useEffect(() => {
    api.listModules(projectId).then((loaded: any[]) => {
      setModules(loaded);
      setSelectedId(loaded[0]?.id ?? null);
    });
  }, [api, projectId]);

  const selectedModule = useMemo(
    () => modules.find((module) => module.id === selectedId) ?? null,
    [modules, selectedId]
  );

  return (
    <main style={{ display: "grid", gridTemplateColumns: "240px 1fr 320px", gap: 16 }}>
      <ModuleTree modules={modules} selectedId={selectedId} onSelect={setSelectedId} />
      <ModuleEditor
        module={selectedModule}
        onSave={async (nextModule) => {
          await api.saveModule(projectId, nextModule);
          setModules((current) =>
            current.map((module) => (module.id === nextModule.id ? nextModule : module))
          );
        }}
      />
      <aside>Intelligent panel comes next.</aside>
    </main>
  );
}
```

- [ ] **Step 4: Run the workspace tests**

Run:

```bash
npm run test --workspace @world/web -- workspace-page.spec.tsx
npm run typecheck --workspace @world/web
```

Expected:

```text
Test Files  1 passed
Tests       1 passed
```

- [ ] **Step 5: Commit**

```bash
git add apps/web/src/pages/workspace-page.tsx apps/web/src/components/module-tree.tsx apps/web/src/components/module-editor.tsx apps/web/src/__tests__/workspace-page.spec.tsx
git commit -m "feat: add workspace tree and module editor"
```

## Task 7: Add Review Endpoints and Issue Surfacing

**Files:**
- Create: `apps/api/src/routes/ai.ts`
- Modify: `apps/api/src/app.ts`
- Create: `apps/web/src/components/issue-list.tsx`
- Modify: `apps/web/src/pages/workspace-page.tsx`
- Test: `apps/api/src/__tests__/app.spec.ts`

- [ ] **Step 1: Write the failing API review test**

```ts
it("reviews modules and returns validation issues", async () => {
  const dataRoot = await mkdtemp(path.join(tmpdir(), "world-api-"));
  roots.push(dataRoot);
  const app = buildApp({ data_root: dataRoot });

  await app.inject({
    method: "POST",
    url: "/api/projects",
    payload: { title: "Skyfall", summary: "Storm-wrapped islands", default_language: "zh-CN" }
  });

  await app.inject({
    method: "POST",
    url: "/api/projects/skyfall/modules",
    payload: {
      id: "civ-cloudcourt",
      type: "civilization",
      title: "Cloud Court",
      summary: "Aerial monarchy",
      parent_id: null,
      tags: [],
      references: ["rule-missing"],
      constraints: [],
      status: "draft",
      content: "The court survives above the storms.",
      source: { kind: "user", created_at: "2026-04-05T00:00:00.000Z" }
    }
  });

  const response = await app.inject({
    method: "POST",
    url: "/api/projects/skyfall/review"
  });

  expect(response.statusCode).toBe(200);
  expect(response.json()).toEqual([
    expect.objectContaining({ code: "missing_reference", module_id: "civ-cloudcourt" })
  ]);
});
```

- [ ] **Step 2: Run the tests to verify they fail**

Run:

```bash
npm run test --workspace @world/api -- app.spec.ts
```

Expected: FAIL with missing `/api/projects/:projectId/review` route.

- [ ] **Step 3: Implement review routes and issue list UI**

```ts
import path from "node:path";
import type { FastifyInstance } from "fastify";
import { listModules, validateModules } from "@world/server";
import type { AppConfig } from "../config";

export async function registerAiRoutes(app: FastifyInstance, config: AppConfig) {
  app.post("/api/projects/:projectId/review", async (request) => {
    const { projectId } = request.params as { projectId: string };
    const projectRoot = path.join(config.data_root, projectId);
    const modules = await listModules(projectRoot);
    return validateModules(modules);
  });
}
```

```ts
import Fastify from "fastify";
import type { AppConfig } from "./config";
import { registerProjectRoutes } from "./routes/projects";
import { registerModuleRoutes } from "./routes/modules";
import { registerAiRoutes } from "./routes/ai";

export function buildApp(config: AppConfig) {
  const app = Fastify({ logger: false });
  app.register(registerProjectRoutes, config);
  app.register(registerModuleRoutes, config);
  app.register(registerAiRoutes, config);
  return app;
}
```

```tsx
export function IssueList({
  issues,
  onSelect
}: {
  issues: Array<{
    code: string;
    message: string;
    module_id: string;
    severity: "error" | "warning" | "suggestion";
  }>;
  onSelect(issue: any): void;
}) {
  return (
    <section>
      <h2>Review Issues</h2>
      <ul>
        {issues.map((issue) => (
          <li key={`${issue.module_id}-${issue.code}`}>
            <button type="button" onClick={() => onSelect(issue)}>
              [{issue.severity}] {issue.message}
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
```

```tsx
const [issues, setIssues] = useState<any[]>([]);

<aside>
  <button type="button" onClick={() => api.reviewProject(projectId).then(setIssues)}>
    Run Review
  </button>
  <IssueList
    issues={issues}
    onSelect={(issue) => {
      setSelectedId(issue.module_id);
    }}
  />
</aside>
```

- [ ] **Step 4: Run the tests**

Run:

```bash
npm run test --workspace @world/api -- app.spec.ts
npm run typecheck --workspace @world/api
npm run typecheck --workspace @world/web
```

Expected: API review test passes and both typechecks exit with code `0`.

- [ ] **Step 5: Commit**

```bash
git add apps/api/src/routes/ai.ts apps/api/src/app.ts apps/api/src/__tests__/app.spec.ts apps/web/src/components/issue-list.tsx apps/web/src/pages/workspace-page.tsx
git commit -m "feat: add review workflow and issue surfacing"
```

## Task 8: Add Provider Abstraction and AI Completion / Derivation

**Files:**
- Create: `packages/llm/package.json`
- Create: `packages/llm/tsconfig.json`
- Create: `packages/llm/src/contracts.ts`
- Create: `packages/llm/src/provider-registry.ts`
- Create: `packages/llm/src/providers/fake-adapter.ts`
- Create: `packages/llm/src/providers/openai-adapter.ts`
- Create: `packages/llm/src/providers/openrouter-adapter.ts`
- Create: `packages/llm/src/providers/ollama-adapter.ts`
- Create: `packages/llm/src/__tests__/provider-registry.spec.ts`
- Modify: `apps/api/src/routes/ai.ts`
- Create: `apps/web/src/components/intelligent-panel.tsx`
- Create: `apps/web/src/components/suggestion-list.tsx`
- Modify: `apps/web/src/pages/workspace-page.tsx`

- [ ] **Step 1: Write the failing provider and AI action tests**

```json
{
  "name": "@world/llm",
  "version": "0.0.1",
  "private": true,
  "type": "module",
  "main": "src/index.ts",
  "scripts": {
    "test": "vitest run",
    "typecheck": "tsc -p tsconfig.json --noEmit"
  },
  "dependencies": {
    "@world/domain": "0.0.1"
  },
  "devDependencies": {
    "typescript": "^5.6.3",
    "vitest": "^2.1.1"
  }
}
```

```json
{
  "extends": "../../tsconfig.base.json",
  "compilerOptions": {
    "outDir": "dist",
    "baseUrl": ".",
    "paths": {
      "@world/domain": ["../domain/src/index.ts"]
    }
  },
  "include": ["src/**/*.ts"]
}
```

```ts
import { describe, expect, it } from "vitest";
import { createProviderRegistry } from "../provider-registry";
import { fakeAdapter } from "../providers/fake-adapter";

describe("provider registry", () => {
  it("normalizes completion responses", async () => {
    const registry = createProviderRegistry({ fake: fakeAdapter });
    const response = await registry.completeModule("fake", {
      module: { id: "rule-storm-oath", type: "rule", title: "Storm Oath" }
    });

    expect(response.fieldSuggestions).toEqual([
      expect.objectContaining({ field: "summary" })
    ]);
  });
});
```

```ts
it("completes a module with normalized ai output", async () => {
  const dataRoot = await mkdtemp(path.join(tmpdir(), "world-api-"));
  roots.push(dataRoot);
  const app = buildApp({ data_root: dataRoot });

  await app.inject({
    method: "POST",
    url: "/api/projects",
    payload: { title: "Skyfall", summary: "Storm-wrapped islands", default_language: "zh-CN" }
  });

  await app.inject({
    method: "POST",
    url: "/api/projects/skyfall/modules",
    payload: {
      id: "rule-storm-oath",
      type: "rule",
      title: "Storm Oath",
      summary: "",
      parent_id: null,
      tags: [],
      references: [],
      constraints: [],
      status: "draft",
      content: "A ceremonial silence rule.",
      source: { kind: "user", created_at: "2026-04-05T00:00:00.000Z" }
    }
  });

  const response = await app.inject({
    method: "POST",
    url: "/api/projects/skyfall/ai/complete/rule-storm-oath"
  });

  expect(response.statusCode).toBe(200);
  expect(response.json()).toEqual(
    expect.objectContaining({
      fieldSuggestions: [expect.objectContaining({ field: "summary" })]
    })
  );
});
```

- [ ] **Step 2: Run the tests to verify they fail**

Run:

```bash
npm run test --workspace @world/llm -- provider-registry.spec.ts
npm run test --workspace @world/api -- app.spec.ts
```

Expected: FAIL with missing provider registry, fake adapter, and AI routes.

- [ ] **Step 3: Implement provider contracts, fake adapter, API AI routes, and suggestion panel**

```ts
export type CompletionResult = {
  fieldSuggestions: Array<{ field: string; value: string; reason: string }>;
  contentSuggestions: Array<{ content: string; reason: string }>;
  referenceSuggestions: Array<{ target_id: string; reason: string }>;
  derivedDrafts: Array<{ type: string; title: string; summary: string }>;
};

export type ProviderAdapter = {
  completeModule(input: { module: { id: string; type: string; title: string } }): Promise<CompletionResult>;
  deriveModules(input: { module: { id: string; type: string; title: string } }): Promise<CompletionResult>;
};
```

```ts
import type { ProviderAdapter } from "../contracts";

export const fakeAdapter: ProviderAdapter = {
  async completeModule() {
    return {
      fieldSuggestions: [
        {
          field: "summary",
          value: "A silence law that preserves the authority of storms.",
          reason: "The module lacks a concise summary."
        }
      ],
      contentSuggestions: [],
      referenceSuggestions: [],
      derivedDrafts: []
    };
  },
  async deriveModules() {
    return {
      fieldSuggestions: [],
      contentSuggestions: [],
      referenceSuggestions: [],
      derivedDrafts: [
        {
          type: "derived-faction",
          title: "Wardens of the Oath",
          summary: "Ceremonial enforcers of storm silence."
        }
      ]
    };
  }
};
```

```ts
import type { CompletionResult, ProviderAdapter } from "./contracts";

export function createProviderRegistry(providers: Record<string, ProviderAdapter>) {
  return {
    completeModule(provider: string, input: Parameters<ProviderAdapter["completeModule"]>[0]): Promise<CompletionResult> {
      return providers[provider].completeModule(input);
    },
    deriveModules(provider: string, input: Parameters<ProviderAdapter["deriveModules"]>[0]): Promise<CompletionResult> {
      return providers[provider].deriveModules(input);
    }
  };
}
```

```ts
export * from "./contracts";
export * from "./provider-registry";
export * from "./providers/fake-adapter";
export * from "./providers/openai-adapter";
export * from "./providers/openrouter-adapter";
export * from "./providers/ollama-adapter";
```

```ts
import type { ProviderAdapter } from "../contracts";

export const openaiAdapter: ProviderAdapter = {
  async completeModule() {
    throw new Error("OpenAI adapter not configured yet.");
  },
  async deriveModules() {
    throw new Error("OpenAI adapter not configured yet.");
  }
};
```

```ts
import type { ProviderAdapter } from "../contracts";

export const openrouterAdapter: ProviderAdapter = {
  async completeModule() {
    throw new Error("OpenRouter adapter not configured yet.");
  },
  async deriveModules() {
    throw new Error("OpenRouter adapter not configured yet.");
  }
};
```

```ts
import type { ProviderAdapter } from "../contracts";

export const ollamaAdapter: ProviderAdapter = {
  async completeModule() {
    throw new Error("Ollama adapter not configured yet.");
  },
  async deriveModules() {
    throw new Error("Ollama adapter not configured yet.");
  }
};
```

```ts
import { createProviderRegistry, fakeAdapter } from "@world/llm";

const registry = createProviderRegistry({ fake: fakeAdapter });

app.post("/api/projects/:projectId/ai/complete/:moduleId", async (request) => {
  const { projectId, moduleId } = request.params as { projectId: string; moduleId: string };
  const modules = await listModules(path.join(config.data_root, projectId));
  const module = modules.find((entry) => entry.id === moduleId);
  if (!module) {
    return { fieldSuggestions: [], contentSuggestions: [], referenceSuggestions: [], derivedDrafts: [] };
  }
  return registry.completeModule("fake", {
    module: { id: module.id, type: module.type, title: module.title }
  });
});

app.post("/api/projects/:projectId/ai/derive/:moduleId", async (request) => {
  const { projectId, moduleId } = request.params as { projectId: string; moduleId: string };
  const modules = await listModules(path.join(config.data_root, projectId));
  const module = modules.find((entry) => entry.id === moduleId);
  if (!module) {
    return { fieldSuggestions: [], contentSuggestions: [], referenceSuggestions: [], derivedDrafts: [] };
  }
  return registry.deriveModules("fake", {
    module: { id: module.id, type: module.type, title: module.title }
  });
});
```

```tsx
export function SuggestionList({
  suggestions,
  onApply
}: {
  suggestions: Array<{ field: string; value: string; reason: string }>;
  onApply(field: string, value: string): void;
}) {
  return (
    <section>
      <h2>Completion Suggestions</h2>
      <ul>
        {suggestions.map((suggestion) => (
          <li key={`${suggestion.field}-${suggestion.value}`}>
            <strong>{suggestion.field}</strong>: {suggestion.value}
            <button type="button" onClick={() => onApply(suggestion.field, suggestion.value)}>
              Apply
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
```

```tsx
import { useState } from "react";
import { SuggestionList } from "./suggestion-list";

export function IntelligentPanel({
  onReview,
  onComplete,
  onDerive,
  onApplyField
}: {
  onReview(): Promise<void>;
  onComplete(): Promise<{ fieldSuggestions: Array<{ field: string; value: string; reason: string }> }>;
  onDerive(): Promise<void>;
  onApplyField(field: string, value: string): void;
}) {
  const [suggestions, setSuggestions] = useState<Array<{ field: string; value: string; reason: string }>>([]);

  return (
    <aside>
      <button type="button" onClick={() => onReview()}>
        Run Review
      </button>
      <button type="button" onClick={() => onComplete().then((result) => setSuggestions(result.fieldSuggestions))}>
        Complete Module
      </button>
      <button type="button" onClick={() => onDerive()}>
        Derive Drafts
      </button>
      <SuggestionList suggestions={suggestions} onApply={onApplyField} />
    </aside>
  );
}
```

- [ ] **Step 4: Run the tests and typecheck**

Run:

```bash
npm run test --workspace @world/llm -- provider-registry.spec.ts
npm run test --workspace @world/api -- app.spec.ts
npm run typecheck --workspace @world/llm
npm run typecheck --workspace @world/api
npm run typecheck --workspace @world/web
```

Expected: All commands exit with code `0`, the provider registry test passes, and the API completion test returns normalized `fieldSuggestions`.

- [ ] **Step 5: Commit**

```bash
git add packages/llm apps/api/src/routes/ai.ts apps/web/src/components/intelligent-panel.tsx apps/web/src/components/suggestion-list.tsx apps/web/src/pages/workspace-page.tsx
git commit -m "feat: add provider abstraction and ai suggestions"
```

## Task 9: Add Settings, End-to-End Coverage, and Final Project Docs

**Files:**
- Create: `apps/web/src/pages/settings-page.tsx`
- Modify: `apps/web/src/app.tsx`
- Create: `playwright.config.ts`
- Create: `tests/e2e/worldbuilding.spec.ts`
- Create: `README.md`

- [ ] **Step 1: Write the failing end-to-end smoke test**

```ts
import { test, expect } from "@playwright/test";

test("user can create a project and open the workspace", async ({ page }) => {
  await page.goto("http://127.0.0.1:5173/");
  await page.getByLabel("Project Title").fill("Skyfall");
  await page.getByLabel("Summary").fill("Storm-wrapped islands");
  await page.getByRole("button", { name: "Create Project" }).click();

  await expect(page.getByText("Skyfall")).toBeVisible();
});
```

- [ ] **Step 2: Run the smoke test to verify it fails**

Run:

```bash
npx playwright test tests/e2e/worldbuilding.spec.ts
```

Expected: FAIL because Playwright config, dev servers, or routed workspace flow are not fully wired yet.

- [ ] **Step 3: Implement settings page, Playwright config, and project docs**

```tsx
export function SettingsPage() {
  return (
    <main>
      <h1>Settings</h1>
      <p>Choose the active provider and inspect the current model configuration.</p>
      <label>
        Active Provider
        <select defaultValue="fake">
          <option value="fake">Fake Provider</option>
          <option value="openai">OpenAI</option>
          <option value="openrouter">OpenRouter</option>
          <option value="ollama">Ollama</option>
        </select>
      </label>
    </main>
  );
}
```

```tsx
import { BrowserRouter, Routes, Route, useParams } from "react-router-dom";
import { createApiClient } from "./lib/api-client";
import { ProjectListPage } from "./pages/project-list-page";
import { WorkspacePage } from "./pages/workspace-page";
import { SettingsPage } from "./pages/settings-page";

const api = createApiClient();

function WorkspaceRoute() {
  const { projectId = "" } = useParams();
  return <WorkspacePage api={api as never} projectId={projectId} />;
}

export function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<ProjectListPage api={api} />} />
        <Route path="/projects/:projectId" element={<WorkspaceRoute />} />
        <Route path="/settings" element={<SettingsPage />} />
      </Routes>
    </BrowserRouter>
  );
}
```

```ts
import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./tests/e2e",
  use: { baseURL: "http://127.0.0.1:5173" },
  webServer: [
    {
      command: "npm run dev --workspace @world/api",
      port: 3001,
      reuseExistingServer: true
    },
    {
      command: "npm run dev --workspace @world/web",
      port: 5173,
      reuseExistingServer: true
    }
  ]
});
```

```md
# WorldCreator

Local-first worldbuilding tool with structured modules, validation, and manual AI assistance.

## Scripts

- `npm install`
- `npm run dev --workspace @world/api`
- `npm run dev --workspace @world/web`
- `npm run test`
- `npm run typecheck`
```

- [ ] **Step 4: Run the full verification commands**

Run:

```bash
npm run test
npm run typecheck
npx playwright test tests/e2e/worldbuilding.spec.ts
```

Expected:

```text
All workspace Vitest suites pass
All workspace typechecks pass
1 passed (Playwright)
```

- [ ] **Step 5: Commit**

```bash
git add apps/web/src/pages/settings-page.tsx apps/web/src/app.tsx playwright.config.ts tests/e2e/worldbuilding.spec.ts README.md
git commit -m "feat: finalize settings docs and e2e coverage"
```

## Spec Coverage Check

- Multi-project local web app: Tasks 2, 4, 5, 9
- File-based source of truth: Tasks 2, 3
- Structured `rule` / `geography` / `civilization` modules: Tasks 1, 2, 6
- Main hierarchy and references: Tasks 3, 6
- Manual completion / review / derivation: Tasks 7, 8
- Provider abstraction: Task 8
- Derived drafts: Task 8
- Settings surface: Task 9

## Placeholder Scan

Search for these before executing the plan:

```bash
rg -n "TBD|TODO|implement later|fill in details|appropriate error handling|add validation|edge cases|Similar to Task" docs/superpowers/plans/2026-04-05-worldbuilding-tool.md
```

Expected: only the diagnostic command in this `Placeholder Scan` section may match. No task body should match.
