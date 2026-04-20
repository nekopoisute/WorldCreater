import { mkdtemp, rm } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { afterEach, describe, expect, it } from "vitest";
import { createWorld, listCards, saveCard } from "../index";

describe("card repository", () => {
  const tempDirs: string[] = [];

  afterEach(async () => {
    await Promise.all(tempDirs.map((dir) => rm(dir, { recursive: true, force: true })));
    tempDirs.length = 0;
  });

  it("persists and reloads typed world cards", async () => {
    const dataRoot = await mkdtemp(join(tmpdir(), "world-cards-v2-"));
    tempDirs.push(dataRoot);

    const world = await createWorld(dataRoot, {
      title: "Glass Harbor",
      summary: "A tide-locked port",
      default_language: "zh-CN"
    });

    const saved = await saveCard(world.root_dir, {
      id: "warden-lin",
      type: "character",
      title: "Lin",
      summary: "",
      tags: [],
      status: "draft",
      fields: {
        basics: { name: "Lin Warden", role: "Inspector" }
      },
      references: [],
      source: {
        kind: "user",
        created_at: "2026-04-06T00:00:00.000Z"
      }
    });

    expect(saved.type).toBe("character");

    await expect(listCards(world.root_dir)).resolves.toEqual(
      expect.arrayContaining([
        expect.objectContaining({ id: "warden-lin", type: "character" })
      ])
    );
  });
});
