import { type MapLandmassGrid } from "@world/domain";
import type { WorldMapRecord } from "./api-client";
import { shiftRiverLayer, type RiverEnabledMap } from "./map-rivers";

type MapPoint = [number, number];
type MapRegion = WorldMapRecord["regions"][number];

export const REGION_GRID_CELL_SIZE = 16;
export const WORKSPACE_PADDING = 320;

const REGION_COLORS = [
  "#c96b4b",
  "#6d8f5b",
  "#4d7ea8",
  "#a67c52",
  "#8b5fbf",
  "#b0547a",
  "#4f9a8d",
  "#c2a33a"
] as const;

export function getDefaultRegionColor(index: number): string {
  return REGION_COLORS[index % REGION_COLORS.length];
}

export function createEmptyRegion(
  viewport: WorldMapRecord["viewport"],
  index: number,
  id = `region-${Date.now()}`
): MapRegion {
  return {
    id,
    name: `Region ${index + 1}`,
    color: getDefaultRegionColor(index),
    polygon: [],
    grid: createViewportRegionGrid(viewport)
  };
}

export function createViewportRegionGrid(
  viewport: WorldMapRecord["viewport"],
  cellSize = REGION_GRID_CELL_SIZE
): MapLandmassGrid {
  return {
    origin_x: 0,
    origin_y: 0,
    cell_size: cellSize,
    width: Math.ceil(viewport.width / cellSize),
    height: Math.ceil(viewport.height / cellSize),
    cells: new Array(Math.ceil(viewport.width / cellSize) * Math.ceil(viewport.height / cellSize)).fill(0)
  };
}

export function normalizeRegion(
  region: MapRegion,
  viewport: WorldMapRecord["viewport"],
  index = 0
): MapRegion {
  const grid = buildViewportRegionGrid(region, viewport);

  return {
    ...region,
    color: region.color ?? getDefaultRegionColor(index),
    grid,
    polygon: getRegionPolygon(grid)
  };
}

export function getRegionCenter(
  region: MapRegion,
  viewport: WorldMapRecord["viewport"]
): MapPoint {
  const grid = buildViewportRegionGrid(region, viewport);
  let count = 0;
  let sumX = 0;
  let sumY = 0;

  forEachFilledCell(grid, (column, row, sampleX, sampleY) => {
    if (grid.cells[row * grid.width + column] === 0) {
      return;
    }

    count += 1;
    sumX += sampleX;
    sumY += sampleY;
  });

  if (count === 0) {
    return [Math.round(viewport.width / 2), Math.round(viewport.height / 2)];
  }

  return [Math.round(sumX / count), Math.round(sumY / count)];
}

export function isPointInsideRegion(
  region: MapRegion,
  viewport: WorldMapRecord["viewport"],
  point: MapPoint
): boolean {
  const grid = buildViewportRegionGrid(region, viewport);
  return isPointInsideGrid(grid, point);
}

export function paintRegion(
  map: RiverEnabledMap,
  regionId: string,
  center: MapPoint,
  radius: number
): RiverEnabledMap {
  return mutateRegion(map, regionId, center, radius, "paint");
}

export function erodeRegion(
  map: RiverEnabledMap,
  regionId: string,
  center: MapPoint,
  radius: number
): RiverEnabledMap {
  return mutateRegion(map, regionId, center, radius, "erode");
}

export function ensureViewportForPoint(
  map: RiverEnabledMap,
  point: MapPoint,
  padding = WORKSPACE_PADDING
): {
  map: RiverEnabledMap;
  point: MapPoint;
  offsetX: number;
  offsetY: number;
} {
  const targetMinX = padding;
  const targetMinY = padding;
  const targetMaxX = map.viewport.width - padding;
  const targetMaxY = map.viewport.height - padding;

  const left = point[0] < targetMinX ? roundExpansion(targetMinX - point[0]) : 0;
  const top = point[1] < targetMinY ? roundExpansion(targetMinY - point[1]) : 0;
  const right = point[0] > targetMaxX ? roundExpansion(point[0] - targetMaxX) : 0;
  const bottom = point[1] > targetMaxY ? roundExpansion(point[1] - targetMaxY) : 0;

  if (left === 0 && top === 0 && right === 0 && bottom === 0) {
    return {
      map,
      point,
      offsetX: 0,
      offsetY: 0
    };
  }

  return {
    map: shiftMapWorkspace(map, left, top, right, bottom),
    point: [point[0] + left, point[1] + top],
    offsetX: left,
    offsetY: top
  };
}

export function ensureViewportForBounds(
  map: RiverEnabledMap,
  bounds: {
    minX: number;
    minY: number;
    maxX: number;
    maxY: number;
  },
  padding = WORKSPACE_PADDING
): {
  map: RiverEnabledMap;
  offsetX: number;
  offsetY: number;
} {
  const targetMinX = padding;
  const targetMinY = padding;
  const targetMaxX = map.viewport.width - padding;
  const targetMaxY = map.viewport.height - padding;

  const left = bounds.minX < targetMinX ? roundExpansion(targetMinX - bounds.minX) : 0;
  const top = bounds.minY < targetMinY ? roundExpansion(targetMinY - bounds.minY) : 0;
  const right = bounds.maxX > targetMaxX ? roundExpansion(bounds.maxX - targetMaxX) : 0;
  const bottom = bounds.maxY > targetMaxY ? roundExpansion(bounds.maxY - targetMaxY) : 0;

  if (left === 0 && top === 0 && right === 0 && bottom === 0) {
    return {
      map,
      offsetX: 0,
      offsetY: 0
    };
  }

  return {
    map: shiftMapWorkspace(map, left, top, right, bottom),
    offsetX: left,
    offsetY: top
  };
}

function getLocalGridBounds(
  grid: MapLandmassGrid,
  center: MapPoint,
  radius: number
): {
  minColumn: number;
  maxColumn: number;
  minRow: number;
  maxRow: number;
} {
  const minColumn = Math.max(
    0,
    Math.floor((center[0] - radius - grid.origin_x) / grid.cell_size)
  );
  const maxColumn = Math.min(
    grid.width - 1,
    Math.floor((center[0] + radius - grid.origin_x) / grid.cell_size)
  );
  const minRow = Math.max(
    0,
    Math.floor((center[1] - radius - grid.origin_y) / grid.cell_size)
  );
  const maxRow = Math.min(
    grid.height - 1,
    Math.floor((center[1] + radius - grid.origin_y) / grid.cell_size)
  );

  return {
    minColumn,
    maxColumn,
    minRow,
    maxRow
  };
}

export function applyRegionStroke(
  map: RiverEnabledMap,
  regionId: string,
  centers: MapPoint[],
  radius: number,
  mode: "paint" | "erode"
): RiverEnabledMap {
  if (centers.length === 0) {
    return map;
  }

  const normalizedRegions = map.regions.map((region, index) =>
    normalizeRegion(region, map.viewport, index)
  );
  const targetIndex = normalizedRegions.findIndex((region) => region.id === regionId);

  if (targetIndex < 0) {
    return map;
  }

  const workingRegions = normalizedRegions.map((region) => ({
    ...region,
    grid: region.grid
      ? {
          ...region.grid,
          cells: [...region.grid.cells]
        }
      : createViewportRegionGrid(map.viewport)
  }));
  const targetGrid = workingRegions[targetIndex].grid;
  const touchedIndices = new Set<number>();
  const radiusSquared = radius * radius;
  const bandWidth = Math.max(targetGrid.cell_size * 2, radius * 0.32);
  const innerRadius = Math.max(0, radius - bandWidth);
  const innerRadiusSquared = innerRadius * innerRadius;

  forEachFilledCell(targetGrid, () => {
    // no-op to satisfy type narrowing for targetGrid in TS
  });

  for (const center of centers) {
    const bounds = getLocalGridBounds(targetGrid, center, radius);

    for (let row = bounds.minRow; row <= bounds.maxRow; row += 1) {
      for (let column = bounds.minColumn; column <= bounds.maxColumn; column += 1) {
        const sampleX = targetGrid.origin_x + column * targetGrid.cell_size + targetGrid.cell_size / 2;
        const sampleY = targetGrid.origin_y + row * targetGrid.cell_size + targetGrid.cell_size / 2;
        const distanceSquared =
          (sampleX - center[0]) * (sampleX - center[0]) +
          (sampleY - center[1]) * (sampleY - center[1]);

        if (distanceSquared > radiusSquared) {
          continue;
        }

        if (mode === "erode" && distanceSquared < innerRadiusSquared) {
          continue;
        }

        touchedIndices.add(row * targetGrid.width + column);
      }
    }
  }

  if (touchedIndices.size === 0) {
    return {
      ...map,
      regions: normalizedRegions
    };
  }

  for (const index of touchedIndices) {
    if (mode === "paint") {
      for (let regionIndex = 0; regionIndex < workingRegions.length; regionIndex += 1) {
        workingRegions[regionIndex].grid.cells[index] = regionIndex === targetIndex ? 1 : 0;
      }
      continue;
    }

    workingRegions[targetIndex].grid.cells[index] = 0;
  }

  return {
    ...map,
    regions: workingRegions.map((region, index) => ({
      ...region,
      color: region.color ?? getDefaultRegionColor(index),
      polygon: getRegionPolygon(region.grid)
    }))
  };
}

function mutateRegion(
  map: RiverEnabledMap,
  regionId: string,
  center: MapPoint,
  radius: number,
  mode: "paint" | "erode"
): RiverEnabledMap {
  return applyRegionStroke(map, regionId, [center], radius, mode);
}

function roundExpansion(value: number): number {
  return Math.ceil(value / REGION_GRID_CELL_SIZE) * REGION_GRID_CELL_SIZE;
}

function shiftMapWorkspace(
  map: RiverEnabledMap,
  left: number,
  top: number,
  right: number,
  bottom: number
): RiverEnabledMap {
  const shiftX = left;
  const shiftY = top;

  return {
    ...map,
    viewport: {
      width: map.viewport.width + left + right,
      height: map.viewport.height + top + bottom
    },
    landmasses: [],
    river_layer: shiftRiverLayer(map.river_layer, shiftX, shiftY),
    rivers: map.rivers.map((river) => ({
      ...river,
      points: river.points.map(([x, y]) => [x + shiftX, y + shiftY] as MapPoint)
    })),
    regions: map.regions.map((region) => ({
      ...region,
      polygon: region.polygon.map(([x, y]) => [x + shiftX, y + shiftY] as MapPoint),
      grid: region.grid
        ? {
            ...region.grid,
            origin_x: region.grid.origin_x + shiftX,
            origin_y: region.grid.origin_y + shiftY
          }
        : undefined
    })),
    markers: map.markers.map((marker) => ({
      ...marker,
      x: marker.x + shiftX,
      y: marker.y + shiftY
    })),
    settlements: map.settlements.map((settlement) => ({
      ...settlement,
      x: settlement.x + shiftX,
      y: settlement.y + shiftY
    })),
    resources: map.resources.map((resource) => ({
      ...resource,
      x: resource.x + shiftX,
      y: resource.y + shiftY
    })),
    labels: map.labels.map((label) => ({
      ...label,
      x: label.x + shiftX,
      y: label.y + shiftY
    })),
    assets: map.assets.map((asset) => ({
      ...asset,
      x: asset.x + shiftX,
      y: asset.y + shiftY
    }))
  };
}

export function drawRegionToCanvas(
  context: CanvasRenderingContext2D,
  region: MapRegion,
  viewport: WorldMapRecord["viewport"],
  selected: boolean,
  selectionStroke: string
): void {
  const grid = buildViewportRegionGrid(region, viewport);

  if (!grid.cells.some((cell) => cell === 1)) {
    return;
  }

  const fill = region.color ?? getDefaultRegionColor(0);
  const stroke = selected ? selectionStroke : fill;

  context.save();
  context.fillStyle = fill;
  context.globalAlpha = selected ? 0.34 : 0.22;

  for (let row = 0; row < grid.height; row += 1) {
    for (let column = 0; column < grid.width; column += 1) {
      if (grid.cells[row * grid.width + column] === 0) {
        continue;
      }

      const x = grid.origin_x + column * grid.cell_size;
      const y = grid.origin_y + row * grid.cell_size;
      context.fillRect(x, y, grid.cell_size, grid.cell_size);
    }
  }

  context.globalAlpha = 1;
  context.fillStyle = stroke;
  forEachBoundaryCell(grid, (x, y, size, edges) => {
    const edgeWidth = selected ? 3 : 2;

    if (edges.top) {
      context.fillRect(x, y, size, edgeWidth);
    }
    if (edges.right) {
      context.fillRect(x + size - edgeWidth, y, edgeWidth, size);
    }
    if (edges.bottom) {
      context.fillRect(x, y + size - edgeWidth, size, edgeWidth);
    }
    if (edges.left) {
      context.fillRect(x, y, edgeWidth, size);
    }
  });
  context.restore();
}

function buildViewportRegionGrid(
  region: MapRegion,
  viewport: WorldMapRecord["viewport"]
): MapLandmassGrid {
  const grid = createViewportRegionGrid(viewport);

  if (region.grid) {
    for (let row = 0; row < grid.height; row += 1) {
      for (let column = 0; column < grid.width; column += 1) {
        const sampleX = grid.origin_x + column * grid.cell_size + grid.cell_size / 2;
        const sampleY = grid.origin_y + row * grid.cell_size + grid.cell_size / 2;

        if (isPointInsideGrid(region.grid, [sampleX, sampleY])) {
          grid.cells[row * grid.width + column] = 1;
        }
      }
    }

    return grid;
  }

  if (region.polygon.length < 3) {
    return grid;
  }

  for (let row = 0; row < grid.height; row += 1) {
    for (let column = 0; column < grid.width; column += 1) {
      const sampleX = grid.origin_x + column * grid.cell_size + grid.cell_size / 2;
      const sampleY = grid.origin_y + row * grid.cell_size + grid.cell_size / 2;

      if (isPointInPolygon([sampleX, sampleY], region.polygon)) {
        grid.cells[row * grid.width + column] = 1;
      }
    }
  }

  return grid;
}

function getRegionPolygon(grid: MapLandmassGrid): MapPoint[] {
  const points: MapPoint[] = [];

  forEachBoundaryCell(grid, (x, y, size, edges) => {
    if (edges.top) {
      points.push([x, y], [x + size, y]);
    }
    if (edges.right) {
      points.push([x + size, y], [x + size, y + size]);
    }
    if (edges.bottom) {
      points.push([x + size, y + size], [x, y + size]);
    }
    if (edges.left) {
      points.push([x, y + size], [x, y]);
    }
  });

  const deduped = dedupePoints(points);

  if (deduped.length < 3) {
    return [];
  }

  return sortPointsAroundCentroid(deduped);
}

function dedupePoints(points: MapPoint[]): MapPoint[] {
  const seen = new Set<string>();
  const deduped: MapPoint[] = [];

  for (const [x, y] of points) {
    const key = `${x}:${y}`;

    if (seen.has(key)) {
      continue;
    }

    seen.add(key);
    deduped.push([x, y]);
  }

  return deduped;
}

function sortPointsAroundCentroid(points: MapPoint[]): MapPoint[] {
  const [sumX, sumY] = points.reduce(
    ([accX, accY], [x, y]) => [accX + x, accY + y],
    [0, 0]
  );
  const centerX = sumX / points.length;
  const centerY = sumY / points.length;

  return [...points].sort(
    (left, right) =>
      Math.atan2(left[1] - centerY, left[0] - centerX) -
      Math.atan2(right[1] - centerY, right[0] - centerX)
  );
}

function isPointInsideGrid(grid: MapLandmassGrid, point: MapPoint): boolean {
  const column = Math.floor((point[0] - grid.origin_x) / grid.cell_size);
  const row = Math.floor((point[1] - grid.origin_y) / grid.cell_size);

  if (column < 0 || column >= grid.width || row < 0 || row >= grid.height) {
    return false;
  }

  return grid.cells[row * grid.width + column] === 1;
}

function isPointInPolygon(point: MapPoint, polygon: MapPoint[]): boolean {
  let inside = false;

  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i, i += 1) {
    const xi = polygon[i][0];
    const yi = polygon[i][1];
    const xj = polygon[j][0];
    const yj = polygon[j][1];
    const intersects =
      yi > point[1] !== yj > point[1] &&
      point[0] < ((xj - xi) * (point[1] - yi)) / ((yj - yi) || 0.00001) + xi;

    if (intersects) {
      inside = !inside;
    }
  }

  return inside;
}

function forEachBoundaryCell(
  grid: MapLandmassGrid,
  callback: (
    x: number,
    y: number,
    size: number,
    edges: { top: boolean; right: boolean; bottom: boolean; left: boolean }
  ) => void
): void {
  for (let row = 0; row < grid.height; row += 1) {
    for (let column = 0; column < grid.width; column += 1) {
      if (grid.cells[row * grid.width + column] === 0) {
        continue;
      }

      const edges = {
        top: row === 0 || grid.cells[(row - 1) * grid.width + column] === 0,
        right: column === grid.width - 1 || grid.cells[row * grid.width + column + 1] === 0,
        bottom: row === grid.height - 1 || grid.cells[(row + 1) * grid.width + column] === 0,
        left: column === 0 || grid.cells[row * grid.width + column - 1] === 0
      };

      if (!edges.top && !edges.right && !edges.bottom && !edges.left) {
        continue;
      }

      callback(
        grid.origin_x + column * grid.cell_size,
        grid.origin_y + row * grid.cell_size,
        grid.cell_size,
        edges
      );
    }
  }
}

function forEachFilledCell(
  grid: MapLandmassGrid,
  callback: (column: number, row: number, sampleX: number, sampleY: number) => void
): void {
  for (let row = 0; row < grid.height; row += 1) {
    for (let column = 0; column < grid.width; column += 1) {
      if (grid.cells[row * grid.width + column] === 0) {
        continue;
      }

      callback(
        column,
        row,
        grid.origin_x + column * grid.cell_size + grid.cell_size / 2,
        grid.origin_y + row * grid.cell_size + grid.cell_size / 2
      );
    }
  }
}
