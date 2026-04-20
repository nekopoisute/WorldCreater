import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { createProject, listAiSkills, saveAiSkill } from "../index";

describe("ai skill repository", () => {
  const tempDirs: string[] = [];

  afterEach(async () => {
    await Promise.all(tempDirs.map((dir) => rm(dir, { recursive: true, force: true })));
    tempDirs.length = 0;
  });

  it("saves and lists ai skills from the dedicated skills directory", async () => {
    const dataRoot = await mkdtemp(join(tmpdir(), "world-ai-skill-repository-"));
    tempDirs.push(dataRoot);

    const project = await createProject(dataRoot, {
      title: "Skyfall",
      summary: "",
      default_language: "zh-CN"
    });

    await saveAiSkill(project.root_dir, {
      id: "expand-card",
      kind: "ai-skill",
      title: "Expand Character",
      prompt: "Create a deeper profile for the selected character.",
      output_format: "markdown"
    });

    const skills = await listAiSkills(project.root_dir);
    expect(skills.map((entry) => entry.title)).toEqual(["Expand Character"]);
  });
});
