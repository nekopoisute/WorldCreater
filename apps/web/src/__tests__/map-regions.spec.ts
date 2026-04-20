import { describe, expect, it } from "vitest";
import type { RiverEnabledMap } from "../lib/map-rivers";
import {
  createEmptyRegion,
  ensureViewportForPoint,
  erodeRegion,
  normalizeRegion,
  paintRegion
} from "../lib/map-regions";

const viewport = { width: 320, height: 220 };

function createMap(): RiverEnabledMap {
  return {
    id: "map-1",
    world_id: "world-1",
    title: "Atlas",
    seed: 7,
    style: "parchment",
    viewport,
    landmasses: [],
    river_layer: {
      stamps: []
    },
    rivers: [],
    regions: [
      createEmptyRegion(viewport, 0, "region-a"),
      createEmptyRegion(viewport, 1, "region-b")
    ],
    markers: [],
    settlements: [],
    resources: [],
    labels: [],
    assets: []
  };
}

describe("map regions", () => {
  it("paints directly onto the blank canvas without requiring legacy land tiles", () => {
    const map = createMap();
    const painted = paintRegion(map, "region-a", [24, 24], 28);
    const region = normalizeRegion(
      painted.regions.find((entry) => entry.id === "region-a")!,
      viewport,
      0
    );

    expect(region.grid?.cells.some((cell) => cell === 1)).toBe(true);
  });

  it("reassigns territory so regions stay mutually exclusive", () => {
    const map = createMap();
    const firstPass = paintRegion(map, "region-a", [120, 104], 44);
    const secondPass = paintRegion(firstPass, "region-b", [120, 104], 44);
    const regionA = normalizeRegion(
      secondPass.regions.find((entry) => entry.id === "region-a")!,
      viewport,
      0
    );
    const regionB = normalizeRegion(
      secondPass.regions.find((entry) => entry.id === "region-b")!,
      viewport,
      1
    );

    const overlap = regionA.grid!.cells.some(
      (cell, index) => cell === 1 && regionB.grid!.cells[index] === 1
    );

    expect(regionA.grid!.cells.some((cell) => cell === 1)).toBe(false);
    expect(regionB.grid!.cells.some((cell) => cell === 1)).toBe(true);
    expect(overlap).toBe(false);
  });

  it("erodes a region from the brush edge instead of the center core", () => {
    const map = createMap();
    const painted = paintRegion(map, "region-a", [120, 104], 48);
    const eroded = erodeRegion(painted, "region-a", [120, 104], 48);
    const region = normalizeRegion(
      eroded.regions.find((entry) => entry.id === "region-a")!,
      viewport,
      0
    );
    const centerColumn = Math.floor(120 / region.grid!.cell_size);
    const centerRow = Math.floor(104 / region.grid!.cell_size);
    const centerIndex = centerRow * region.grid!.width + centerColumn;

    expect(region.grid!.cells[centerIndex]).toBe(1);
    expect(region.grid!.cells.some((cell) => cell === 0)).toBe(true);
  });

  it("expands the workspace when interaction reaches the viewport edge", () => {
    const map = createMap();
    const ensured = ensureViewportForPoint(map, [viewport.width + 80, viewport.height + 64]);

    expect(ensured.map.viewport.width).toBeGreaterThan(viewport.width);
    expect(ensured.map.viewport.height).toBeGreaterThan(viewport.height);
    expect(ensured.point[0]).toBeLessThan(ensured.map.viewport.width);
    expect(ensured.point[1]).toBeLessThan(ensured.map.viewport.height);
  });
});
