import { mkdir, mkdtemp, readFile, rm, stat, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { afterEach, describe, expect, it } from "vitest";
import {
  createProject,
  getModulePath,
  listProjects,
  saveModule,
  updateProject
} from "../index";

describe("project-service persistence", () => {
  const tempDirs: string[] = [];

  afterEach(async () => {
    await Promise.all(tempDirs.map((dir) => rm(dir, { recursive: true, force: true })));
    tempDirs.length = 0;
  });

  it("createProject creates project directories and writes project.json", async () => {
    const dataRoot = await mkdtemp(join(tmpdir(), "world-server-"));
    tempDirs.push(dataRoot);

    const project = await createProject(dataRoot, {
      title: "Storm Court",
      summary: "A sea kingdom",
      default_language: "en-US"
    });

    expect(project.id).toBe("storm-court");
    expect(project.root_dir).toBe(join(dataRoot, "storm-court"));

    const manifestPath = join(project.root_dir, "project.json");
    const manifestRaw = await readFile(manifestPath, "utf-8");
    const manifest = JSON.parse(manifestRaw) as { title: string };
    expect(manifest.title).toBe("Storm Court");

    const expectedDirs = [
      "modules/characters",
      "modules/rules",
      "modules/geography",
      "modules/civilizations",
      "derived/factions",
      "derived/characters",
      "derived/events",
      "indexes",
      "assets"
    ];

    for (const relativePath of expectedDirs) {
      const dirPath = join(project.root_dir, relativePath);
      const info = await stat(dirPath);
      expect(info.isDirectory()).toBe(true);
    }
  });

  it("saveModule stores rule module and getModulePath resolves location", async () => {
    const dataRoot = await mkdtemp(join(tmpdir(), "world-server-"));
    tempDirs.push(dataRoot);

    const project = await createProject(dataRoot, {
      title: "Archive",
      summary: "",
      default_language: "en-US"
    });

    const saved = await saveModule(project.root_dir, {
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
    });

    const modulePath = getModulePath(project.root_dir, "rule", saved.id);
    expect(modulePath).toBe(join(project.root_dir, "modules", "rules", "rule-blood-oath.json"));

    const moduleRaw = await readFile(modulePath, "utf-8");
    const moduleFile = JSON.parse(moduleRaw) as {
      type: string;
      updated_at: string;
    };
    expect(moduleFile.type).toBe("rule");
    expect(saved.updated_at).toEqual(moduleFile.updated_at);
  });

  it("saveModule stores character modules in the character directory", async () => {
    const dataRoot = await mkdtemp(join(tmpdir(), "world-server-"));
    tempDirs.push(dataRoot);

    const project = await createProject(dataRoot, {
      title: "Archive",
      summary: "",
      default_language: "en-US"
    });

    const saved = await saveModule(project.root_dir, {
      id: "character-lin",
      type: "character",
      title: "Lin",
      summary: "Harbor investigator.",
      parent_id: null,
      tags: ["lead"],
      references: [],
      constraints: [],
      status: "draft",
      content: "Lin keeps the port's ledgers and secrets.",
      source: {
        kind: "user",
        created_at: "2026-04-05T00:00:00.000Z"
      }
    });

    const modulePath = getModulePath(project.root_dir, "character", saved.id);
    expect(modulePath).toBe(join(project.root_dir, "modules", "characters", "character-lin.json"));

    const moduleRaw = await readFile(modulePath, "utf-8");
    const moduleFile = JSON.parse(moduleRaw) as {
      type: string;
      updated_at: string;
    };
    expect(moduleFile.type).toBe("character");
    expect(saved.updated_at).toEqual(moduleFile.updated_at);
  });

  it("listProjects reads manifests under data root", async () => {
    const dataRoot = await mkdtemp(join(tmpdir(), "world-server-"));
    tempDirs.push(dataRoot);

    const oldProjectDir = join(dataRoot, "old-empire");
    const newProjectDir = join(dataRoot, "new-republic");
    await mkdir(oldProjectDir, { recursive: true });
    await mkdir(newProjectDir, { recursive: true });

    await writeFile(
      join(oldProjectDir, "project.json"),
      JSON.stringify({
        id: "old-empire",
        title: "Old Empire",
        summary: "",
        default_language: "en-US",
        schema_version: 1,
        created_at: "2026-04-04T00:00:00.000Z",
        updated_at: "2026-04-04T00:00:00.000Z"
      })
    );
    await writeFile(
      join(newProjectDir, "project.json"),
      JSON.stringify({
        id: "new-republic",
        title: "New Republic",
        summary: "",
        default_language: "en-US",
        schema_version: 1,
        created_at: "2026-04-05T00:00:00.000Z",
        updated_at: "2026-04-05T00:00:00.000Z"
      })
    );

    const projects = await listProjects(dataRoot);
    expect(projects.map((project) => project.id)).toEqual(["new-republic", "old-empire"]);
  });

  it("listProjects returns an empty array when the data root does not exist", async () => {
    const dataRoot = join(tmpdir(), `world-server-missing-${Date.now()}`);

    await expect(listProjects(dataRoot)).resolves.toEqual([]);
  });

  it("createProject creates the data root when it does not exist", async () => {
    const dataRoot = join(tmpdir(), `world-server-create-${Date.now()}`);

    const project = await createProject(dataRoot, {
      title: "Skyfall",
      summary: "Storm-wrapped islands",
      default_language: "zh-CN"
    });

    const manifestRaw = await readFile(
      join(project.root_dir, "project.json"),
      "utf-8"
    );
    const manifest = JSON.parse(manifestRaw) as { id: string };

    expect(manifest.id).toBe("skyfall");
  });

  it("createProject rejects duplicate slug collisions", async () => {
    const dataRoot = await mkdtemp(join(tmpdir(), "world-server-"));
    tempDirs.push(dataRoot);

    const firstProject = await createProject(dataRoot, {
      title: "Storm Court",
      summary: "First",
      default_language: "en-US"
    });

    await expect(
      createProject(dataRoot, {
        title: "storm---court",
        summary: "Second",
        default_language: "en-US"
      })
    ).rejects.toThrow();

    const manifestRaw = await readFile(join(firstProject.root_dir, "project.json"), "utf-8");
    const manifest = JSON.parse(manifestRaw) as { title: string };
    expect(manifest.title).toBe("Storm Court");
  });

  it("saveModule rejects ids that attempt path traversal", async () => {
    const dataRoot = await mkdtemp(join(tmpdir(), "world-server-"));
    tempDirs.push(dataRoot);

    const project = await createProject(dataRoot, {
      title: "Safety",
      summary: "",
      default_language: "en-US"
    });

    const manifestPath = join(project.root_dir, "project.json");
    const beforeManifest = await readFile(manifestPath, "utf-8");

    await expect(
      saveModule(project.root_dir, {
        id: "../../../project",
        type: "rule",
        title: "Bad",
        summary: "",
        parent_id: null,
        tags: [],
        references: [],
        constraints: [],
        status: "draft",
        content: "bad",
        source: {
          kind: "user",
          created_at: "2026-04-05T00:00:00.000Z"
        }
      })
    ).rejects.toThrow();

    const afterManifest = await readFile(manifestPath, "utf-8");
    expect(afterManifest).toBe(beforeManifest);
  });

  it("createProject validation failure does not leave orphaned directory", async () => {
    const dataRoot = await mkdtemp(join(tmpdir(), "world-server-"));
    tempDirs.push(dataRoot);

    await expect(
      createProject(dataRoot, {
        title: "",
        summary: "invalid",
        default_language: "en-US"
      })
    ).rejects.toThrow();

    await expect(stat(join(dataRoot, "project"))).rejects.toThrow();
  });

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
});
