import { mkdtemp, readFile, rm } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { afterEach, describe, expect, it } from "vitest";
import { createWorld, deleteMap, getMap, listMaps, saveMap } from "../index";

describe("map repository", () => {
  const tempDirs: string[] = [];

  afterEach(async () => {
    await Promise.all(tempDirs.map((dir) => rm(dir, { recursive: true, force: true })));
    tempDirs.length = 0;
  });

  it("saves, loads, lists, and deletes world maps", async () => {
    const dataRoot = await mkdtemp(join(tmpdir(), "world-maps-"));
    tempDirs.push(dataRoot);

    const world = await createWorld(dataRoot, {
      title: "Glass Harbor",
      summary: "",
      default_language: "zh-CN"
    });

    const saved = await saveMap(world.root_dir, {
      id: "glass-harbor-atlas",
      world_id: world.id,
      title: "Glass Harbor Atlas",
      seed: 42,
      style: "parchment",
      viewport: {
        width: 1600,
        height: 900
      },
      landmasses: [
        {
          id: "mainland",
          grid: {
            origin_x: 96,
            origin_y: 96,
            cell_size: 8,
            width: 8,
            height: 8,
            cells: [
              0, 0, 1, 1, 1, 0, 0, 0,
              0, 1, 1, 1, 1, 1, 0, 0,
              1, 1, 1, 1, 1, 1, 1, 0,
              1, 1, 1, 1, 1, 1, 1, 0,
              0, 1, 1, 1, 1, 1, 0, 0,
              0, 0, 1, 1, 1, 0, 0, 0,
              0, 0, 0, 1, 0, 0, 0, 0,
              0, 0, 0, 0, 0, 0, 0, 0
            ]
          },
          points: [
            [100, 100],
            [420, 120],
            [260, 360]
          ]
        }
      ],
      river_layer: {
        stamps: [
          {
            x: 220,
            y: 180,
            radius: 18,
            flow: 1,
            jitterSeed: 3
          }
        ]
      },
      regions: [],
      markers: [],
      settlements: [
        {
          id: "glass-harbor-city",
          kind: "city",
          x: 280,
          y: 220,
          name: "Glass Harbor"
        }
      ],
      resources: [],
      labels: [
        {
          id: "label-mainland",
          text: "Western Reach",
          x: 240,
          y: 160
        }
      ],
      assets: []
    });

    expect(saved.updated_at).toMatch(/20\d\d/);
    await expect(getMap(world.root_dir, "glass-harbor-atlas")).resolves.toEqual(saved);
    await expect(listMaps(world.root_dir)).resolves.toEqual([saved]);

    const manifestRaw = await readFile(join(world.root_dir, "world.json"), "utf-8");
    const manifest = JSON.parse(manifestRaw) as { updated_at: string };
    expect(manifest.updated_at).toBe(saved.updated_at);

    await expect(deleteMap(world.root_dir, "glass-harbor-atlas")).resolves.toEqual({
      deleted_id: "glass-harbor-atlas"
    });
    await expect(listMaps(world.root_dir)).resolves.toEqual([]);
  });
});
