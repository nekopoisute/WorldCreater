import { describe, expect, it } from "vitest";
import type { WorldMapRecord } from "../lib/api-client";
import { normalizeMapDocument } from "../pages/map-editor-page";

describe("normalizeMapDocument", () => {
  it("fills missing legacy map layers before the editor uses them", () => {
    const legacyMap = {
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
      markers: [
        {
          id: "port-1",
          kind: "port",
          x: 320,
          y: 220,
          name: "Glass Harbor"
        },
        {
          id: "peak-1",
          kind: "mountain",
          x: 520,
          y: 260,
          name: "Storm Crown"
        }
      ]
    } as unknown as WorldMapRecord;

    const normalized = normalizeMapDocument(legacyMap) as WorldMapRecord & {
      rivers: Array<unknown>;
    };

    expect(normalized.rivers).toEqual([]);
    expect(normalized.regions).toEqual([]);
    expect(normalized.labels).toEqual([]);
    expect(normalized.assets).toEqual([]);
    expect(normalized.settlements).toEqual([
      expect.objectContaining({
        id: "port-1",
        kind: "port",
        name: "Glass Harbor"
      })
    ]);
    expect(normalized.markers).toEqual([
      expect.objectContaining({
        id: "peak-1",
        kind: "mountain",
        name: "Storm Crown"
      })
    ]);
  });
});
