import { mkdtemp, rm } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { afterEach, describe, expect, it } from "vitest";
import { createWorld, listTimelines, saveTimeline } from "../index";

describe("timeline repository", () => {
  const tempDirs: string[] = [];

  afterEach(async () => {
    await Promise.all(tempDirs.map((dir) => rm(dir, { recursive: true, force: true })));
    tempDirs.length = 0;
  });

  it("saves and lists timeline entries", async () => {
    const dataRoot = await mkdtemp(join(tmpdir(), "world-timelines-v2-"));
    tempDirs.push(dataRoot);

    const world = await createWorld(dataRoot, {
      title: "Glass Harbor",
      summary: "",
      default_language: "zh-CN"
    });

    const saved = await saveTimeline(world.root_dir, {
      id: "harbor-crackdown",
      title: "Harbor Crackdown",
      summary: "Inspection week.",
      order: 10
    });

    expect(saved.title).toBe("Harbor Crackdown");
    await expect(listTimelines(world.root_dir)).resolves.toEqual(
      expect.arrayContaining([expect.objectContaining({ id: "harbor-crackdown" })])
    );
  });
});
