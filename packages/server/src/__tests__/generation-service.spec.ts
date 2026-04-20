import { mkdtemp, rm } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { afterEach, describe, expect, it } from "vitest";
import {
  createWorld,
  listGenerationTasks,
  runPackSkill,
  savePack,
  saveSkill
} from "../index";

describe("generation service", () => {
  const tempDirs: string[] = [];

  afterEach(async () => {
    await Promise.all(tempDirs.map((dir) => rm(dir, { recursive: true, force: true })));
    tempDirs.length = 0;
  });

  it("creates completed generation tasks with suggestion drafts", async () => {
    const dataRoot = await mkdtemp(join(tmpdir(), "world-generations-v2-"));
    tempDirs.push(dataRoot);

    const world = await createWorld(dataRoot, {
      title: "Glass Harbor",
      summary: "A tide-locked port",
      default_language: "zh-CN"
    });

    await savePack(world.root_dir, {
      id: "harbor-intrigue-pack",
      template_id: "story-starter",
      title: "Harbor Intrigue",
      card_ids: ["warden-lin", "glass-harbor-region"],
      note: "Opening act setup",
      status: "ready"
    });

    await saveSkill(world.root_dir, {
      id: "three-act-outline",
      scope: "pack",
      title: "Generate Three-Act Outline",
      prompt: "Create a three-act outline from the selected card pack.",
      output_format: "markdown"
    });

    const task = await runPackSkill({
      worldRoot: world.root_dir,
      packId: "harbor-intrigue-pack",
      skillId: "three-act-outline",
      generate: async () => ({
        sections: [{ title: "Act I", content: "Arrival." }]
      })
    });

    expect(task.status).toBe("completed");
    expect(task.suggestion_draft).toEqual(
      expect.objectContaining({ sections: expect.any(Array) })
    );

    await expect(listGenerationTasks(world.root_dir)).resolves.toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: task.id,
          target_id: "harbor-intrigue-pack",
          skill_id: "three-act-outline"
        })
      ])
    );
  });
});
