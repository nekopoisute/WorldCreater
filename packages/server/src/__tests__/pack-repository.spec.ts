import { mkdtemp, rm } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { afterEach, describe, expect, it } from "vitest";
import {
  createWorld,
  listPacks,
  listSkills,
  savePack,
  saveSkill
} from "../index";

describe("pack and skill repositories", () => {
  const tempDirs: string[] = [];

  afterEach(async () => {
    await Promise.all(tempDirs.map((dir) => rm(dir, { recursive: true, force: true })));
    tempDirs.length = 0;
  });

  it("stores pack instances without duplicating cards", async () => {
    const dataRoot = await mkdtemp(join(tmpdir(), "world-packs-v2-"));
    tempDirs.push(dataRoot);

    const world = await createWorld(dataRoot, {
      title: "Glass Harbor",
      summary: "A tide-locked port",
      default_language: "zh-CN"
    });

    const savedPack = await savePack(world.root_dir, {
      id: "harbor-intrigue-pack",
      template_id: "story-starter",
      title: "Harbor Intrigue",
      card_ids: ["warden-lin", "glass-harbor-region"],
      note: "Opening act setup",
      status: "ready"
    });

    expect(savedPack.card_ids).toEqual(["warden-lin", "glass-harbor-region"]);

    const savedSkill = await saveSkill(world.root_dir, {
      id: "three-act-outline",
      scope: "pack",
      title: "Generate Three-Act Outline",
      prompt: "Create a three-act outline from the selected card pack.",
      output_format: "markdown"
    });

    expect(savedSkill.scope).toBe("pack");

    await expect(listPacks(world.root_dir)).resolves.toEqual(
      expect.arrayContaining([
        expect.objectContaining({ id: "harbor-intrigue-pack", status: "ready" })
      ])
    );
    await expect(listSkills(world.root_dir)).resolves.toEqual(
      expect.arrayContaining([
        expect.objectContaining({ id: "three-act-outline", scope: "pack" })
      ])
    );
  });
});
