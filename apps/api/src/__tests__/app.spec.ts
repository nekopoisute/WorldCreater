import { createServer } from "node:http";
import { mkdtemp, rm } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { afterEach, describe, expect, it, vi } from "vitest";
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

  it("responds with cors headers for localhost vite clients on non-default ports", async () => {
    const dataRoot = await mkdtemp(join(tmpdir(), "world-api-"));
    tempDirs.push(dataRoot);
    const config: AppConfig = { data_root: dataRoot };
    const app = buildApp(config);

    const response = await app.inject({
      method: "OPTIONS",
      url: "/api/worlds",
      headers: {
        origin: "http://localhost:5174",
        "access-control-request-method": "POST"
      }
    });

    expect(response.statusCode).toBe(204);
    expect(response.headers["access-control-allow-origin"]).toBe(
      "http://localhost:5174"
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

  it("GET /api/worlds/:worldId/dashboard returns a workbench dashboard payload", async () => {
    const dataRoot = await mkdtemp(join(tmpdir(), "world-api-v2-"));
    tempDirs.push(dataRoot);
    const app = buildApp({ data_root: dataRoot });

    const createWorldResponse = await app.inject({
      method: "POST",
      url: "/api/worlds",
      payload: {
        title: "Glass Harbor",
        summary: "Tidebound intrigue",
        default_language: "zh-CN"
      }
    });

    expect(createWorldResponse.statusCode).toBe(201);

    const dashboardResponse = await app.inject({
      method: "GET",
      url: "/api/worlds/glass-harbor/dashboard"
    });

    expect(dashboardResponse.statusCode).toBe(200);
    expect(dashboardResponse.json()).toEqual(
      expect.objectContaining({
        world: expect.objectContaining({ id: "glass-harbor" }),
        dimension_groups: expect.any(Array),
        featured_cards: expect.any(Array),
        ready_packs: expect.any(Array)
      })
    );

    await app.close();
  });

  it("GET /api/worlds/:worldId/dimensions returns 404 when world is missing", async () => {
    const dataRoot = await mkdtemp(join(tmpdir(), "world-api-v2-"));
    tempDirs.push(dataRoot);
    const app = buildApp({ data_root: dataRoot });

    const response = await app.inject({
      method: "GET",
      url: "/api/worlds/missing-world/dimensions"
    });

    expect(response.statusCode).toBe(404);
    expect(response.json()).toEqual({ message: "World not found." });

    await app.close();
  });

  it("PUT /api/worlds/:worldId/dimensions/:dimensionId returns 404 when world is missing", async () => {
    const dataRoot = await mkdtemp(join(tmpdir(), "world-api-v2-"));
    tempDirs.push(dataRoot);
    const app = buildApp({ data_root: dataRoot });

    const response = await app.inject({
      method: "PUT",
      url: "/api/worlds/missing-world/dimensions/myth",
      payload: {
        title: "Origin Myth",
        summary: "A drowned oracle founded the port.",
        structure: {
          thesis: "The harbor is protected by a drowned oracle's vow.",
          current_conclusion: "Priests preserve the canonical telling.",
          preconditions: ["A surviving shrine"],
          carriers: ["Priest circles"],
          main_tensions: ["Dockworkers remember conflicting versions"],
          failure_effects: ["Council legitimacy collapses"],
          affects: ["belief-ritual"],
          depends_on: ["era-pressure"],
          open_points: []
        },
        essay: {
          definition: "A founding myth that authorizes harbor rule.",
          operation: "New captains recite the oath before docking.",
          exceptions: "Smuggler families keep alternate fragments.",
          typical_scenes: "Storm arrivals begin with shrine rites.",
          misreading: "Outsiders reduce it to superstition.",
          narrative_value: "Turns politics into disputes over doctrine."
        },
        evidence: [
          {
            id: "origin-myth-direct-0",
            group_id: "direct",
            entity_id: "harbor-myth",
            entity_kind: "rule",
            note: "Defines the official version."
          }
        ]
      }
    });

    expect(response.statusCode).toBe(404);
    expect(response.json()).toEqual({ message: "World not found." });

    await app.close();
  });

  it("GET /api/worlds/:worldId/dimensions/:dimensionId returns 404 when world is missing", async () => {
    const dataRoot = await mkdtemp(join(tmpdir(), "world-api-v2-"));
    tempDirs.push(dataRoot);
    const app = buildApp({ data_root: dataRoot });

    const response = await app.inject({
      method: "GET",
      url: "/api/worlds/missing-world/dimensions/myth"
    });

    expect(response.statusCode).toBe(404);
    expect(response.json()).toEqual({ message: "World not found." });

    await app.close();
  });

  it("PUT and GET /api/worlds/:worldId/dimensions use layered records", async () => {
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

    const saveResponse = await app.inject({
      method: "PUT",
      url: "/api/worlds/glass-harbor/dimensions/myth",
      payload: {
        title: "Origin Myth",
        summary: "A drowned oracle founded the port.",
        structure: {
          thesis: "The harbor is protected by a drowned oracle's vow.",
          current_conclusion: "Priests preserve the canonical telling.",
          preconditions: ["A surviving shrine"],
          carriers: ["Priest circles"],
          main_tensions: ["Dockworkers remember conflicting versions"],
          failure_effects: ["Council legitimacy collapses"],
          affects: ["belief-ritual"],
          depends_on: ["era-pressure"],
          open_points: []
        },
        essay: {
          definition: "A founding myth that authorizes harbor rule.",
          operation: "New captains recite the oath before docking.",
          exceptions: "Smuggler families keep alternate fragments.",
          typical_scenes: "Storm arrivals begin with shrine rites.",
          misreading: "Outsiders reduce it to superstition.",
          narrative_value: "Turns politics into disputes over doctrine."
        },
        evidence: [
          {
            id: "origin-myth-direct-0",
            group_id: "direct",
            entity_id: "harbor-myth",
            entity_kind: "rule",
            note: "Defines the official version."
          },
          {
            id: "origin-myth-exception-0",
            group_id: "exception",
            entity_id: "tide-oracle",
            entity_kind: "character",
            note: "Preserves contradictory memory."
          }
        ],
        llm_workspace: {
          structure_suggestions: [
            {
              field_id: "thesis",
              value: "Harbor law is ordained by the drowned oracle.",
              reason: "Clarifies institutional stake."
            }
          ],
          essay_suggestions: [],
          evidence_suggestions: []
        }
      }
    });

    expect(saveResponse.statusCode).toBe(200);
    const savedDimension = saveResponse.json();

    expect(savedDimension).toEqual({
      dimension_id: "origin-myth",
      title: "Origin Myth",
      summary: "A drowned oracle founded the port.",
      structure: {
        thesis: "The harbor is protected by a drowned oracle's vow.",
        current_conclusion: "Priests preserve the canonical telling.",
        preconditions: ["A surviving shrine"],
        carriers: ["Priest circles"],
        main_tensions: ["Dockworkers remember conflicting versions"],
        failure_effects: ["Council legitimacy collapses"],
        affects: ["belief-ritual"],
        depends_on: ["era-pressure"],
        open_points: []
      },
      essay: {
        definition: "A founding myth that authorizes harbor rule.",
        operation: "New captains recite the oath before docking.",
        exceptions: "Smuggler families keep alternate fragments.",
        typical_scenes: "Storm arrivals begin with shrine rites.",
        misreading: "Outsiders reduce it to superstition.",
        narrative_value: "Turns politics into disputes over doctrine."
      },
      evidence: [
        {
          id: "origin-myth-direct-0",
          group_id: "direct",
          entity_id: "harbor-myth",
          entity_kind: "rule",
          note: "Defines the official version."
        },
        {
          id: "origin-myth-exception-0",
          group_id: "exception",
          entity_id: "tide-oracle",
          entity_kind: "character",
          note: "Preserves contradictory memory."
        }
      ],
      sections: [],
      review: {
        status: "draft",
        progress: 40,
        issue_count: 0
      },
      llm_workspace: {
        structure_suggestions: [
          {
            field_id: "thesis",
            value: "Harbor law is ordained by the drowned oracle.",
            reason: "Clarifies institutional stake."
          }
        ],
        essay_suggestions: [],
        evidence_suggestions: [],
        section_suggestions: []
      },
      updated_at: expect.any(String)
    });
    expect(savedDimension.dimension_id).toBe("origin-myth");
    expect(savedDimension).not.toHaveProperty("linked_card_ids");
    expect(savedDimension).not.toHaveProperty("unresolved_questions");

    const getResponse = await app.inject({
      method: "GET",
      url: "/api/worlds/glass-harbor/dimensions/origin-myth"
    });

    expect(getResponse.statusCode).toBe(200);
    expect(getResponse.json()).toEqual({
      dimension_id: "origin-myth",
      title: "Origin Myth",
      summary: "A drowned oracle founded the port.",
      structure: {
        thesis: "The harbor is protected by a drowned oracle's vow.",
        current_conclusion: "Priests preserve the canonical telling.",
        preconditions: ["A surviving shrine"],
        carriers: ["Priest circles"],
        main_tensions: ["Dockworkers remember conflicting versions"],
        failure_effects: ["Council legitimacy collapses"],
        affects: ["belief-ritual"],
        depends_on: ["era-pressure"],
        open_points: []
      },
      essay: {
        definition: "A founding myth that authorizes harbor rule.",
        operation: "New captains recite the oath before docking.",
        exceptions: "Smuggler families keep alternate fragments.",
        typical_scenes: "Storm arrivals begin with shrine rites.",
        misreading: "Outsiders reduce it to superstition.",
        narrative_value: "Turns politics into disputes over doctrine."
      },
      evidence: [
        {
          id: "origin-myth-direct-0",
          group_id: "direct",
          entity_id: "harbor-myth",
          entity_kind: "rule",
          note: "Defines the official version."
        },
        {
          id: "origin-myth-exception-0",
          group_id: "exception",
          entity_id: "tide-oracle",
          entity_kind: "character",
          note: "Preserves contradictory memory."
        }
      ],
      sections: [],
      review: {
        status: "draft",
        progress: 40,
        issue_count: 0
      },
      llm_workspace: {
        structure_suggestions: [
          {
            field_id: "thesis",
            value: "Harbor law is ordained by the drowned oracle.",
            reason: "Clarifies institutional stake."
          }
        ],
        essay_suggestions: [],
        evidence_suggestions: [],
        section_suggestions: []
      },
      updated_at: expect.any(String)
    });

    const listResponse = await app.inject({
      method: "GET",
      url: "/api/worlds/glass-harbor/dimensions"
    });

    expect(listResponse.statusCode).toBe(200);
    const listedDimensions = listResponse.json();
    expect(listedDimensions).toHaveLength(1);
    expect(listedDimensions[0].dimension_id).toBe("origin-myth");
    expect(listedDimensions[0].review).toEqual({
      status: "draft",
      progress: 40,
      issue_count: 0
    });
    expect(listedDimensions[0]).toEqual({
      dimension_id: "origin-myth",
      title: "Origin Myth",
      summary: "A drowned oracle founded the port.",
      structure: {
        thesis: "The harbor is protected by a drowned oracle's vow.",
        current_conclusion: "Priests preserve the canonical telling.",
        preconditions: ["A surviving shrine"],
        carriers: ["Priest circles"],
        main_tensions: ["Dockworkers remember conflicting versions"],
        failure_effects: ["Council legitimacy collapses"],
        affects: ["belief-ritual"],
        depends_on: ["era-pressure"],
        open_points: []
      },
      essay: {
        definition: "A founding myth that authorizes harbor rule.",
        operation: "New captains recite the oath before docking.",
        exceptions: "Smuggler families keep alternate fragments.",
        typical_scenes: "Storm arrivals begin with shrine rites.",
        misreading: "Outsiders reduce it to superstition.",
        narrative_value: "Turns politics into disputes over doctrine."
      },
      evidence: [
        {
          id: "origin-myth-direct-0",
          group_id: "direct",
          entity_id: "harbor-myth",
          entity_kind: "rule",
          note: "Defines the official version."
        },
        {
          id: "origin-myth-exception-0",
          group_id: "exception",
          entity_id: "tide-oracle",
          entity_kind: "character",
          note: "Preserves contradictory memory."
        }
      ],
      sections: [],
      review: {
        status: "draft",
        progress: 40,
        issue_count: 0
      },
      llm_workspace: {
        structure_suggestions: [
          {
            field_id: "thesis",
            value: "Harbor law is ordained by the drowned oracle.",
            reason: "Clarifies institutional stake."
          }
        ],
        essay_suggestions: [],
        evidence_suggestions: [],
        section_suggestions: []
      },
      updated_at: expect.any(String)
    });
    expect(listedDimensions[0]).not.toHaveProperty("linked_card_ids");
    expect(listedDimensions[0]).not.toHaveProperty("unresolved_questions");

    await app.close();
  });

  it("GET /api/worlds/:worldId/dimensions/:dimensionId returns 404 when dimension is missing", async () => {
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

    const response = await app.inject({
      method: "GET",
      url: "/api/worlds/glass-harbor/dimensions/not-a-dimension"
    });

    expect(response.statusCode).toBe(404);
    expect(response.json()).toEqual({ message: "Dimension not found." });

    await app.close();
  });

  it("POST /api/worlds/:worldId/dimensions/:dimensionId/ai/structure/:fieldId returns staged suggestions", async () => {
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
        structure: {
          thesis: "",
          current_conclusion: "",
          preconditions: [],
          carriers: [],
          main_tensions: [],
          failure_effects: [],
          affects: [],
          depends_on: [],
          open_points: []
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
        llm_workspace: {
          structure_suggestions: [],
          essay_suggestions: [],
          evidence_suggestions: [],
          section_suggestions: []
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
      url: "/api/worlds/glass-harbor/dimensions/origin-myth/ai/structure/thesis",
      payload: {
        prompt: "补足 thesis",
        dimension_id: "origin-myth"
      }
    });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual(
      expect.objectContaining({
        structure_suggestions: [
          expect.objectContaining({
            field_id: "thesis"
          })
        ],
        essay_suggestions: [],
        evidence_suggestions: [],
        section_suggestions: []
      })
    );

    await app.close();
  });

  it("POST /api/worlds/:worldId/dimensions/:dimensionId/ai/essay/:sectionId returns staged suggestions", async () => {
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
        structure: {
          thesis: "",
          current_conclusion: "",
          preconditions: [],
          carriers: [],
          main_tensions: [],
          failure_effects: [],
          affects: [],
          depends_on: [],
          open_points: []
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
        llm_workspace: {
          structure_suggestions: [],
          essay_suggestions: [],
          evidence_suggestions: [],
          section_suggestions: []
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
      url: "/api/worlds/glass-harbor/dimensions/origin-myth/ai/essay/definition",
      payload: {
        prompt: "Draft the definition section",
        dimension_id: "origin-myth"
      }
    });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual(
      expect.objectContaining({
        structure_suggestions: [],
        essay_suggestions: [
          expect.objectContaining({
            section_id: "definition"
          })
        ],
        evidence_suggestions: [],
        section_suggestions: []
      })
    );

    await app.close();
  });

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
        structure: {
          thesis: "",
          current_conclusion: "",
          preconditions: [],
          carriers: [],
          main_tensions: [],
          failure_effects: [],
          affects: [],
          depends_on: [],
          open_points: []
        },
        essay: {
          definition: "",
          operation: "",
          exceptions: "",
          typical_scenes: "",
          misreading: "",
          narrative_value: ""
        },
        sections: [
          {
            id: "pinned-origin-myth-0",
            title: "起源传说",
            body: "",
            order: 0,
            pinned: true,
            created_at: "2026-04-14T00:00:00.000Z"
          },
          {
            id: "pinned-origin-myth-1",
            title: "起源真相",
            body: "The council hides the real bargain.",
            order: 1,
            pinned: true,
            created_at: "2026-04-14T00:00:00.000Z"
          }
        ],
        evidence: [],
        llm_workspace: {
          structure_suggestions: [],
          essay_suggestions: [],
          evidence_suggestions: [],
          section_suggestions: []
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
      url: "/api/worlds/glass-harbor/dimensions/origin-myth/ai/section/pinned-origin-myth-0",
      payload: {
        prompt: "补全起源传说",
        dimension_id: "origin-myth"
      }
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

  it("POST /api/worlds/:worldId/dimensions/:dimensionId/ai/section/:sectionId returns 404 for unknown section", async () => {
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
        structure: {
          thesis: "",
          current_conclusion: "",
          preconditions: [],
          carriers: [],
          main_tensions: [],
          failure_effects: [],
          affects: [],
          depends_on: [],
          open_points: []
        },
        essay: {
          definition: "",
          operation: "",
          exceptions: "",
          typical_scenes: "",
          misreading: "",
          narrative_value: ""
        },
        sections: [
          {
            id: "pinned-origin-myth-0",
            title: "起源传说",
            body: "",
            order: 0,
            pinned: true,
            created_at: "2026-04-14T00:00:00.000Z"
          }
        ],
        evidence: [],
        llm_workspace: {
          structure_suggestions: [],
          essay_suggestions: [],
          evidence_suggestions: [],
          section_suggestions: []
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
      url: "/api/worlds/glass-harbor/dimensions/origin-myth/ai/section/missing-section",
      payload: {
        prompt: "补全",
        dimension_id: "origin-myth"
      }
    });

    expect(response.statusCode).toBe(404);
    expect(response.json()).toEqual({ message: "Section not found." });

    await app.close();
  });


  it("POST /api/worlds/:worldId/dimensions/:dimensionId/ai/structure/:fieldId returns 400 when provider settings are missing", async () => {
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
        summary: "",
        structure: {
          thesis: "",
          current_conclusion: "",
          preconditions: [],
          carriers: [],
          main_tensions: [],
          failure_effects: [],
          affects: [],
          depends_on: [],
          open_points: []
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
        llm_workspace: {
          structure_suggestions: [],
          essay_suggestions: [],
          evidence_suggestions: [],
          section_suggestions: []
        }
      }
    });

    const response = await app.inject({
      method: "POST",
      url: "/api/worlds/glass-harbor/dimensions/origin-myth/ai/structure/thesis",
      payload: {
        prompt: "补足 thesis",
        dimension_id: "origin-myth"
      }
    });

    expect(response.statusCode).toBe(400);
    expect(response.json()).toEqual({
      message: "Configure an AI provider in Settings first."
    });

    await app.close();
  });

  it("DELETE /api/worlds/:worldId removes a world and returns 404 when missing", async () => {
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

    const deleteResponse = await app.inject({
      method: "DELETE",
      url: "/api/worlds/glass-harbor"
    });

    expect(deleteResponse.statusCode).toBe(200);
    expect(deleteResponse.json()).toEqual({ deleted_id: "glass-harbor" });

    const getResponse = await app.inject({
      method: "GET",
      url: "/api/worlds/glass-harbor"
    });

    expect(getResponse.statusCode).toBe(404);

    const missingResponse = await app.inject({
      method: "DELETE",
      url: "/api/worlds/glass-harbor"
    });

    expect(missingResponse.statusCode).toBe(404);

    await app.close();
  });

  it("POST /api/worlds/:worldId/generations runs a pack skill and returns a suggestion draft", async () => {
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
      url: "/api/worlds/glass-harbor/packs/harbor-intrigue-pack",
      payload: {
        id: "harbor-intrigue-pack",
        template_id: "story-starter",
        title: "Harbor Intrigue",
        card_ids: ["warden-lin"],
        note: "Opening act setup",
        status: "ready"
      }
    });

    await app.inject({
      method: "PUT",
      url: "/api/worlds/glass-harbor/skills/three-act-outline",
      payload: {
        id: "three-act-outline",
        scope: "pack",
        title: "Generate Three-Act Outline",
        prompt: "Create a three-act outline from the selected card pack.",
        output_format: "markdown"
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
        suggestion_draft: expect.objectContaining({
          sections: expect.any(Array)
        })
      })
    );

    await app.close();
  });

  it("creates and loads a structured character profile", async () => {
    const dataRoot = await mkdtemp(join(tmpdir(), "world-api-v2-"));
    tempDirs.push(dataRoot);
    const config: AppConfig = { data_root: dataRoot };
    const app = buildApp(config);

    await app.inject({
      method: "POST",
      url: "/api/worlds",
      payload: {
        title: "Glass Harbor",
        summary: "Tidebound intrigue",
        default_language: "zh-CN"
      }
    });

    const createResponse = await app.inject({
      method: "PUT",
      url: "/api/worlds/glass-harbor/characters/lin-warden",
      payload: {
        id: "lin-warden",
        kind: "character",
        name: "Lin",
        summary: "Harbor investigator.",
        status: "draft",
        basics: {
          aliases: [],
          gender: "",
          age: "",
          identity: "",
          faction_ids: [],
          origin_region_id: null,
          race_or_type: ""
        },
        appearance: {
          description: "",
          body_shape: "",
          outfit: "",
          signature_items: [],
          habits: ""
        },
        personality: {
          traits: [],
          core_desire: "",
          core_fear: "",
          belief: "",
          weakness: "",
          core_conflict: ""
        },
        background: {
          history: "",
          key_events: [],
          trauma_or_turning_points: [],
          current_position_origin: ""
        },
        relationships: [],
        attributes: {
          strength: 20,
          constitution: 20,
          technique: 20,
          intelligence: 20,
          faith: 20,
          charisma: 20
        },
        current_state: {
          physical_state: "",
          mental_state: "",
          disability_or_abnormality: "",
          current_situation: ""
        },
        resources: {
          wealth: ""
        },
        vitals: {
          hp_current: 10,
          hp_max: 10,
          mp_current: 0,
          mp_max: 0
        },
        skills: [],
        created_at: "2026-04-07T00:00:00.000Z"
      }
    });

    expect(createResponse.statusCode).toBe(200);

    const listResponse = await app.inject({
      method: "GET",
      url: "/api/worlds/glass-harbor/characters"
    });

    expect(listResponse.statusCode).toBe(200);
    expect(JSON.parse(listResponse.body)).toEqual(
      expect.arrayContaining([expect.objectContaining({ name: "Lin" })])
    );

    await app.close();
  });

  it("lists legacy character cards through the character route", async () => {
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
      url: "/api/worlds/glass-harbor/cards/legacy-lin",
      payload: {
        id: "legacy-lin",
        type: "character",
        title: "Legacy Lin",
        summary: "Old card",
        tags: [],
        status: "draft",
        fields: {
          basics: {
            name: "Lin Warden"
          }
        },
        references: [],
        source: {
          kind: "user",
          created_at: "2026-04-07T00:00:00.000Z"
        }
      }
    });

    const listResponse = await app.inject({
      method: "GET",
      url: "/api/worlds/glass-harbor/characters"
    });

    expect(listResponse.statusCode).toBe(200);
    expect(listResponse.json()).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: "legacy-lin",
          name: "Lin Warden"
        })
      ])
    );

    await app.close();
  });

  it("deletes a legacy character without recreating it from fallback cards", async () => {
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
      url: "/api/worlds/glass-harbor/cards/legacy-lin",
      payload: {
        id: "legacy-lin",
        type: "character",
        title: "Legacy Lin",
        summary: "Old card",
        tags: [],
        status: "draft",
        fields: {
          basics: {
            name: "Lin Warden"
          }
        },
        references: [],
        source: {
          kind: "user",
          created_at: "2026-04-07T00:00:00.000Z"
        }
      }
    });

    const deleteResponse = await app.inject({
      method: "DELETE",
      url: "/api/worlds/glass-harbor/entities/character/legacy-lin"
    });

    expect(deleteResponse.statusCode).toBe(200);

    const listResponse = await app.inject({
      method: "GET",
      url: "/api/worlds/glass-harbor/characters"
    });

    expect(listResponse.statusCode).toBe(200);
    expect(listResponse.json()).toEqual([]);

    await app.close();
  });

  it("DELETE /api/worlds/:worldId/cards/:cardId removes a saved card", async () => {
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
      url: "/api/worlds/glass-harbor/cards/glass-harbor",
      payload: {
        id: "glass-harbor",
        type: "region",
        title: "Glass Harbor",
        summary: "A mirrored port district.",
        tags: [],
        status: "draft",
        fields: {},
        references: [],
        source: {
          kind: "user",
          created_at: "2026-04-09T00:00:00.000Z"
        }
      }
    });

    const deleteResponse = await app.inject({
      method: "DELETE",
      url: "/api/worlds/glass-harbor/cards/glass-harbor"
    });

    expect(deleteResponse.statusCode).toBe(200);

    const listResponse = await app.inject({
      method: "GET",
      url: "/api/worlds/glass-harbor/cards"
    });

    expect(listResponse.statusCode).toBe(200);
    expect(listResponse.json()).toEqual([]);

    await app.close();
  });

  it("DELETE /api/worlds/:worldId/cards/:cardId returns 404 for missing world or card", async () => {
    const dataRoot = await mkdtemp(join(tmpdir(), "world-api-v2-"));
    tempDirs.push(dataRoot);
    const app = buildApp({ data_root: dataRoot });

    const missingWorldResponse = await app.inject({
      method: "DELETE",
      url: "/api/worlds/missing-world/cards/missing-card"
    });

    expect(missingWorldResponse.statusCode).toBe(404);

    await app.inject({
      method: "POST",
      url: "/api/worlds",
      payload: {
        title: "Glass Harbor",
        summary: "Tidebound intrigue",
        default_language: "zh-CN"
      }
    });

    const missingCardResponse = await app.inject({
      method: "DELETE",
      url: "/api/worlds/glass-harbor/cards/missing-card"
    });

    expect(missingCardResponse.statusCode).toBe(404);

    await app.close();
  });

  it("deletes a character skill and reports cleanup counts", async () => {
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
      url: "/api/worlds/glass-harbor/character-skills/forensics",
      payload: {
        id: "forensics",
        kind: "character-skill",
        name: "Forensics",
        category: "Knowledge",
        description: "",
        prerequisites: "",
        source: "",
        restrictions: "",
        created_at: "2026-04-07T00:00:00.000Z"
      }
    });

    await app.inject({
      method: "PUT",
      url: "/api/worlds/glass-harbor/characters/lin-warden",
      payload: {
        id: "lin-warden",
        kind: "character",
        name: "Lin",
        summary: "",
        status: "draft",
        basics: {
          aliases: [],
          gender: "",
          age: "",
          identity: "",
          faction_ids: [],
          origin_region_id: null,
          race_or_type: ""
        },
        appearance: {
          description: "",
          body_shape: "",
          outfit: "",
          signature_items: [],
          habits: ""
        },
        personality: {
          traits: [],
          core_desire: "",
          core_fear: "",
          belief: "",
          weakness: "",
          core_conflict: ""
        },
        background: {
          history: "",
          key_events: [],
          trauma_or_turning_points: [],
          current_position_origin: ""
        },
        relationships: [],
        attributes: {
          strength: 20,
          constitution: 20,
          technique: 20,
          intelligence: 20,
          faith: 20,
          charisma: 20
        },
        current_state: {
          physical_state: "",
          mental_state: "",
          disability_or_abnormality: "",
          current_situation: ""
        },
        resources: {
          wealth: ""
        },
        vitals: {
          hp_current: 10,
          hp_max: 10,
          mp_current: 0,
          mp_max: 0
        },
        skills: [
          {
            skill_id: "forensics",
            value: 60,
            description: "Evidence reading"
          }
        ],
        created_at: "2026-04-07T00:00:00.000Z"
      }
    });

    const response = await app.inject({
      method: "DELETE",
      url: "/api/worlds/glass-harbor/entities/character-skill/forensics"
    });

    expect(response.statusCode).toBe(200);
    expect(JSON.parse(response.body)).toEqual(
      expect.objectContaining({ cleaned_skill_rows: expect.any(Number) })
    );

    await app.close();
  });

  it("PUT and GET /api/worlds/:worldId/timelines persist timeline entities", async () => {
    const dataRoot = await mkdtemp(join(tmpdir(), "world-api-v2-"));
    tempDirs.push(dataRoot);
    const app = buildApp({ data_root: dataRoot });

    await app.inject({
      method: "POST",
      url: "/api/worlds",
      payload: {
        title: "Glass Harbor",
        summary: "",
        default_language: "zh-CN"
      }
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

    expect(listResponse.statusCode).toBe(200);
    expect(listResponse.json()).toEqual(
      expect.arrayContaining([expect.objectContaining({ id: "harbor-crackdown" })])
    );

    await app.close();
  });

  it("PUT, GET, and POST /api/worlds/:worldId/pack-graphs persist and execute graph outputs", async () => {
    const dataRoot = await mkdtemp(join(tmpdir(), "world-api-v2-"));
    tempDirs.push(dataRoot);
    const app = buildApp({ data_root: dataRoot });

    await app.inject({
      method: "POST",
      url: "/api/worlds",
      payload: {
        title: "Glass Harbor",
        summary: "",
        default_language: "zh-CN"
      }
    });

    await app.inject({
      method: "PUT",
      url: "/api/worlds/glass-harbor/characters/lin-warden",
      payload: {
        id: "lin-warden",
        kind: "character",
        name: "Lin",
        summary: "",
        status: "draft",
        basics: {
          aliases: [],
          gender: "",
          age: "",
          identity: "",
          faction_ids: [],
          origin_region_id: null,
          race_or_type: ""
        },
        appearance: {
          description: "",
          body_shape: "",
          outfit: "",
          signature_items: [],
          habits: ""
        },
        personality: {
          traits: [],
          core_desire: "",
          core_fear: "",
          belief: "",
          weakness: "",
          core_conflict: ""
        },
        background: {
          history: "",
          key_events: [],
          trauma_or_turning_points: [],
          current_position_origin: ""
        },
        relationships: [],
        attributes: {
          strength: 1,
          constitution: 1,
          technique: 1,
          intelligence: 1,
          faith: 1,
          charisma: 1
        },
        current_state: {
          physical_state: "",
          mental_state: "",
          disability_or_abnormality: "",
          current_situation: ""
        },
        resources: {
          wealth: ""
        },
        vitals: {
          hp_current: 1,
          hp_max: 1,
          mp_current: 0,
          mp_max: 0
        },
        skills: [],
        created_at: "2026-04-09T00:00:00.000Z"
      }
    });

    await app.inject({
      method: "PUT",
      url: "/api/worlds/glass-harbor/cards/glass-harbor",
      payload: {
        id: "glass-harbor",
        type: "region",
        title: "Glass Harbor",
        summary: "",
        tags: [],
        status: "draft",
        fields: {},
        references: [],
        source: {
          kind: "user",
          created_at: "2026-04-09T00:00:00.000Z"
        }
      }
    });

    await app.inject({
      method: "PUT",
      url: "/api/worlds/glass-harbor/timelines/harbor-crackdown",
      payload: {
        id: "harbor-crackdown",
        title: "Harbor Crackdown",
        summary: "Inspection week.",
        order: 10
      }
    });

    await app.inject({
      method: "PUT",
      url: "/api/worlds/glass-harbor/ai-skills/three-act-outline",
      payload: {
        id: "three-act-outline",
        kind: "ai-skill",
        title: "Generate Three-Act Outline",
        prompt: "Outline this pack.",
        output_format: "markdown"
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

    const graphPayload = {
      id: "glass-harbor-act-one",
      title: "Glass Harbor Act One",
      status: "draft",
      root_node_id: "root-1",
      output_node_id: "output-1",
      nodes: [
        {
          id: "root-1",
          type: "dimension-root",
          position: { x: 80, y: 200 },
          ref_id: null,
          ui: {
            dimensions: {
              myth: "active"
            }
          }
        },
        {
          id: "character-1",
          type: "character-ref",
          position: { x: 260, y: 80 },
          ref_id: "lin-warden",
          ui: {}
        },
        {
          id: "region-1",
          type: "region-ref",
          position: { x: 260, y: 200 },
          ref_id: "glass-harbor",
          ui: {}
        },
        {
          id: "timeline-1",
          type: "timeline-ref",
          position: { x: 260, y: 320 },
          ref_id: "harbor-crackdown",
          ui: {}
        },
        {
          id: "output-1",
          type: "pack-output",
          position: { x: 520, y: 200 },
          ref_id: null,
          ui: {}
        },
        {
          id: "skill-1",
          type: "ai-skill-ref",
          position: { x: 760, y: 200 },
          ref_id: "three-act-outline",
          ui: {}
        }
      ],
      edges: [
        { id: "edge-1", from: "root-1", to: "character-1", kind: "default", validation_state: "valid" },
        { id: "edge-2", from: "root-1", to: "region-1", kind: "default", validation_state: "valid" },
        { id: "edge-3", from: "root-1", to: "timeline-1", kind: "default", validation_state: "valid" },
        { id: "edge-4", from: "character-1", to: "output-1", kind: "default", validation_state: "valid" },
        { id: "edge-5", from: "region-1", to: "output-1", kind: "default", validation_state: "valid" },
        { id: "edge-6", from: "timeline-1", to: "output-1", kind: "default", validation_state: "valid" },
        { id: "edge-7", from: "output-1", to: "skill-1", kind: "default", validation_state: "valid" }
      ],
      viewport: { x: 0, y: 0, zoom: 1 }
    };

    const saveResponse = await app.inject({
      method: "PUT",
      url: "/api/worlds/glass-harbor/pack-graphs/glass-harbor-act-one",
      payload: graphPayload
    });

    expect(saveResponse.statusCode).toBe(200);

    const listResponse = await app.inject({
      method: "GET",
      url: "/api/worlds/glass-harbor/pack-graphs"
    });

    expect(listResponse.statusCode).toBe(200);
    expect(listResponse.json()).toEqual(
      expect.arrayContaining([expect.objectContaining({ id: "glass-harbor-act-one" })])
    );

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

    await app.close();
  });

  it("POST /api/worlds/:worldId/images/generate uses image_base_url when set", async () => {
    const dataRoot = await mkdtemp(join(tmpdir(), "world-api-"));
    tempDirs.push(dataRoot);
    const config: AppConfig = { data_root: dataRoot };
    const app = buildApp(config);

    await app.inject({
      method: "POST",
      url: "/api/worlds",
      payload: {
        title: "Test World",
        summary: "",
        default_language: "zh-CN"
      }
    });

    await app.inject({
      method: "PUT",
      url: "/api/settings",
      payload: {
        provider: "openai-compatible",
        baseUrl: "https://llm.example/v1",
        model: "deepseek-chat",
        apiKey: "llm-key",
        preset: "custom",
        image_base_url: "http://127.0.0.1:19999",
        image_api_key: "img-key"
      }
    });

    const response = await app.inject({
      method: "POST",
      url: "/api/worlds/test-world/images/generate",
      payload: {
        prompt: "a glowing sword",
        provider: "openai-images"
      }
    });

    // Should fail with 500 (connection refused to 127.0.0.1:19999, not llm.example)
    expect(response.statusCode).toBe(500);

    await app.close();
  });

  it("POST /api/worlds/:worldId/images/generate uses the full configured ComfyUI URL as-is", async () => {
    const dataRoot = await mkdtemp(join(tmpdir(), "world-api-"));
    tempDirs.push(dataRoot);
    const config: AppConfig = { data_root: dataRoot };
    const app = buildApp(config);
    let capturedPromptPath = "";
    let capturedPrompt = "";
    let generatedImageUrl = "";
    const imageBytes = Buffer.from(
      "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9Wn2WJcAAAAASUVORK5CYII=",
      "base64"
    );

    const comfyUiServer = createServer((request, response) => {
      if (request.url === "/generated/comfy-image.png") {
        response.writeHead(200, { "Content-Type": "image/png" });
        response.end(imageBytes);
        return;
      }

      capturedPromptPath = request.url ?? "";

      const chunks: Buffer[] = [];

      request.on("data", (chunk) => {
        chunks.push(Buffer.from(chunk));
      });
      request.on("end", () => {
        const body = JSON.parse(Buffer.concat(chunks).toString("utf8")) as { prompt?: string };
        capturedPrompt = body.prompt ?? "";
        response.writeHead(200, { "Content-Type": "application/json" });
        response.end(JSON.stringify({ url: generatedImageUrl }));
      });
    });

    await new Promise<void>((resolve) => {
      comfyUiServer.listen(0, "127.0.0.1", () => resolve());
    });

    const address = comfyUiServer.address();

    if (!address || typeof address === "string") {
      throw new Error("Failed to bind ComfyUI test server.");
    }

    generatedImageUrl = `http://127.0.0.1:${address.port}/generated/comfy-image.png`;

    await app.inject({
      method: "POST",
      url: "/api/worlds",
      payload: {
        title: "Test World",
        summary: "",
        default_language: "zh-CN"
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
        preset: "custom",
        comfyui_url: `http://127.0.0.1:${address.port}/custom-comfy-endpoint`,
        image_model: ""
      }
    });

    const response = await app.inject({
      method: "POST",
      url: "/api/worlds/test-world/images/generate",
      payload: {
        prompt: "a glowing sword",
        provider: "comfyui"
      }
    });

    expect(response.statusCode).toBe(200);
    const body = response.json() as { url: string };
    expect(body.url).toMatch(/^\/api\/worlds\/test-world\/assets\/.+\.png$/);
    expect(capturedPromptPath).toBe("/custom-comfy-endpoint");
    expect(capturedPrompt).toBe("a glowing sword");
    const assetResponse = await app.inject({
      method: "GET",
      url: body.url
    });
    expect(assetResponse.statusCode).toBe(200);
    expect(assetResponse.headers["content-type"]).toContain("image/png");

    await new Promise<void>((resolve, reject) => {
      comfyUiServer.close((error) => {
        if (error) {
          reject(error);
          return;
        }

        resolve();
      });
    });
    await app.close();
  });

  it("POST /api/worlds/:worldId/images/generate resolves relative ComfyUI image URLs", async () => {
    const dataRoot = await mkdtemp(join(tmpdir(), "world-api-"));
    tempDirs.push(dataRoot);
    const config: AppConfig = { data_root: dataRoot };
    const app = buildApp(config);
    let capturedImagePath = "";
    const imageBytes = Buffer.from(
      "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9Wn2WJcAAAAASUVORK5CYII=",
      "base64"
    );

    const comfyUiServer = createServer((request, response) => {
      if (request.url === "/view?filename=generated.png&type=output") {
        capturedImagePath = request.url ?? "";
        response.writeHead(200, { "Content-Type": "image/png" });
        response.end(imageBytes);
        return;
      }

      response.writeHead(200, { "Content-Type": "application/json" });
      response.end(JSON.stringify({ url: "/view?filename=generated.png&type=output" }));
    });

    await new Promise<void>((resolve) => {
      comfyUiServer.listen(0, "127.0.0.1", () => resolve());
    });

    const address = comfyUiServer.address();

    if (!address || typeof address === "string") {
      throw new Error("Failed to bind ComfyUI test server.");
    }

    await app.inject({
      method: "POST",
      url: "/api/worlds",
      payload: {
        title: "Test World",
        summary: "",
        default_language: "zh-CN"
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
        preset: "custom",
        comfyui_url: `http://127.0.0.1:${address.port}/prompt`,
        image_model: ""
      }
    });

    const response = await app.inject({
      method: "POST",
      url: "/api/worlds/test-world/images/generate",
      payload: {
        prompt: "a glowing sword",
        provider: "comfyui"
      }
    });

    expect(response.statusCode).toBe(200);
    const body = response.json() as { url: string };
    expect(body.url).toMatch(/^\/api\/worlds\/test-world\/assets\/.+\.png$/);
    expect(capturedImagePath).toBe("/view?filename=generated.png&type=output");
    const assetResponse = await app.inject({
      method: "GET",
      url: body.url
    });
    expect(assetResponse.statusCode).toBe(200);
    expect(assetResponse.headers["content-type"]).toContain("image/png");

    await new Promise<void>((resolve, reject) => {
      comfyUiServer.close((error) => {
        if (error) {
          reject(error);
          return;
        }

        resolve();
      });
    });
    await app.close();
  });

  it("POST /api/worlds/:worldId/images/generate builds ComfyUI view URLs from image descriptors", async () => {
    const dataRoot = await mkdtemp(join(tmpdir(), "world-api-"));
    tempDirs.push(dataRoot);
    const config: AppConfig = { data_root: dataRoot };
    const app = buildApp(config);
    let capturedImagePath = "";
    const imageBytes = Buffer.from(
      "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9Wn2WJcAAAAASUVORK5CYII=",
      "base64"
    );

    const comfyUiServer = createServer((request, response) => {
      if (request.url === "/view?filename=generated.png&subfolder=portraits&type=output") {
        capturedImagePath = request.url ?? "";
        response.writeHead(200, { "Content-Type": "image/png" });
        response.end(imageBytes);
        return;
      }

      response.writeHead(200, { "Content-Type": "application/json" });
      response.end(
        JSON.stringify({
          images: [
            {
              filename: "generated.png",
              subfolder: "portraits",
              type: "output"
            }
          ]
        })
      );
    });

    await new Promise<void>((resolve) => {
      comfyUiServer.listen(0, "127.0.0.1", () => resolve());
    });

    const address = comfyUiServer.address();

    if (!address || typeof address === "string") {
      throw new Error("Failed to bind ComfyUI test server.");
    }

    await app.inject({
      method: "POST",
      url: "/api/worlds",
      payload: {
        title: "Test World",
        summary: "",
        default_language: "zh-CN"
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
        preset: "custom",
        comfyui_url: `http://127.0.0.1:${address.port}/prompt`,
        image_model: ""
      }
    });

    const response = await app.inject({
      method: "POST",
      url: "/api/worlds/test-world/images/generate",
      payload: {
        prompt: "a glowing sword",
        provider: "comfyui"
      }
    });

    expect(response.statusCode).toBe(200);
    const body = response.json() as { url: string };
    expect(body.url).toMatch(/^\/api\/worlds\/test-world\/assets\/.+\.png$/);
    expect(capturedImagePath).toBe("/view?filename=generated.png&subfolder=portraits&type=output");
    const assetResponse = await app.inject({
      method: "GET",
      url: body.url
    });
    expect(assetResponse.statusCode).toBe(200);
    expect(assetResponse.headers["content-type"]).toContain("image/png");

    await new Promise<void>((resolve, reject) => {
      comfyUiServer.close((error) => {
        if (error) {
          reject(error);
          return;
        }

        resolve();
      });
    });
    await app.close();
  });

  it("POST /api/worlds/:worldId/images/generate uses the full configured OpenAI image endpoint as-is", async () => {
    const dataRoot = await mkdtemp(join(tmpdir(), "world-api-"));
    tempDirs.push(dataRoot);
    const config: AppConfig = { data_root: dataRoot };
    const app = buildApp(config);
    let capturedPath = "";
    const imageBytes = Buffer.from(
      "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9Wn2WJcAAAAASUVORK5CYII=",
      "base64"
    );
    let generatedImageUrl = "";

    const imageServer = createServer((request, response) => {
      capturedPath = request.url ?? "";

      if (request.url === "/generated/openai-image.png") {
        response.writeHead(200, { "Content-Type": "image/png" });
        response.end(imageBytes);
        return;
      }

      response.writeHead(200, { "Content-Type": "application/json" });
      response.end(
        JSON.stringify({
          data: [{ url: generatedImageUrl }]
        })
      );
    });

    await new Promise<void>((resolve) => {
      imageServer.listen(0, "127.0.0.1", () => resolve());
    });

    const address = imageServer.address();

    if (!address || typeof address === "string") {
      throw new Error("Failed to bind image test server.");
    }

    generatedImageUrl = `http://127.0.0.1:${address.port}/generated/openai-image.png`;

    await app.inject({
      method: "POST",
      url: "/api/worlds",
      payload: {
        title: "Test World",
        summary: "",
        default_language: "zh-CN"
      }
    });

    await app.inject({
      method: "PUT",
      url: "/api/settings",
      payload: {
        provider: "openai-compatible",
        baseUrl: "https://llm.example/v1",
        model: "deepseek-chat",
        apiKey: "llm-key",
        preset: "custom",
        image_base_url: `http://127.0.0.1:${address.port}/v1/images/generations`,
        image_api_key: "img-key"
      }
    });

    const response = await app.inject({
      method: "POST",
      url: "/api/worlds/test-world/images/generate",
      payload: {
        prompt: "a glowing sword",
        provider: "openai-images"
      }
    });

    expect(response.statusCode).toBe(200);
    const body = response.json() as { url: string };
    expect(body.url).toMatch(/^\/api\/worlds\/test-world\/assets\/.+\.png$/);
    expect(capturedPath).toBe("/generated/openai-image.png");
    const assetResponse = await app.inject({
      method: "GET",
      url: body.url
    });
    expect(assetResponse.statusCode).toBe(200);
    expect(assetResponse.headers["content-type"]).toContain("image/png");

    await new Promise<void>((resolve, reject) => {
      imageServer.close((error) => {
        if (error) {
          reject(error);
          return;
        }

        resolve();
      });
    });
    await app.close();
  });

  it("POST /api/worlds/:worldId/images/generate normalizes host-only OpenAI image URLs before inlining", async () => {
    const dataRoot = await mkdtemp(join(tmpdir(), "world-api-"));
    tempDirs.push(dataRoot);
    const config: AppConfig = { data_root: dataRoot };
    const app = buildApp(config);

    const imageServer = createServer((request, response) => {
      if (request.url === "/v1/images/generations") {
        response.writeHead(200, { "Content-Type": "application/json" });
        response.end(JSON.stringify({ data: [{ url: "cdn.example.com/test-image.png" }] }));
        return;
      }

      response.writeHead(200, { "Content-Type": "image/png" });
      response.end(
        Buffer.from(
          "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9Wn2WJcAAAAASUVORK5CYII=",
          "base64"
        )
      );
    });

    const originalFetch = globalThis.fetch;
    const fetchMock = vi.fn<typeof fetch>(async (input, init) => {
      const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;

      if (url === "https://cdn.example.com/test-image.png") {
        return new Response(
          Buffer.from(
            "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9Wn2WJcAAAAASUVORK5CYII=",
            "base64"
          ),
          {
            status: 200,
            headers: { "Content-Type": "image/png" }
          }
        );
      }

      return originalFetch(input, init);
    });
    globalThis.fetch = fetchMock;

    await new Promise<void>((resolve) => {
      imageServer.listen(0, "127.0.0.1", () => resolve());
    });

    const address = imageServer.address();

    if (!address || typeof address === "string") {
      throw new Error("Failed to bind image test server.");
    }

    await app.inject({
      method: "POST",
      url: "/api/worlds",
      payload: {
        title: "Test World",
        summary: "",
        default_language: "zh-CN"
      }
    });

    await app.inject({
      method: "PUT",
      url: "/api/settings",
      payload: {
        provider: "openai-compatible",
        baseUrl: "https://llm.example/v1",
        model: "deepseek-chat",
        apiKey: "llm-key",
        preset: "custom",
        image_base_url: `http://127.0.0.1:${address.port}/v1/images/generations`,
        image_api_key: "img-key"
      }
    });

    const response = await app.inject({
      method: "POST",
      url: "/api/worlds/test-world/images/generate",
      payload: {
        prompt: "a glowing sword",
        provider: "openai-images"
      }
    });

    expect(response.statusCode).toBe(200);
    const body = response.json() as { url: string };
    expect(body.url).toMatch(/^\/api\/worlds\/test-world\/assets\/.+\.png$/);
    expect(fetchMock).toHaveBeenCalledWith(
      "https://cdn.example.com/test-image.png",
      expect.objectContaining({
        redirect: "follow"
      })
    );
    const assetResponse = await app.inject({
      method: "GET",
      url: body.url
    });
    expect(assetResponse.statusCode).toBe(200);

    globalThis.fetch = originalFetch;

    await new Promise<void>((resolve, reject) => {
      imageServer.close((error) => {
        if (error) {
          reject(error);
          return;
        }

        resolve();
      });
    });
    await app.close();
  });

  it("POST /api/worlds/:worldId/cards/:cardId/generate-image-prompt returns a prompt string", async () => {
    const dataRoot = await mkdtemp(join(tmpdir(), "world-api-"));
    tempDirs.push(dataRoot);
    const config: AppConfig = { data_root: dataRoot };
    const app = buildApp(config);

    await app.inject({
      method: "POST",
      url: "/api/worlds",
      payload: {
        title: "Ember Reach",
        summary: "A volcanic frontier",
        default_language: "zh-CN"
      }
    });

    await app.inject({
      method: "PUT",
      url: "/api/worlds/ember-reach/cards/char-ashwalker",
      payload: {
        id: "char-ashwalker",
        type: "character",
        title: "Ashwalker",
        summary: "A wanderer who walks through volcanic ash fields.",
        tags: ["wanderer", "volcanic"],
        status: "draft",
        fields: {},
        references: [],
        source: { kind: "user", created_at: "2026-04-13T00:00:00.000Z" }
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
      url: "/api/worlds/ember-reach/cards/char-ashwalker/generate-image-prompt"
    });

    expect(response.statusCode).toBe(200);
    const body = response.json() as { prompt: string };
    expect(typeof body.prompt).toBe("string");
    expect(body.prompt.length).toBeGreaterThan(0);
    expect(body.prompt).toContain("Ashwalker");

    await app.close();
  });

  it("POST /api/worlds/:worldId/characters/:characterId/generate-image-prompt returns a prompt string", async () => {
    const dataRoot = await mkdtemp(join(tmpdir(), "world-api-"));
    tempDirs.push(dataRoot);
    const config: AppConfig = { data_root: dataRoot };
    const app = buildApp(config);

    await app.inject({
      method: "POST",
      url: "/api/worlds",
      payload: {
        title: "Ember Reach",
        summary: "A volcanic frontier",
        default_language: "zh-CN"
      }
    });

    await app.inject({
      method: "PUT",
      url: "/api/worlds/ember-reach/characters/ashwalker",
      payload: {
        id: "ashwalker",
        kind: "character",
        name: "Ashwalker",
        summary: "A wanderer who walks through volcanic ash fields.",
        status: "draft",
        basics: {
          aliases: [],
          gender: "",
          age: "",
          identity: "Ranger",
          faction_ids: [],
          origin_region_id: null,
          race_or_type: "Human"
        },
        appearance: {
          description: "Ash-stained cloak and ember-lit eyes.",
          body_shape: "",
          outfit: "Travel-worn ranger leathers",
          signature_items: ["obsidian spear"],
          habits: ""
        },
        personality: {
          traits: ["stoic", "watchful"],
          core_desire: "",
          core_fear: "",
          belief: "",
          weakness: "",
          core_conflict: ""
        },
        background: {
          history: "",
          key_events: [],
          trauma_or_turning_points: [],
          current_position_origin: "Ember Reach"
        },
        relationships: [],
        attributes: {
          strength: 3,
          constitution: 3,
          technique: 3,
          intelligence: 3,
          faith: 3,
          charisma: 3
        },
        current_state: {
          physical_state: "",
          mental_state: "",
          disability_or_abnormality: "",
          current_situation: ""
        },
        knowledge_bindings: [],
        grid_inventory: {
          version: 1,
          containers: [],
          entries: []
        },
        resources: {
          wealth: ""
        },
        vitals: {
          hp_current: 10,
          hp_max: 10,
          mp_current: 0,
          mp_max: 0
        },
        skills: [],
        inventory: [],
        created_at: "2026-04-13T00:00:00.000Z",
        updated_at: "2026-04-13T00:00:00.000Z"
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
      url: "/api/worlds/ember-reach/characters/ashwalker/generate-image-prompt"
    });

    expect(response.statusCode).toBe(200);
    const body = response.json() as { prompt: string };
    expect(typeof body.prompt).toBe("string");
    expect(body.prompt.length).toBeGreaterThan(0);
    expect(body.prompt).toContain("Ashwalker");

    await app.close();
  });
});
