import { mkdtemp, readFile, rm, stat } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { afterEach, describe, expect, it } from "vitest";
import { createWorld, deleteWorld, listWorlds } from "../index";

describe("world-service persistence", () => {
  const tempDirs: string[] = [];

  afterEach(async () => {
    await Promise.all(tempDirs.map((dir) => rm(dir, { recursive: true, force: true })));
    tempDirs.length = 0;
  });

  it("creates a v2 world with world card and workspace directories", async () => {
    const dataRoot = await mkdtemp(join(tmpdir(), "world-server-v2-"));
    tempDirs.push(dataRoot);

    const world = await createWorld(dataRoot, {
      title: "Glass Harbor",
      summary: "A tide-locked port",
      default_language: "zh-CN"
    });

    expect(world.id).toBe("glass-harbor");
    expect(world.schema_version).toBe(2);
    expect(world.root_dir).toBe(join(dataRoot, "glass-harbor"));
    expect(world.dashboard.featured_card_ids).toEqual([]);

    const manifestRaw = await readFile(join(world.root_dir, "world.json"), "utf-8");
    const manifest = JSON.parse(manifestRaw) as { title: string };
    expect(manifest.title).toBe("Glass Harbor");

    const expectedDirs = [
      "cards/world",
      "cards/regions",
      "cards/factions",
      "cards/characters",
      "cards/events",
      "cards/rules",
      "cards/abilities",
      "cards/custom",
      "dimensions",
      "packs",
      "skills",
      "generations",
      "assets"
    ];

    for (const relativePath of expectedDirs) {
      const info = await stat(join(world.root_dir, relativePath));
      expect(info.isDirectory()).toBe(true);
    }
  });

  it("deletes a world directory and removes it from the world list", async () => {
    const dataRoot = await mkdtemp(join(tmpdir(), "world-server-v2-"));
    tempDirs.push(dataRoot);

    const world = await createWorld(dataRoot, {
      title: "Glass Harbor",
      summary: "A tide-locked port",
      default_language: "zh-CN"
    });

    await expect(stat(world.root_dir)).resolves.toBeTruthy();

    const result = await deleteWorld(dataRoot, "glass-harbor");

    expect(result).toEqual({ deleted_id: "glass-harbor" });
    await expect(stat(world.root_dir)).rejects.toMatchObject({ code: "ENOENT" });
    await expect(listWorlds(dataRoot)).resolves.toEqual([]);
  });
});
