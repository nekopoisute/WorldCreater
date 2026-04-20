import { describe, expect, it } from "vitest";
import { generateProceduralLandmasses, mapMarkerSchema, mapRiverLayerSchema } from "../maps";

describe("generateProceduralLandmasses", () => {
  it("is deterministic for the same seed and viewport", () => {
    const first = generateProceduralLandmasses(42, { width: 1600, height: 900 });
    const second = generateProceduralLandmasses(42, { width: 1600, height: 900 });

    expect(second).toEqual(first);
  });

  it("keeps generated coastlines inside the viewport with richer point counts", () => {
    const landmasses = generateProceduralLandmasses(77, { width: 1600, height: 900 });

    expect(landmasses.length).toBeGreaterThan(0);

    for (const landmass of landmasses) {
      expect(landmass.grid.width).toBeGreaterThan(8);
      expect(landmass.grid.height).toBeGreaterThan(8);
      expect(landmass.grid.cells.some((cell) => cell === 1)).toBe(true);
      expect((landmass.points ?? []).length).toBeGreaterThan(24);

      for (const [x, y] of landmass.points ?? []) {
        expect(x).toBeGreaterThanOrEqual(24);
        expect(x).toBeLessThanOrEqual(1576);
        expect(y).toBeGreaterThanOrEqual(24);
        expect(y).toBeLessThanOrEqual(876);
      }
    }
  });

  it("produces different coastlines for different seeds", () => {
    const first = generateProceduralLandmasses(100, { width: 1600, height: 900 });
    const second = generateProceduralLandmasses(101, { width: 1600, height: 900 });

    expect(second).not.toEqual(first);
  });

  it("parses mountain markers", () => {
    const parsed = mapMarkerSchema.parse({
      id: "mountain-1",
      kind: "mountain",
      x: 320,
      y: 240,
      name: "Storm Crown"
    });

    expect(parsed.kind).toBe("mountain");
    expect(parsed.name).toBe("Storm Crown");
  });

  it("parses unified river layer stamps", () => {
    const parsed = mapRiverLayerSchema.parse({
      stamps: [
        {
          x: 320,
          y: 240,
          radius: 18,
          flow: 1,
          jitterSeed: 0
        }
      ]
    });

    expect(parsed.stamps).toEqual([
      {
        x: 320,
        y: 240,
        radius: 18,
        flow: 1,
        jitterSeed: 0
      }
    ]);
  });
});
