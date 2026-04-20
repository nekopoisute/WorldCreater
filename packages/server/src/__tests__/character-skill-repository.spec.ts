import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { createProject, listCharacterSkills, saveCharacterSkill } from "../index";

describe("character skill repository", () => {
  const tempDirs: string[] = [];

  afterEach(async () => {
    await Promise.all(tempDirs.map((dir) => rm(dir, { recursive: true, force: true })));
    tempDirs.length = 0;
  });

  it("saves and lists character skills from the dedicated skills directory", async () => {
    const dataRoot = await mkdtemp(join(tmpdir(), "world-character-skill-repository-"));
    tempDirs.push(dataRoot);

    const project = await createProject(dataRoot, {
      title: "Skyfall",
      summary: "",
      default_language: "zh-CN"
    });

    await saveCharacterSkill(project.root_dir, {
      id: "forensics",
      kind: "character-skill",
      name: "Forensics",
      category: "investigation",
      description: "Read traces left at a scene.",
      prerequisites: "",
      source: "harbor academy",
      restrictions: "",
      created_at: "2026-04-07T00:00:00.000Z"
    });

    const skills = await listCharacterSkills(project.root_dir);
    expect(skills.map((entry) => entry.name)).toEqual(["Forensics"]);
  });
});
