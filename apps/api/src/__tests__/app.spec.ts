import { mkdtemp, rm } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { afterEach, describe, expect, it } from "vitest";
import { buildApp } from "../app";
import type { AppConfig } from "../config";

describe("api app", () => {
  const tempDirs: string[] = [];

  afterEach(async () => {
    await Promise.all(tempDirs.map((dir) => rm(dir, { recursive: true, force: true })));
    tempDirs.length = 0;
  });

  it("POST /api/projects creates a project and GET /api/projects lists it", async () => {
    const dataRoot = await mkdtemp(join(tmpdir(), "world-api-"));
    tempDirs.push(dataRoot);
    const config: AppConfig = { data_root: dataRoot };
    const app = buildApp(config);

    const createResponse = await app.inject({
      method: "POST",
      url: "/api/projects",
      payload: {
        title: "Storm Court",
        summary: "A sea kingdom",
        default_language: "en-US"
      }
    });

    expect(createResponse.statusCode).toBe(201);

    const listResponse = await app.inject({
      method: "GET",
      url: "/api/projects"
    });

    expect(listResponse.statusCode).toBe(200);
    expect(listResponse.json()).toEqual([
      expect.objectContaining({
        id: "storm-court",
        title: "Storm Court"
      })
    ]);

    await app.close();
  });

  it("POST /api/projects/:projectId/modules saves a module and GET lists it", async () => {
    const dataRoot = await mkdtemp(join(tmpdir(), "world-api-"));
    tempDirs.push(dataRoot);
    const config: AppConfig = { data_root: dataRoot };
    const app = buildApp(config);

    const createProjectResponse = await app.inject({
      method: "POST",
      url: "/api/projects",
      payload: {
        title: "Archive",
        summary: "",
        default_language: "en-US"
      }
    });

    expect(createProjectResponse.statusCode).toBe(201);

    const saveModuleResponse = await app.inject({
      method: "POST",
      url: "/api/projects/archive/modules",
      payload: {
        id: "rule-blood-oath",
        type: "rule",
        title: "Blood Oath",
        summary: "No betrayal allowed.",
        parent_id: null,
        tags: ["law"],
        references: [],
        constraints: ["No betrayal"],
        status: "draft",
        content: "Anyone who breaks the oath is exiled.",
        source: {
          kind: "user",
          created_at: "2026-04-05T00:00:00.000Z"
        }
      }
    });

    expect(saveModuleResponse.statusCode).toBe(201);

    const listModulesResponse = await app.inject({
      method: "GET",
      url: "/api/projects/archive/modules"
    });

    expect(listModulesResponse.statusCode).toBe(200);
    expect(listModulesResponse.json()).toEqual([
      expect.objectContaining({
        id: "rule-blood-oath",
        type: "rule"
      })
    ]);

    await app.close();
  });

  it("POST /api/projects/:projectId/review returns validation issues", async () => {
    const dataRoot = await mkdtemp(join(tmpdir(), "world-api-"));
    tempDirs.push(dataRoot);
    const config: AppConfig = { data_root: dataRoot };
    const app = buildApp(config);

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
        source: {
          kind: "user",
          created_at: "2026-04-05T00:00:00.000Z"
        }
      }
    });

    const reviewResponse = await app.inject({
      method: "POST",
      url: "/api/projects/skyfall/review"
    });

    expect(reviewResponse.statusCode).toBe(200);
    expect(reviewResponse.json()).toEqual([
      expect.objectContaining({
        code: "missing_reference",
        module_id: "civ-cloudcourt"
      })
    ]);

    await app.close();
  });

  it("POST /api/projects/:projectId/ai/complete/:moduleId returns normalized ai output", async () => {
    const dataRoot = await mkdtemp(join(tmpdir(), "world-api-"));
    tempDirs.push(dataRoot);
    const config: AppConfig = { data_root: dataRoot };
    const app = buildApp(config);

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
        summary: "",
        parent_id: null,
        tags: [],
        references: [],
        constraints: [],
        status: "draft",
        content: "A ceremonial silence rule.",
        source: {
          kind: "user",
          created_at: "2026-04-05T00:00:00.000Z"
        }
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
      url: "/api/projects/skyfall/ai/complete/rule-storm-oath"
    });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual(
      expect.objectContaining({
        fieldSuggestions: [expect.objectContaining({ field: "summary" })]
      })
    );

    await app.close();
  });

  it("POST /api/projects/:projectId/ai/derive/:moduleId returns derived drafts", async () => {
    const dataRoot = await mkdtemp(join(tmpdir(), "world-api-"));
    tempDirs.push(dataRoot);
    const config: AppConfig = { data_root: dataRoot };
    const app = buildApp(config);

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
        summary: "",
        parent_id: null,
        tags: [],
        references: [],
        constraints: [],
        status: "draft",
        content: "A ceremonial silence rule.",
        source: {
          kind: "user",
          created_at: "2026-04-05T00:00:00.000Z"
        }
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
      url: "/api/projects/skyfall/ai/derive/rule-storm-oath"
    });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual(
      expect.objectContaining({
        derivedDrafts: [expect.objectContaining({ type: "derived-faction" })]
      })
    );

    await app.close();
  });

  it("responds with cors headers for browser clients", async () => {
    const dataRoot = await mkdtemp(join(tmpdir(), "world-api-"));
    tempDirs.push(dataRoot);
    const config: AppConfig = { data_root: dataRoot };
    const app = buildApp(config);

    const response = await app.inject({
      method: "GET",
      url: "/api/projects",
      headers: {
        origin: "http://127.0.0.1:5173"
      }
    });

    expect(response.statusCode).toBe(200);
    expect(response.headers["access-control-allow-origin"]).toBe(
      "http://127.0.0.1:5173"
    );

    await app.close();
  });

  it("responds with cors headers for localhost vite clients", async () => {
    const dataRoot = await mkdtemp(join(tmpdir(), "world-api-"));
    tempDirs.push(dataRoot);
    const config: AppConfig = { data_root: dataRoot };
    const app = buildApp(config);

    const response = await app.inject({
      method: "GET",
      url: "/api/projects",
      headers: {
        origin: "http://localhost:5173"
      }
    });

    expect(response.statusCode).toBe(200);
    expect(response.headers["access-control-allow-origin"]).toBe(
      "http://localhost:5173"
    );

    await app.close();
  });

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
});
