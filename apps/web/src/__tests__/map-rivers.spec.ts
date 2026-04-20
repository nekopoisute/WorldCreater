import { describe, expect, it } from "vitest";
import {
  buildRiverPaintStamps,
  buildRiverLayerFromRivers,
  eraseRiverStrokeFromMap,
  mergeRiverStrokeIntoMap,
  normalizeRiverMap,
  type RiverEnabledMap
} from "../lib/map-rivers";

function createMap(overrides: Partial<RiverEnabledMap> = {}): RiverEnabledMap {
  return {
    id: "glass-harbor",
    world_id: "glass-harbor",
    title: "Glass Harbor",
    seed: 42,
    style: "ink",
    viewport: {
      width: 1200,
      height: 800
    },
    landmasses: [],
    river_layer: {
      stamps: []
    },
    regions: [],
    markers: [],
    settlements: [],
    resources: [],
    labels: [],
    assets: [],
    rivers: [],
    ...overrides
  } as unknown as RiverEnabledMap;
}

describe("map rivers", () => {
  it("merges a new stroke into an existing river when their painted pixels touch", () => {
    const map = createMap({
      rivers: [
        {
          id: "river-main",
          points: [
            [120, 220],
            [200, 240]
          ],
          brush_radius: 24
        }
      ],
      labels: [
        {
          id: "river-main-label",
          text: "Silver Run",
          x: 210,
          y: 230,
          target_id: "river-main"
        }
      ]
    });

    const result = mergeRiverStrokeIntoMap(map, {
      id: "river-new",
      points: [
        [198, 242],
        [280, 290]
      ],
      brush_radius: 22
    });

    expect(result.merged).toBe(true);
    expect(result.mergedRiverId).toBe("river-main");
    expect(result.map.rivers).toHaveLength(1);
    expect(result.map.rivers[0]?.points.length).toBeGreaterThan(2);
    expect(result.map.labels).toEqual([
      expect.objectContaining({
        text: "Silver Run",
        target_id: "river-main"
      })
    ]);
  });

  it("builds non-uniform stamps for the irregular river brush", () => {
    const stamps = buildRiverPaintStamps({
      id: "river-main",
      points: [
        [100, 180],
        [180, 220],
        [260, 240]
      ],
      brush_radius: 18,
      brush_kind: "round"
    });

    expect(stamps.length).toBeGreaterThan(6);
    expect(stamps.every((stamp) => stamp.x % 8 === 4 && stamp.y % 8 === 4)).toBe(true);
    expect(
      new Set(stamps.map((stamp) => Math.round(stamp.opacity * 10))).size
    ).toBeGreaterThan(2);
  });

  it("supports distinct brush silhouettes", () => {
    const round = buildRiverPaintStamps({
      id: "river-round",
      points: [
        [100, 180],
        [180, 220]
      ],
      brush_radius: 18,
      brush_kind: "round"
    });
    const rake = buildRiverPaintStamps({
      id: "river-rake",
      points: [
        [100, 180],
        [180, 220]
      ],
      brush_radius: 18,
      brush_kind: "rake"
    });

    expect(rake.length).not.toBe(round.length);
    expect(
      rake.map((stamp) => `${stamp.x}:${stamp.y}`)
    ).not.toEqual(round.map((stamp) => `${stamp.x}:${stamp.y}`));
  });

  it("serializes editable rivers into a river layer", () => {
    const layer = buildRiverLayerFromRivers([
      {
        id: "river-main",
        points: [
          [100, 180],
          [180, 220]
        ],
        brush_radius: 18,
        brush_kind: "fan"
      }
    ]);

    expect(layer.stamps.length).toBeGreaterThan(0);
    expect(layer.stamps[0]).toEqual(
      expect.objectContaining({
        x: expect.any(Number),
        y: expect.any(Number),
        radius: expect.any(Number),
        flow: expect.any(Number),
        jitterSeed: expect.any(Number)
      })
    );
  });

  it("does not expand river cells when rebuilding from the saved river layer", () => {
    const map = createMap({
      rivers: [
        {
          id: "river-main",
          points: [
            [100, 180],
            [180, 220]
          ],
          brush_radius: 18,
          brush_kind: "fan"
        }
      ]
    });
    const layer = buildRiverLayerFromRivers(map.rivers);
    const normalized = normalizeRiverMap({
      ...map,
      river_layer: layer
    });

    expect(normalized.river_layer.stamps).toHaveLength(layer.stamps.length);
    expect(
      normalized.river_layer.stamps.map(({ x, y, radius, flow }) => ({
        x,
        y,
        radius,
        flow
      }))
    ).toEqual(
      layer.stamps.map(({ x, y, radius, flow }) => ({
        x,
        y,
        radius,
        flow
      }))
    );
  });

  it("erases touched river sections", () => {
    const map = createMap({
      rivers: [
        {
          id: "river-main",
          points: [
            [100, 220],
            [180, 220],
            [260, 220],
            [340, 220]
          ],
          brush_radius: 18,
          brush_kind: "flat"
        }
      ],
      labels: [
        {
          id: "river-main-label",
          text: "Glass Run",
          x: 190,
          y: 200,
          target_id: "river-main"
        }
      ]
    });

    const result = eraseRiverStrokeFromMap(map, {
      id: "erase-1",
      points: [
        [210, 220],
        [250, 220]
      ],
      brush_radius: 28,
      brush_kind: "round"
    });

    expect(result.changed).toBe(true);
    expect(result.map.rivers.length).toBeGreaterThanOrEqual(1);
    expect(result.map.rivers.some((river) => river.points.some(([x]) => x > 260))).toBe(true);
    expect(result.map.river_layer.stamps.some((stamp) => stamp.x < 180)).toBe(true);
  });

  it("erases only overlapping grid cells instead of deleting the whole circular footprint", () => {
    const map = createMap({
      rivers: [
        {
          id: "river-main",
          points: [
            [200, 200],
            [260, 200]
          ],
          brush_radius: 28,
          brush_kind: "round"
        }
      ]
    });
    const beforeLayer = buildRiverLayerFromRivers(map.rivers);
    const beforeStampKeys = new Set(
      beforeLayer.stamps.map((stamp) => `${stamp.x}:${stamp.y}`)
    );

    const result = eraseRiverStrokeFromMap(map, {
      id: "erase-edge",
      points: [[228, 176]],
      brush_radius: 16,
      brush_kind: "round"
    });

    expect(result.changed).toBe(true);
    expect(result.map.river_layer.stamps.length).toBeGreaterThan(0);
    expect(result.map.river_layer.stamps.some((stamp) => stamp.y >= 196)).toBe(true);
    expect(
      [...beforeStampKeys].some((key) => {
        const [, yValue] = key.split(":");
        return Number(yValue) < 188 &&
          !result.map.river_layer.stamps.some((stamp) => `${stamp.x}:${stamp.y}` === key);
      })
    ).toBe(true);
  });
});
