import { mkdtemp, rm } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { afterEach, describe, expect, it } from "vitest";
import { createWorld, listPackGraphs, savePackGraph } from "../index";

describe("pack graph repository", () => {
  const tempDirs: string[] = [];

  afterEach(async () => {
    await Promise.all(tempDirs.map((dir) => rm(dir, { recursive: true, force: true })));
    tempDirs.length = 0;
  });

  it("saves and lists pack graph documents", async () => {
    const dataRoot = await mkdtemp(join(tmpdir(), "world-pack-graphs-v2-"));
    tempDirs.push(dataRoot);

    const world = await createWorld(dataRoot, {
      title: "Glass Harbor",
      summary: "",
      default_language: "zh-CN"
    });

    const saved = await savePackGraph(world.root_dir, {
      id: "glass-harbor-act-one",
      title: "Glass Harbor Act One",
      status: "draft",
      root_node_id: "root-1",
      output_node_id: "output-1",
      nodes: [
        {
          id: "root-1",
          type: "dimension-root",
          position: { x: 0, y: 0 },
          ref_id: null,
          ui: {}
        },
        {
          id: "output-1",
          type: "pack-output",
          position: { x: 400, y: 0 },
          ref_id: null,
          ui: {}
        }
      ],
      edges: [],
      viewport: { x: 0, y: 0, zoom: 1 }
    });

    expect(saved.output_node_id).toBe("output-1");
    await expect(listPackGraphs(world.root_dir)).resolves.toEqual(
      expect.arrayContaining([expect.objectContaining({ id: "glass-harbor-act-one" })])
    );
  });
});
