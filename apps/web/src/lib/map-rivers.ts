import type { WorldMapRecord } from "./api-client";

export const RIVER_GRID_CELL_SIZE = 8;

export type RiverBrushKind =
  | "round"
  | "flat"
  | "fan"
  | "rake"
  | "diamond"
  | "crescent"
  | "fork";

export type RiverBrushMode = "paint" | "erase";

export type EditableRiver = {
  id: string;
  points: Array<[number, number]>;
  brush_radius: number;
  brush_kind?: RiverBrushKind;
  cells?: Array<[number, number]>;
  cell_size?: number;
};

export type RiverEnabledMap = WorldMapRecord & {
  rivers: EditableRiver[];
};

export type RiverPaintStamp = {
  x: number;
  y: number;
  radius: number;
  opacity: number;
};

export type RiverPreviewTile = {
  x: number;
  y: number;
  size: number;
  opacity: number;
};

export type SerializedRiverLayer = WorldMapRecord["river_layer"];

type SparseRiverCell = {
  column: number;
  row: number;
  opacity: number;
};

type RiverGrid = {
  cellSize: number;
  width: number;
  height: number;
  cells: Uint8Array;
  flow: Float32Array;
};

type RiverComponent = {
  cells: Array<[number, number]>;
  points: Array<[number, number]>;
  midpoint: [number, number];
  brush_radius: number;
};

const RIVER_NEIGHBORS: Array<[number, number]> = [
  [-1, -1],
  [0, -1],
  [1, -1],
  [-1, 0],
  [1, 0],
  [-1, 1],
  [0, 1],
  [1, 1]
];

function clamp(value: number, minimum: number, maximum: number): number {
  return Math.min(maximum, Math.max(minimum, value));
}

function hashNoise(seed: string): number {
  let hash = 2166136261;

  for (let index = 0; index < seed.length; index += 1) {
    hash ^= seed.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }

  return ((hash >>> 0) % 10_000) / 10_000;
}

function getDistance(left: [number, number], right: [number, number]): number {
  return Math.hypot(left[0] - right[0], left[1] - right[1]);
}

function samplePolyline(
  points: Array<[number, number]>,
  spacing: number
): Array<[number, number]> {
  if (points.length <= 1) {
    return [...points];
  }

  const sampled: Array<[number, number]> = [points[0]];

  for (let index = 1; index < points.length; index += 1) {
    const previous = points[index - 1];
    const current = points[index];
    const segmentDistance = getDistance(previous, current);
    const steps = Math.max(1, Math.ceil(segmentDistance / spacing));

    for (let step = 1; step <= steps; step += 1) {
      const ratio = step / steps;
      sampled.push([
        Math.round(previous[0] + (current[0] - previous[0]) * ratio),
        Math.round(previous[1] + (current[1] - previous[1]) * ratio)
      ]);
    }
  }

  return sampled;
}

function getSampleAngle(points: Array<[number, number]>, index: number): number {
  const previous = points[index - 1] ?? points[index];
  const next = points[index + 1] ?? points[index];
  return Math.atan2(next[1] - previous[1], next[0] - previous[0]);
}

function worldToCell(value: number, cellSize = RIVER_GRID_CELL_SIZE): number {
  return Math.floor(value / cellSize);
}

function getCellKey(column: number, row: number): string {
  return `${column}:${row}`;
}

function getCellCenter(
  column: number,
  row: number,
  cellSize = RIVER_GRID_CELL_SIZE
): [number, number] {
  return [
    column * cellSize + cellSize / 2,
    row * cellSize + cellSize / 2
  ];
}

function rotateIntoStrokeSpace(
  dx: number,
  dy: number,
  angle: number
): [number, number] {
  const cosine = Math.cos(angle);
  const sine = Math.sin(angle);
  return [
    dx * cosine + dy * sine,
    -dx * sine + dy * cosine
  ];
}

function getBrushCoverage(
  brushKind: RiverBrushKind,
  tangentDistance: number,
  normalDistance: number,
  radius: number,
  noise: number
): number {
  const safeRadius = Math.max(radius, 1);
  const x = tangentDistance / safeRadius;
  const y = normalDistance / safeRadius;
  const radial = Math.hypot(x, y);

  if (brushKind === "round") {
    const limit = 1.02 + noise * 0.05;
    return radial <= limit ? clamp(1 - radial * 0.72 + noise * 0.08, 0, 1) : 0;
  }

  if (brushKind === "flat") {
    const ellipse =
      (x * x) / (0.62 * 0.62) +
      (y * y) / ((1.06 - Math.min(0.2, Math.abs(x) * 0.12)) ** 2);
    return ellipse <= 1.08 ? clamp(1 - ellipse * 0.45 + noise * 0.06, 0, 1) : 0;
  }

  if (brushKind === "fan") {
    if (y < -0.34 || y > 1.08) {
      return 0;
    }

    const fanWidth = 0.2 + (y + 0.34) * 0.56;
    const span = Math.max(0.14, fanWidth);
    const normalized = Math.max(
      Math.abs(x) / span,
      (y + 0.34) / 1.42
    );

    return normalized <= 1.04
      ? clamp(0.95 - normalized * 0.55 + noise * 0.08, 0, 1)
      : 0;
  }

  if (brushKind === "rake") {
    if (radial > 1.06) {
      return 0;
    }

    const bandCenters = [-0.58, -0.18, 0.18, 0.58];
    const bandWidth = 0.13 + noise * 0.03;
    const bandHit = bandCenters.some((center) => Math.abs(y - center) <= bandWidth);

    if (bandHit) {
      return clamp(0.94 - Math.abs(x) * 0.36, 0, 1);
    }

    return radial <= 0.24 ? 0.78 : 0;
  }

  if (brushKind === "diamond") {
    const diamond = Math.abs(x) * 0.84 + Math.abs(y);
    return diamond <= 1.04 + noise * 0.04
      ? clamp(1 - diamond * 0.58 + noise * 0.06, 0, 1)
      : 0;
  }

  if (brushKind === "crescent") {
    const outer = radial <= 1.02 + noise * 0.04;
    const inner = Math.hypot(x + 0.34, y * 0.88) < 0.72 - noise * 0.04;

    if (!outer || inner) {
      return 0;
    }

    return clamp(0.92 - radial * 0.42 + Math.max(0, x) * 0.08, 0, 1);
  }

  const stem = Math.abs(x) <= 0.18 && y >= -1.02 && y <= 0.26;
  const leftBranch = y >= -0.08 && y <= 1.02 && Math.abs(x - y * 0.42) <= 0.16;
  const rightBranch = y >= -0.08 && y <= 1.02 && Math.abs(x + y * 0.42) <= 0.16;

  if (stem || leftBranch || rightBranch) {
    return clamp(0.94 - radial * 0.22 + noise * 0.05, 0, 1);
  }

  return radial <= 0.18 ? 0.72 : 0;
}

function buildStrokeCellMap(input: {
  points: Array<[number, number]>;
  brushRadius: number;
  brushKind: RiverBrushKind;
}): Map<string, SparseRiverCell> {
  if (input.points.length === 0) {
    return new Map();
  }

  const sampledPoints = samplePolyline(
    input.points,
    Math.max(3, Math.min(RIVER_GRID_CELL_SIZE * 0.72, input.brushRadius * 0.16))
  );
  const radiusInCells = Math.max(1, Math.ceil(input.brushRadius / RIVER_GRID_CELL_SIZE) + 2);
  const cells = new Map<string, SparseRiverCell>();

  for (let index = 0; index < sampledPoints.length; index += 1) {
    const point = sampledPoints[index];
    const angle = sampledPoints.length > 1 ? getSampleAngle(sampledPoints, index) : 0;
    const column = worldToCell(point[0]);
    const row = worldToCell(point[1]);

    for (let rowOffset = -radiusInCells; rowOffset <= radiusInCells; rowOffset += 1) {
      for (let columnOffset = -radiusInCells; columnOffset <= radiusInCells; columnOffset += 1) {
        const nextColumn = column + columnOffset;
        const nextRow = row + rowOffset;
        const [cellX, cellY] = getCellCenter(nextColumn, nextRow);
        const [tangentDistance, normalDistance] = rotateIntoStrokeSpace(
          cellX - point[0],
          cellY - point[1],
          angle
        );
        const coverage = getBrushCoverage(
          input.brushKind,
          tangentDistance,
          normalDistance,
          input.brushRadius,
          hashNoise(
            `${input.brushKind}:${nextColumn}:${nextRow}:${index}:${sampledPoints.length}`
          )
        );

        if (coverage < 0.24) {
          continue;
        }

        const key = getCellKey(nextColumn, nextRow);
        const existing = cells.get(key);

        if (!existing || coverage > existing.opacity) {
          cells.set(key, {
            column: nextColumn,
            row: nextRow,
            opacity: coverage
          });
        }
      }
    }
  }

  return cells;
}

function createRiverGrid(
  viewport: WorldMapRecord["viewport"],
  cellSize = RIVER_GRID_CELL_SIZE
): RiverGrid {
  return {
    cellSize,
    width: Math.ceil(viewport.width / cellSize),
    height: Math.ceil(viewport.height / cellSize),
    cells: new Uint8Array(
      Math.ceil(viewport.width / cellSize) * Math.ceil(viewport.height / cellSize)
    ),
    flow: new Float32Array(
      Math.ceil(viewport.width / cellSize) * Math.ceil(viewport.height / cellSize)
    )
  };
}

function cloneRiverGrid(grid: RiverGrid): RiverGrid {
  return {
    cellSize: grid.cellSize,
    width: grid.width,
    height: grid.height,
    cells: grid.cells.slice(),
    flow: grid.flow.slice()
  };
}

function getGridIndex(grid: RiverGrid, column: number, row: number): number {
  return row * grid.width + column;
}

function isWithinGrid(grid: RiverGrid, column: number, row: number): boolean {
  return column >= 0 && column < grid.width && row >= 0 && row < grid.height;
}

function rasterizeStampIntoGrid(
  grid: RiverGrid,
  stamp: SerializedRiverLayer["stamps"][number]
): void {
  const centerColumn = worldToCell(stamp.x, grid.cellSize);
  const centerRow = worldToCell(stamp.y, grid.cellSize);
  const [centerX, centerY] = getCellCenter(centerColumn, centerRow, grid.cellSize);
  const isCellAlignedStamp =
    Math.abs(stamp.x - centerX) < 0.001 &&
    Math.abs(stamp.y - centerY) < 0.001 &&
    stamp.radius <= grid.cellSize * 0.8;

  if (isCellAlignedStamp) {
    if (!isWithinGrid(grid, centerColumn, centerRow)) {
      return;
    }

    const index = getGridIndex(grid, centerColumn, centerRow);
    grid.cells[index] = 1;
    grid.flow[index] = Math.max(grid.flow[index], clamp(stamp.flow || 0.9, 0.25, 1));
    return;
  }

  const radiusInCells = Math.max(0, Math.ceil((stamp.radius + grid.cellSize) / grid.cellSize));
  const maximumDistance = stamp.radius + grid.cellSize * 0.38;

  for (let rowOffset = -radiusInCells; rowOffset <= radiusInCells; rowOffset += 1) {
    for (let columnOffset = -radiusInCells; columnOffset <= radiusInCells; columnOffset += 1) {
      const column = centerColumn + columnOffset;
      const row = centerRow + rowOffset;

      if (!isWithinGrid(grid, column, row)) {
        continue;
      }

      const [x, y] = getCellCenter(column, row, grid.cellSize);

      if (Math.hypot(x - stamp.x, y - stamp.y) > maximumDistance) {
        continue;
      }

      const index = getGridIndex(grid, column, row);
      grid.cells[index] = 1;
      grid.flow[index] = Math.max(grid.flow[index], clamp(stamp.flow || 0.9, 0.25, 1));
    }
  }
}

function buildRiverGridFromLayer(
  viewport: WorldMapRecord["viewport"],
  layer: SerializedRiverLayer
): RiverGrid {
  const grid = createRiverGrid(viewport);

  for (const stamp of layer.stamps) {
    rasterizeStampIntoGrid(grid, stamp);
  }

  return grid;
}

function buildRiverLayerFromGrid(grid: RiverGrid): SerializedRiverLayer {
  const stamps: SerializedRiverLayer["stamps"] = [];

  for (let row = 0; row < grid.height; row += 1) {
    for (let column = 0; column < grid.width; column += 1) {
      const index = getGridIndex(grid, column, row);

      if (grid.cells[index] === 0) {
        continue;
      }

      const [x, y] = getCellCenter(column, row, grid.cellSize);
      stamps.push({
        x,
        y,
        radius: Math.max(2, Math.round(grid.cellSize * 0.62)),
        flow: Number((grid.flow[index] || 0.9).toFixed(3)),
        jitterSeed: index
      });
    }
  }

  return { stamps };
}

function buildRiverCellSet(river: EditableRiver): Set<string> {
  const cells = river.cells ?? river.points.map(([x, y]) => [worldToCell(x), worldToCell(y)] as [number, number]);
  return new Set(cells.map(([column, row]) => getCellKey(column, row)));
}

function extractRiverComponents(grid: RiverGrid): RiverComponent[] {
  const visited = new Uint8Array(grid.cells.length);
  const components: RiverComponent[] = [];

  for (let row = 0; row < grid.height; row += 1) {
    for (let column = 0; column < grid.width; column += 1) {
      const startIndex = getGridIndex(grid, column, row);

      if (grid.cells[startIndex] === 0 || visited[startIndex] === 1) {
        continue;
      }

      const pending: Array<[number, number]> = [[column, row]];
      const cells: Array<[number, number]> = [];
      let cursor = 0;

      visited[startIndex] = 1;

      while (cursor < pending.length) {
        const [currentColumn, currentRow] = pending[cursor];
        cursor += 1;
        cells.push([currentColumn, currentRow]);

        for (const [columnOffset, rowOffset] of RIVER_NEIGHBORS) {
          const nextColumn = currentColumn + columnOffset;
          const nextRow = currentRow + rowOffset;

          if (!isWithinGrid(grid, nextColumn, nextRow)) {
            continue;
          }

          const nextIndex = getGridIndex(grid, nextColumn, nextRow);

          if (grid.cells[nextIndex] === 0 || visited[nextIndex] === 1) {
            continue;
          }

          visited[nextIndex] = 1;
          pending.push([nextColumn, nextRow]);
        }
      }

      const points = cells.map(([componentColumn, componentRow]) =>
        getCellCenter(componentColumn, componentRow, grid.cellSize)
      );
      const midpoint = getRiverMidpoint(points);
      const brushRadius = Math.max(
        grid.cellSize,
        Math.round(Math.sqrt((cells.length * grid.cellSize * grid.cellSize) / Math.PI))
      );

      components.push({
        cells,
        points,
        midpoint,
        brush_radius: brushRadius
      });
    }
  }

  return components.sort((left, right) => right.cells.length - left.cells.length);
}

function computeRiverComponentOverlap(
  river: EditableRiver,
  component: RiverComponent
): number {
  const riverCells = buildRiverCellSet(river);
  let overlap = 0;

  for (const [column, row] of component.cells) {
    if (riverCells.has(getCellKey(column, row))) {
      overlap += 1;
    }
  }

  return overlap;
}

function createRiverId(component: RiverComponent, usedIds: Set<string>): string {
  const base = `river-${Math.round(component.midpoint[0])}-${Math.round(component.midpoint[1])}`;
  let identifier = base;
  let suffix = 2;

  while (usedIds.has(identifier)) {
    identifier = `${base}-${suffix}`;
    suffix += 1;
  }

  usedIds.add(identifier);
  return identifier;
}

function assignRiverIds(
  components: RiverComponent[],
  previousRivers: EditableRiver[]
): {
  rivers: EditableRiver[];
  previousToNext: Map<string, string | null>;
} {
  const primaryMatches = new Map<number, number>();
  const usedPrevious = new Set<number>();
  const usedComponents = new Set<number>();
  const scoredMatches: Array<{
    previousIndex: number;
    componentIndex: number;
    overlap: number;
  }> = [];

  for (let previousIndex = 0; previousIndex < previousRivers.length; previousIndex += 1) {
    for (let componentIndex = 0; componentIndex < components.length; componentIndex += 1) {
      const overlap = computeRiverComponentOverlap(previousRivers[previousIndex], components[componentIndex]);

      if (overlap > 0) {
        scoredMatches.push({
          previousIndex,
          componentIndex,
          overlap
        });
      }
    }
  }

  scoredMatches.sort((left, right) => right.overlap - left.overlap);

  for (const match of scoredMatches) {
    if (usedPrevious.has(match.previousIndex) || usedComponents.has(match.componentIndex)) {
      continue;
    }

    primaryMatches.set(match.componentIndex, match.previousIndex);
    usedPrevious.add(match.previousIndex);
    usedComponents.add(match.componentIndex);
  }

  const usedIds = new Set<string>();
  const rivers = components.map((component, componentIndex) => {
    const matchedRiver = primaryMatches.has(componentIndex)
      ? previousRivers[primaryMatches.get(componentIndex) ?? -1]
      : null;
    const id = matchedRiver
      ? matchedRiver.id
      : createRiverId(component, usedIds);

    usedIds.add(id);

    return {
      id,
      points: component.points,
      brush_radius: component.brush_radius,
      brush_kind: matchedRiver?.brush_kind ?? "round",
      cells: component.cells,
      cell_size: RIVER_GRID_CELL_SIZE
    } satisfies EditableRiver;
  });

  const previousToNext = new Map<string, string | null>();

  for (let previousIndex = 0; previousIndex < previousRivers.length; previousIndex += 1) {
    const directMatch = [...primaryMatches.entries()].find(([, matchPreviousIndex]) => matchPreviousIndex === previousIndex);

    if (directMatch) {
      previousToNext.set(previousRivers[previousIndex].id, rivers[directMatch[0]].id);
      continue;
    }

    let bestComponentIndex = -1;
    let bestOverlap = 0;

    for (let componentIndex = 0; componentIndex < components.length; componentIndex += 1) {
      const overlap = computeRiverComponentOverlap(previousRivers[previousIndex], components[componentIndex]);

      if (overlap > bestOverlap) {
        bestOverlap = overlap;
        bestComponentIndex = componentIndex;
      }
    }

    previousToNext.set(
      previousRivers[previousIndex].id,
      bestComponentIndex >= 0 ? rivers[bestComponentIndex].id : null
    );
  }

  return {
    rivers,
    previousToNext
  };
}

function getNonRiverTargetIds(map: RiverEnabledMap): Set<string> {
  return new Set([
    ...map.regions.map((region) => region.id),
    ...map.markers.map((marker) => marker.id),
    ...map.settlements.map((settlement) => settlement.id),
    ...map.resources.map((resource) => resource.id),
    ...map.assets.map((asset) => asset.id)
  ]);
}

function findNearestRiverId(
  rivers: EditableRiver[],
  point: [number, number]
): string | null {
  let closestRiverId: string | null = null;
  let closestDistance = Number.POSITIVE_INFINITY;

  for (const river of rivers) {
    const distance = getDistance(getRiverMidpoint(river.points), point);

    if (distance < closestDistance) {
      closestDistance = distance;
      closestRiverId = river.id;
    }
  }

  return closestRiverId;
}

function reconcileRiverLabels(
  map: RiverEnabledMap,
  previousRivers: EditableRiver[],
  nextRivers: EditableRiver[],
  previousToNext: Map<string, string | null>,
  allowNearestFallback: boolean
): WorldMapRecord["labels"] {
  const nonRiverTargetIds = getNonRiverTargetIds(map);
  const nextRiverIds = new Set(nextRivers.map((river) => river.id));
  const riverLabelGroups = new Map<string, WorldMapRecord["labels"]>();
  const remainingLabels: WorldMapRecord["labels"] = [];

  for (const label of map.labels) {
    if (!label.target_id || nonRiverTargetIds.has(label.target_id)) {
      remainingLabels.push(label);
      continue;
    }

    let nextRiverId: string | null = null;

    if (nextRiverIds.has(label.target_id)) {
      nextRiverId = label.target_id;
    } else if (previousToNext.has(label.target_id)) {
      nextRiverId = previousToNext.get(label.target_id) ?? null;
    } else if (allowNearestFallback && previousRivers.length === 0) {
      nextRiverId = findNearestRiverId(nextRivers, [label.x, label.y]);
    }

    if (!nextRiverId) {
      continue;
    }

    const existing = riverLabelGroups.get(nextRiverId) ?? [];
    riverLabelGroups.set(nextRiverId, [...existing, label]);
  }

  for (const [riverId, labels] of riverLabelGroups.entries()) {
    const retainedLabel = labels.find((label) => label.text.trim().length > 0) ?? labels[0];
    const midpoint = getRiverMidpoint(
      nextRivers.find((river) => river.id === riverId)?.points ?? []
    );

    remainingLabels.push({
      ...retainedLabel,
      id: retainedLabel.id || `${riverId}-label`,
      x: midpoint[0] + 18,
      y: midpoint[1] - 12,
      target_id: riverId
    });
  }

  return remainingLabels;
}

function rebuildRiverMap(
  map: RiverEnabledMap,
  grid: RiverGrid,
  previousRivers: EditableRiver[],
  allowNearestFallback: boolean
): RiverEnabledMap {
  const components = extractRiverComponents(grid);
  const { rivers, previousToNext } = assignRiverIds(components, previousRivers);

  return {
    ...map,
    river_layer: buildRiverLayerFromGrid(grid),
    rivers,
    labels: reconcileRiverLabels(map, previousRivers, rivers, previousToNext, allowNearestFallback)
  };
}

function applySparseCellsToGrid(
  grid: RiverGrid,
  cells: Iterable<SparseRiverCell>,
  mode: RiverBrushMode
): boolean {
  let changed = false;

  for (const cell of cells) {
    if (!isWithinGrid(grid, cell.column, cell.row)) {
      continue;
    }

    const index = getGridIndex(grid, cell.column, cell.row);

    if (mode === "erase") {
      if (grid.cells[index] === 1) {
        grid.cells[index] = 0;
        grid.flow[index] = 0;
        changed = true;
      }
      continue;
    }

    if (grid.cells[index] === 0 || cell.opacity > grid.flow[index]) {
      grid.cells[index] = 1;
      grid.flow[index] = Math.max(grid.flow[index], clamp(cell.opacity, 0.28, 1));
      changed = true;
    }
  }

  return changed;
}

function findMostOverlappedRiverId(
  rivers: EditableRiver[],
  strokeCells: Map<string, SparseRiverCell>
): string | null {
  let bestRiverId: string | null = null;
  let bestOverlap = 0;

  for (const river of rivers) {
    const riverCellSet = buildRiverCellSet(river);
    let overlap = 0;

    for (const key of strokeCells.keys()) {
      if (riverCellSet.has(key)) {
        overlap += 1;
      }
    }

    if (overlap > bestOverlap) {
      bestOverlap = overlap;
      bestRiverId = river.id;
    }
  }

  return bestRiverId;
}

function sanitizeRivers(rivers: EditableRiver[] | undefined): EditableRiver[] {
  if (!Array.isArray(rivers)) {
    return [];
  }

  return rivers
    .filter((river) => Array.isArray(river.points) && river.points.length > 0)
    .map((river) => ({
      id: river.id,
      points: river.points.map(([x, y]) => [Math.round(x), Math.round(y)] as [number, number]),
      brush_radius:
        typeof river.brush_radius === "number" && Number.isFinite(river.brush_radius)
          ? Math.max(RIVER_GRID_CELL_SIZE, river.brush_radius)
          : RIVER_GRID_CELL_SIZE * 2,
      brush_kind: river.brush_kind ?? "round"
    }));
}

function getEffectiveRiverLayer(
  map: Pick<RiverEnabledMap, "river_layer" | "rivers">
): SerializedRiverLayer {
  const previousRivers = sanitizeRivers(map.rivers);
  return map.river_layer?.stamps?.length > 0
    ? map.river_layer
    : buildRiverLayerFromRivers(previousRivers);
}

export function buildRiverPaintStamps(river: EditableRiver): RiverPaintStamp[] {
  return [...buildStrokeCellMap({
    points: river.points,
    brushRadius: river.brush_radius,
    brushKind: river.brush_kind ?? "round"
  }).values()]
    .sort((left, right) => left.row - right.row || left.column - right.column)
    .map((cell) => {
      const [x, y] = getCellCenter(cell.column, cell.row);
      return {
        x,
        y,
        radius: RIVER_GRID_CELL_SIZE * 0.48,
        opacity: cell.opacity
      };
    });
}

export function buildRiverPreviewTiles(input: {
  points: Array<[number, number]>;
  brush_radius: number;
  brush_kind?: RiverBrushKind;
}): RiverPreviewTile[] {
  return [...buildStrokeCellMap({
    points: input.points,
    brushRadius: input.brush_radius,
    brushKind: input.brush_kind ?? "round"
  }).values()]
    .sort((left, right) => left.row - right.row || left.column - right.column)
    .map((cell) => ({
      x: cell.column * RIVER_GRID_CELL_SIZE,
      y: cell.row * RIVER_GRID_CELL_SIZE,
      size: RIVER_GRID_CELL_SIZE,
      opacity: cell.opacity
    }));
}

export function buildRiverLayerFromRivers(rivers: EditableRiver[]): SerializedRiverLayer {
  const mergedCells = new Map<string, SparseRiverCell>();

  for (const river of rivers) {
    const cells = buildStrokeCellMap({
      points: river.points,
      brushRadius: river.brush_radius,
      brushKind: river.brush_kind ?? "round"
    });

    for (const [key, cell] of cells.entries()) {
      const existing = mergedCells.get(key);

      if (!existing || cell.opacity > existing.opacity) {
        mergedCells.set(key, cell);
      }
    }
  }

  const stamps = [...mergedCells.values()]
    .sort((left, right) => left.row - right.row || left.column - right.column)
    .map((cell, index) => {
      const [x, y] = getCellCenter(cell.column, cell.row);

      return {
        x,
        y,
        radius: Math.max(2, Math.round(RIVER_GRID_CELL_SIZE * 0.62)),
        flow: Number(clamp(cell.opacity, 0.28, 1).toFixed(3)),
        jitterSeed: index
      };
    });

  return { stamps };
}

export function getRiverMidpoint(points: Array<[number, number]>): [number, number] {
  if (points.length === 0) {
    return [0, 0];
  }

  const [sumX, sumY] = points.reduce(
    ([currentX, currentY], [x, y]) => [currentX + x, currentY + y],
    [0, 0]
  );

  return [Math.round(sumX / points.length), Math.round(sumY / points.length)];
}

export function normalizeRiverMap(map: RiverEnabledMap): RiverEnabledMap {
  const previousRivers = sanitizeRivers(map.rivers);
  const baseLayer = getEffectiveRiverLayer(map);
  const grid = buildRiverGridFromLayer(map.viewport, baseLayer);

  return rebuildRiverMap(
    {
      ...map,
      river_layer: baseLayer,
      rivers: previousRivers
    },
    grid,
    previousRivers,
    true
  );
}

export function mergeRiverStrokeIntoMap(
  map: RiverEnabledMap,
  stroke: {
    id: string;
    points: Array<[number, number]>;
    brush_radius: number;
    brush_kind?: RiverBrushKind;
  }
): {
  map: RiverEnabledMap;
  mergedRiverId: string;
  merged: boolean;
} {
  const previousRivers = sanitizeRivers(map.rivers);
  const nextGrid = cloneRiverGrid(buildRiverGridFromLayer(map.viewport, getEffectiveRiverLayer(map)));
  const strokeCells = buildStrokeCellMap({
    points: stroke.points,
    brushRadius: stroke.brush_radius,
    brushKind: stroke.brush_kind ?? "round"
  });
  const changed = applySparseCellsToGrid(nextGrid, strokeCells.values(), "paint");
  const nextMap = changed
    ? rebuildRiverMap(map, nextGrid, previousRivers, false)
    : map;
  const mergedRiverId =
    findMostOverlappedRiverId(nextMap.rivers, strokeCells) ??
    nextMap.rivers[nextMap.rivers.length - 1]?.id ??
    stroke.id;
  const merged = findMostOverlappedRiverId(previousRivers, strokeCells) !== null;

  return {
    map: nextMap,
    mergedRiverId,
    merged
  };
}

export function eraseRiverStrokeFromMap(
  map: RiverEnabledMap,
  stroke: {
    id: string;
    points: Array<[number, number]>;
    brush_radius: number;
    brush_kind?: RiverBrushKind;
  }
): {
  map: RiverEnabledMap;
  removedRiverIds: string[];
  changed: boolean;
} {
  const previousRivers = sanitizeRivers(map.rivers);
  const nextGrid = cloneRiverGrid(buildRiverGridFromLayer(map.viewport, getEffectiveRiverLayer(map)));
  const strokeCells = buildStrokeCellMap({
    points: stroke.points,
    brushRadius: stroke.brush_radius,
    brushKind: stroke.brush_kind ?? "round"
  });
  const changed = applySparseCellsToGrid(nextGrid, strokeCells.values(), "erase");
  const nextMap = changed
    ? rebuildRiverMap(map, nextGrid, previousRivers, false)
    : map;
  const nextRiverIds = new Set(nextMap.rivers.map((river) => river.id));
  const removedRiverIds = previousRivers
    .map((river) => river.id)
    .filter((riverId) => !nextRiverIds.has(riverId));

  return {
    map: nextMap,
    removedRiverIds,
    changed
  };
}

export function deleteRiverFromMap(map: RiverEnabledMap, riverId: string): RiverEnabledMap {
  const river = map.rivers.find((entry) => entry.id === riverId);

  if (!river) {
    return map;
  }

  const previousRivers = sanitizeRivers(map.rivers);
  const nextGrid = cloneRiverGrid(buildRiverGridFromLayer(map.viewport, getEffectiveRiverLayer(map)));

  for (const [column, row] of river.cells ?? []) {
    if (!isWithinGrid(nextGrid, column, row)) {
      continue;
    }

    const index = getGridIndex(nextGrid, column, row);
    nextGrid.cells[index] = 0;
    nextGrid.flow[index] = 0;
  }

  return rebuildRiverMap(map, nextGrid, previousRivers, false);
}

export function shiftRiverInMap(
  map: RiverEnabledMap,
  riverId: string,
  dx: number,
  dy: number
): RiverEnabledMap {
  const river = map.rivers.find((entry) => entry.id === riverId);

  if (!river) {
    return map;
  }

  const previousRivers = sanitizeRivers(map.rivers);
  const nextGrid = cloneRiverGrid(buildRiverGridFromLayer(map.viewport, getEffectiveRiverLayer(map)));
  const columnShift = Math.round(dx / RIVER_GRID_CELL_SIZE);
  const rowShift = Math.round(dy / RIVER_GRID_CELL_SIZE);

  if (columnShift === 0 && rowShift === 0) {
    return map;
  }

  for (const [column, row] of river.cells ?? []) {
    if (!isWithinGrid(nextGrid, column, row)) {
      continue;
    }

    const index = getGridIndex(nextGrid, column, row);
    nextGrid.cells[index] = 0;
    nextGrid.flow[index] = 0;
  }

  for (const [column, row] of river.cells ?? []) {
    const nextColumn = column + columnShift;
    const nextRow = row + rowShift;

    if (!isWithinGrid(nextGrid, nextColumn, nextRow)) {
      continue;
    }

    const index = getGridIndex(nextGrid, nextColumn, nextRow);
    nextGrid.cells[index] = 1;
    nextGrid.flow[index] = Math.max(nextGrid.flow[index], 0.9);
  }

  return rebuildRiverMap(map, nextGrid, previousRivers, false);
}

export function shiftRiverLayer(
  layer: SerializedRiverLayer,
  dx: number,
  dy: number
): SerializedRiverLayer {
  return {
    stamps: layer.stamps.map((stamp) => ({
      ...stamp,
      x: stamp.x + dx,
      y: stamp.y + dy
    }))
  };
}

export function findRiverAtPoint(
  map: RiverEnabledMap,
  point: [number, number]
): EditableRiver | null {
  const pointColumn = worldToCell(point[0]);
  const pointRow = worldToCell(point[1]);
  const key = getCellKey(pointColumn, pointRow);

  for (let index = map.rivers.length - 1; index >= 0; index -= 1) {
    const river = map.rivers[index];

    if (buildRiverCellSet(river).has(key)) {
      return river;
    }
  }

  return null;
}

export function drawRiverLayerToCanvas(
  context: CanvasRenderingContext2D,
  map: Pick<RiverEnabledMap, "river_layer" | "rivers">,
  colors: {
    riverGlow: string;
    riverStroke: string;
    selectionStroke: string;
  },
  selectedRiverId: string | null = null
): void {
  context.save();

  for (const stamp of map.river_layer.stamps) {
    const left = stamp.x - RIVER_GRID_CELL_SIZE / 2;
    const top = stamp.y - RIVER_GRID_CELL_SIZE / 2;

    context.globalAlpha = 0.18 + (stamp.flow || 0.9) * 0.16;
    context.fillStyle = colors.riverGlow;
    context.fillRect(left - 1, top - 1, RIVER_GRID_CELL_SIZE + 2, RIVER_GRID_CELL_SIZE + 2);

    context.globalAlpha = 0.72 + (stamp.flow || 0.9) * 0.1;
    context.fillStyle = colors.riverStroke;
    context.fillRect(left, top, RIVER_GRID_CELL_SIZE, RIVER_GRID_CELL_SIZE);
  }

  if (selectedRiverId) {
    const selectedRiver = map.rivers.find((river) => river.id === selectedRiverId);

    if (selectedRiver) {
      context.globalAlpha = 0.42;
      context.fillStyle = colors.selectionStroke;

      for (const [column, row] of selectedRiver.cells ?? []) {
        context.fillRect(
          column * RIVER_GRID_CELL_SIZE,
          row * RIVER_GRID_CELL_SIZE,
          RIVER_GRID_CELL_SIZE,
          RIVER_GRID_CELL_SIZE
        );
      }
    }
  }

  context.restore();
}
