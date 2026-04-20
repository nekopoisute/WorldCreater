import { describe, expect, it } from "vitest";
import {
  erodeLandmass,
  getErosionEdgeBandWidth,
  getLandmassCenter,
  scaleLandmass,
  translateLandmass
} from "../lib/map-geometry";

const viewport = { width: 1600, height: 900 };
const landmass = {
  id: "landmass-1",
  grid: {
    origin_x: 280,
    origin_y: 240,
    cell_size: 10,
    width: 12,
    height: 10,
    cells: [
      0, 0, 1, 1, 1, 1, 1, 1, 0, 0, 0, 0,
      0, 1, 1, 1, 1, 1, 1, 1, 1, 0, 0, 0,
      1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 0, 0,
      1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 0, 0,
      1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 0, 0,
      0, 1, 1, 1, 1, 1, 1, 1, 1, 0, 0, 0,
      0, 0, 1, 1, 1, 1, 1, 1, 0, 0, 0, 0,
      0, 0, 0, 1, 1, 1, 1, 0, 0, 0, 0, 0,
      0, 0, 0, 0, 1, 1, 0, 0, 0, 0, 0, 0,
      0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0
    ]
  },
  points: [
    [300, 260],
    [380, 250],
    [420, 310],
    [390, 360],
    [320, 370],
    [280, 320]
  ] as Array<[number, number]>
};

describe("map geometry", () => {
  it("translates a landmass within the viewport", () => {
    const shifted = translateLandmass(landmass, 80, -40, viewport);

    expect(shifted.grid.origin_x).toBeGreaterThan(landmass.grid.origin_x);
    expect(shifted.grid.origin_y).toBeLessThan(landmass.grid.origin_y);
    expect(shifted.grid.cells.some((cell) => cell === 1)).toBe(true);
  });

  it("scales a landmass around its center", () => {
    const center = getLandmassCenter(landmass);
    const scaled = scaleLandmass(landmass, 1.2, viewport);
    const nextCenter = getLandmassCenter(scaled);

    expect(nextCenter[0]).toBeCloseTo(center[0], 0);
    expect(nextCenter[1]).toBeCloseTo(center[1], 0);
    expect(scaled.grid.width).toBeGreaterThanOrEqual(landmass.grid.width);
  });

  it("erodes coastline cells locally without deleting the whole landmass", () => {
    const eroded = erodeLandmass(landmass, [360, 260], 72, 28, 0.12, viewport);
    const remaining = eroded.grid.cells.filter((cell) => cell === 1).length;

    expect(remaining).toBeLessThan(landmass.grid.cells.filter((cell) => cell === 1).length);
    expect(remaining).toBeGreaterThan(12);
  });

  it("changes the erosion profile when noise bias is enabled", () => {
    const smooth = erodeLandmass(landmass, [360, 260], 72, 28, 0, viewport);
    const noisy = erodeLandmass(landmass, [360, 260], 72, 28, 0.6, viewport);

    expect(noisy.grid.cells).not.toEqual(smooth.grid.cells);
  });

  it("only erodes along the brush edge band, not under the brush center", () => {
    const brushCenter: [number, number] = [360, 260];
    const radius = 72;
    const strength = 28;
    const eroded = erodeLandmass(landmass, brushCenter, radius, strength, 0.12, viewport);
    const innerRadius = radius - getErosionEdgeBandWidth(radius, strength, landmass.grid.cell_size);
    const removedIndices = landmass.grid.cells
      .map((cell, index) => ({ cell, index }))
      .filter(({ cell, index }) => cell === 1 && eroded.grid.cells[index] === 0)
      .map(({ index }) => index);

    expect(removedIndices.length).toBeGreaterThan(0);

    for (const index of removedIndices) {
      const row = Math.floor(index / landmass.grid.width);
      const column = index % landmass.grid.width;
      const sampleX =
        landmass.grid.origin_x + column * landmass.grid.cell_size + landmass.grid.cell_size / 2;
      const sampleY =
        landmass.grid.origin_y + row * landmass.grid.cell_size + landmass.grid.cell_size / 2;
      const distance = Math.hypot(sampleX - brushCenter[0], sampleY - brushCenter[1]);

      expect(distance).toBeGreaterThanOrEqual(innerRadius);
      expect(distance).toBeLessThanOrEqual(radius);
    }
  });

  it("does not erode when the coast sits under the brush center instead of its edge", () => {
    const untouched = erodeLandmass(landmass, [360, 260], 120, 28, 0.12, viewport);

    expect(untouched.grid.cells).toEqual(landmass.grid.cells);
  });
});
