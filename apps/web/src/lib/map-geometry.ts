import { gridToPoints, rasterizeLandmassGrid } from "@world/domain";
import type { WorldMapRecord } from "./api-client";

type MapLandmass = WorldMapRecord["landmasses"][number];
type MapPoint = [number, number];

export function getLandmassPoints(landmass: MapLandmass): MapPoint[] {
  if (landmass.points && landmass.points.length >= 3) {
    return landmass.points;
  }

  return gridToPoints(landmass.grid);
}

export function getLandmassCenter(landmass: MapLandmass): MapPoint {
  const points = getLandmassPoints(landmass);

  if (points.length === 0) {
    return [0, 0];
  }

  const [sumX, sumY] = points.reduce(
    ([accX, accY], [x, y]) => [accX + x, accY + y],
    [0, 0]
  );

  return [sumX / points.length, sumY / points.length];
}

export function translateLandmass(
  landmass: MapLandmass,
  dx: number,
  dy: number,
  viewport: WorldMapRecord["viewport"]
): MapLandmass {
  const nextPoints = getLandmassPoints(landmass).map(([x, y]) => [
    clamp(x + dx, 24, viewport.width - 24),
    clamp(y + dy, 24, viewport.height - 24)
  ] as MapPoint);

  return {
    ...landmass,
    points: nextPoints,
    grid: rasterizeLandmassGrid(nextPoints, viewport, landmass.grid.cell_size)
  };
}

export function scaleLandmass(
  landmass: MapLandmass,
  factor: number,
  viewport: WorldMapRecord["viewport"]
): MapLandmass {
  const points = getLandmassPoints(landmass);
  const center = getLandmassCenter(landmass);
  const clampedFactor = clamp(factor, 0.35, 2.8);
  const nextPoints = points.map(([x, y]) => [
    clamp(center[0] + (x - center[0]) * clampedFactor, 24, viewport.width - 24),
    clamp(center[1] + (y - center[1]) * clampedFactor, 24, viewport.height - 24)
  ] as MapPoint);

  return {
    ...landmass,
    points: nextPoints,
    grid: rasterizeLandmassGrid(nextPoints, viewport, landmass.grid.cell_size)
  };
}

export function erodeLandmass(
  landmass: MapLandmass,
  brushCenter: MapPoint,
  radius: number,
  strength: number,
  noiseBias: number,
  viewport: WorldMapRecord["viewport"]
): MapLandmass {
  const grid = landmass.grid;
  const nextCells = [...grid.cells];
  const radiusSquared = radius * radius;
  const edgeBandWidth = getErosionEdgeBandWidth(radius, strength, grid.cell_size);
  const innerRadius = Math.max(grid.cell_size, radius - edgeBandWidth);
  const innerRadiusSquared = innerRadius * innerRadius;

  for (let row = 0; row < grid.height; row += 1) {
    for (let column = 0; column < grid.width; column += 1) {
      const index = row * grid.width + column;

      if (grid.cells[index] === 0) {
        continue;
      }

      const sampleX = grid.origin_x + column * grid.cell_size + grid.cell_size / 2;
      const sampleY = grid.origin_y + row * grid.cell_size + grid.cell_size / 2;
      const distanceSquared =
        (sampleX - brushCenter[0]) * (sampleX - brushCenter[0]) +
        (sampleY - brushCenter[1]) * (sampleY - brushCenter[1]);

      if (distanceSquared > radiusSquared) {
        continue;
      }

      if (distanceSquared < innerRadiusSquared) {
        continue;
      }

      if (!hasWaterNeighbor(grid, column, row)) {
        continue;
      }

      const distance = Math.sqrt(distanceSquared);
      const normalizedToEdge = clamp((distance - innerRadius) / Math.max(edgeBandWidth, 1), 0, 1);
      const falloff = 0.25 + normalizedToEdge * 0.75;
      const noise = sampleErosionNoise(sampleX, sampleY, column, row);
      const erosionPower = clamp(falloff * (1 + noiseBias * noise), 0, 1.5);
      const threshold = strength / 64;

      if (erosionPower > threshold) {
        nextCells[index] = 0;
      }
    }
  }

  const nextGrid = {
    ...grid,
    cells: pruneSparseCells(nextCells, grid.width, grid.height)
  };
  const nextPoints = gridToPoints(nextGrid).map(([x, y]) => [
    clamp(x, 24, viewport.width - 24),
    clamp(y, 24, viewport.height - 24)
  ] as MapPoint);

  return {
    ...landmass,
    grid: nextGrid,
    points: nextPoints
  };
}

export function getErosionEdgeBandWidth(radius: number, strength: number, cellSize: number): number {
  return clamp(
    Math.max(cellSize * 2, radius * 0.16, strength * 0.65),
    cellSize * 2,
    Math.max(cellSize * 3, radius * 0.35)
  );
}

export function drawLandmassToCanvas(
  context: CanvasRenderingContext2D,
  landmass: MapLandmass,
  palette: {
    landFill: string;
    landStroke: string;
    coastAccent: string;
    coastShadow: string;
  },
  selected: boolean,
  selectionStroke: string
): void {
  const { grid } = landmass;

  context.save();

  for (let row = 0; row < grid.height; row += 1) {
    for (let column = 0; column < grid.width; column += 1) {
      if (grid.cells[row * grid.width + column] === 0) {
        continue;
      }

      const x = grid.origin_x + column * grid.cell_size;
      const y = grid.origin_y + row * grid.cell_size;
      context.fillStyle = palette.landFill;
      context.fillRect(x, y, grid.cell_size, grid.cell_size);
    }
  }

  context.fillStyle = palette.coastShadow;
  context.globalAlpha = 0.14;
  forEachCoastCell(grid, (x, y, size) => {
    context.fillRect(x - 1, y - 1, size + 2, size + 2);
  });

  context.globalAlpha = 1;
  context.fillStyle = selected ? selectionStroke : palette.landStroke;
  forEachCoastCell(grid, (x, y, size) => {
    context.fillRect(x, y, size, size);
  });

  context.fillStyle = palette.coastAccent;
  context.globalAlpha = 0.55;
  forEachCoastCell(grid, (x, y, size, exposedEdges) => {
    if (exposedEdges.top) {
      context.fillRect(x, y, size, 2);
    }
    if (exposedEdges.left) {
      context.fillRect(x, y, 2, size);
    }
  });

  context.restore();
}

export function isPointInsideLandmassGrid(landmass: MapLandmass, point: MapPoint): boolean {
  const grid = landmass.grid;
  const column = Math.floor((point[0] - grid.origin_x) / grid.cell_size);
  const row = Math.floor((point[1] - grid.origin_y) / grid.cell_size);

  if (column < 0 || column >= grid.width || row < 0 || row >= grid.height) {
    return false;
  }

  return grid.cells[row * grid.width + column] === 1;
}

function hasWaterNeighbor(
  grid: MapLandmass["grid"],
  column: number,
  row: number
): boolean {
  const offsets = [
    [-1, 0],
    [1, 0],
    [0, -1],
    [0, 1]
  ];

  return offsets.some(([dx, dy]) => {
    const nextColumn = column + dx;
    const nextRow = row + dy;

    if (
      nextColumn < 0 ||
      nextColumn >= grid.width ||
      nextRow < 0 ||
      nextRow >= grid.height
    ) {
      return true;
    }

    return grid.cells[nextRow * grid.width + nextColumn] === 0;
  });
}

function pruneSparseCells(cells: number[], width: number, height: number): number[] {
  return cells.map((cell, index) => {
    if (cell === 0) {
      return 0;
    }

    const row = Math.floor(index / width);
    const column = index % width;
    let neighbors = 0;

    for (let dy = -1; dy <= 1; dy += 1) {
      for (let dx = -1; dx <= 1; dx += 1) {
        if (dx === 0 && dy === 0) {
          continue;
        }

        const nextColumn = column + dx;
        const nextRow = row + dy;

        if (
          nextColumn < 0 ||
          nextColumn >= width ||
          nextRow < 0 ||
          nextRow >= height
        ) {
          continue;
        }

        if (cells[nextRow * width + nextColumn] === 1) {
          neighbors += 1;
        }
      }
    }

    return neighbors === 0 ? 0 : 1;
  });
}

function forEachCoastCell(
  grid: MapLandmass["grid"],
  callback: (
    x: number,
    y: number,
    size: number,
    exposedEdges: { top: boolean; right: boolean; bottom: boolean; left: boolean }
  ) => void
): void {
  for (let row = 0; row < grid.height; row += 1) {
    for (let column = 0; column < grid.width; column += 1) {
      if (grid.cells[row * grid.width + column] === 0) {
        continue;
      }

      const exposedEdges = {
        top: row === 0 || grid.cells[(row - 1) * grid.width + column] === 0,
        right: column === grid.width - 1 || grid.cells[row * grid.width + column + 1] === 0,
        bottom: row === grid.height - 1 || grid.cells[(row + 1) * grid.width + column] === 0,
        left: column === 0 || grid.cells[row * grid.width + column - 1] === 0
      };

      if (!exposedEdges.top && !exposedEdges.right && !exposedEdges.bottom && !exposedEdges.left) {
        continue;
      }

      callback(
        grid.origin_x + column * grid.cell_size,
        grid.origin_y + row * grid.cell_size,
        grid.cell_size,
        exposedEdges
      );
    }
  }
}

function sampleErosionNoise(x: number, y: number, column: number, row: number): number {
  const waveA = Math.sin(x * 0.07 + column * 0.53);
  const waveB = Math.cos(y * 0.09 - row * 0.41);
  const waveC = Math.sin((x + y) * 0.025 + (column + row) * 0.72);
  return (waveA * 0.45 + waveB * 0.35 + waveC * 0.2) * 0.85;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}
