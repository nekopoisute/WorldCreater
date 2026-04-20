import { z } from "zod";

export const mapStyleSchema = z.enum(["parchment", "ink", "painted"]);

export const mapPointSchema = z.tuple([z.number(), z.number()]);

export const mapViewportSchema = z
  .object({
    width: z.number().int().positive(),
    height: z.number().int().positive()
  })
  .strict();

export const mapLandmassGridSchema = z
  .object({
    origin_x: z.number().int(),
    origin_y: z.number().int(),
    cell_size: z.number().int().positive(),
    width: z.number().int().positive(),
    height: z.number().int().positive(),
    cells: z.array(z.number().int().min(0).max(1))
  })
  .strict()
  .superRefine((grid, context) => {
    if (grid.cells.length !== grid.width * grid.height) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Grid cell count does not match width x height."
      });
    }
  });

export const mapLandmassSchema = z
  .object({
    id: z.string().min(1),
    grid: mapLandmassGridSchema,
    points: z.array(mapPointSchema).min(3).optional()
  })
  .strict();

export const mapRiverStampSchema = z
  .object({
    x: z.number(),
    y: z.number(),
    radius: z.number().positive(),
    flow: z.number().default(1),
    jitterSeed: z.number().int()
  })
  .strict();

export const mapRiverLayerSchema = z
  .object({
    stamps: z.array(mapRiverStampSchema).default([])
  })
  .strict();

const legacyMapRiverSchema = z
  .object({
    id: z.string().min(1),
    points: z.array(mapPointSchema).min(1),
    brush_radius: z.number().positive().default(18)
  })
  .strict();

export const mapRegionSchema = z
  .object({
    id: z.string().min(1),
    polygon: z.array(mapPointSchema).default([]),
    name: z.string().optional(),
    color: z.string().optional(),
    grid: mapLandmassGridSchema.optional(),
    card_id: z.string().optional()
  })
  .strict();

export const mapMarkerKindSchema = z.enum(["city", "mountain", "ruin", "port", "landmark"]);

export const mapMarkerSchema = z
  .object({
    id: z.string().min(1),
    kind: mapMarkerKindSchema,
    x: z.number(),
    y: z.number(),
    name: z.string().optional(),
    card_id: z.string().optional()
  })
  .strict();

export const mapSettlementKindSchema = z.enum(["city", "town", "village", "port"]);

export const mapSettlementSchema = z
  .object({
    id: z.string().min(1),
    kind: mapSettlementKindSchema,
    x: z.number(),
    y: z.number(),
    name: z.string().optional(),
    card_id: z.string().optional()
  })
  .strict();

export const mapResourceKindSchema = z.enum([
  "mine",
  "farm",
  "forest",
  "quarry",
  "ruin",
  "landmark"
]);

export const mapResourceSchema = z
  .object({
    id: z.string().min(1),
    kind: mapResourceKindSchema,
    x: z.number(),
    y: z.number(),
    name: z.string().optional(),
    card_id: z.string().optional()
  })
  .strict();

export const mapLabelSchema = z
  .object({
    id: z.string().min(1),
    text: z.string().min(1),
    x: z.number(),
    y: z.number(),
    target_id: z.string().optional()
  })
  .strict();

export const mapAssetSchema = z
  .object({
    id: z.string().min(1),
    kind: z.string().min(1),
    url: z.string().min(1),
    x: z.number(),
    y: z.number(),
    scale: z.number().positive(),
    card_id: z.string().optional()
  })
  .strict();

function distance(left: [number, number], right: [number, number]): number {
  return Math.hypot(left[0] - right[0], left[1] - right[1]);
}

function hydrateLegacyRiverLayer(
  rivers: Array<z.infer<typeof legacyMapRiverSchema>>
): z.infer<typeof mapRiverLayerSchema> {
  const stamps: Array<z.infer<typeof mapRiverStampSchema>> = [];

  for (const river of rivers) {
    if (river.points.length === 0) {
      continue;
    }

    const spacing = Math.max(6, Math.round(river.brush_radius * 0.6));
    let seed = stamps.length;

    for (let index = 0; index < river.points.length; index += 1) {
      const current = river.points[index];
      const previous = river.points[index - 1];

      if (!previous) {
        stamps.push({
          x: current[0],
          y: current[1],
          radius: river.brush_radius,
          flow: 1,
          jitterSeed: seed
        });
        seed += 1;
        continue;
      }

      const segmentDistance = distance(previous, current);
      const steps = Math.max(1, Math.ceil(segmentDistance / spacing));

      for (let step = 1; step <= steps; step += 1) {
        const ratio = step / steps;
        stamps.push({
          x: Math.round(previous[0] + (current[0] - previous[0]) * ratio),
          y: Math.round(previous[1] + (current[1] - previous[1]) * ratio),
          radius: river.brush_radius,
          flow: 1,
          jitterSeed: seed
        });
        seed += 1;
      }
    }
  }

  return { stamps };
}

export const worldMapSchema = z
  .object({
    id: z.string().min(1),
    world_id: z.string().min(1),
    title: z.string().min(1),
    seed: z.number().int(),
    style: mapStyleSchema,
    viewport: mapViewportSchema,
    landmasses: z.array(mapLandmassSchema).default([]),
    river_layer: mapRiverLayerSchema.default({
      stamps: []
    }),
    rivers: z.array(legacyMapRiverSchema).optional(),
    regions: z.array(mapRegionSchema).default([]),
    markers: z.array(mapMarkerSchema).default([]),
    settlements: z.array(mapSettlementSchema).default([]),
    resources: z.array(mapResourceSchema).default([]),
    labels: z.array(mapLabelSchema).default([]),
    assets: z.array(mapAssetSchema).default([]),
    updated_at: z.string().datetime()
  })
  .transform(({ rivers, river_layer, ...map }) => ({
    ...map,
    river_layer:
      river_layer.stamps.length > 0
        ? river_layer
        : hydrateLegacyRiverLayer(rivers ?? [])
  }));

export type MapStyle = z.infer<typeof mapStyleSchema>;
export type MapPoint = z.infer<typeof mapPointSchema>;
export type MapViewport = z.infer<typeof mapViewportSchema>;
export type MapLandmassGrid = z.infer<typeof mapLandmassGridSchema>;
export type MapLandmass = z.infer<typeof mapLandmassSchema>;
export type MapRiverStamp = z.infer<typeof mapRiverStampSchema>;
export type MapRiverLayer = z.infer<typeof mapRiverLayerSchema>;
export type MapRegion = z.infer<typeof mapRegionSchema>;
export type MapMarkerKind = z.infer<typeof mapMarkerKindSchema>;
export type MapMarker = z.infer<typeof mapMarkerSchema>;
export type MapSettlementKind = z.infer<typeof mapSettlementKindSchema>;
export type MapSettlement = z.infer<typeof mapSettlementSchema>;
export type MapResourceKind = z.infer<typeof mapResourceKindSchema>;
export type MapResource = z.infer<typeof mapResourceSchema>;
export type MapLabel = z.infer<typeof mapLabelSchema>;
export type MapAsset = z.infer<typeof mapAssetSchema>;
export type WorldMap = z.infer<typeof worldMapSchema>;

export type ProceduralLandmassOptions = {
  count?: number;
  erosionPasses?: number;
  margin?: number;
  cellSize?: number;
};

type PointVector = {
  x: number;
  y: number;
};

export function createSeededRandom(seed: number): () => number {
  let state = seed >>> 0;

  return () => {
    state += 0x6d2b79f5;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function generateProceduralLandmasses(
  seed: number,
  viewport: MapViewport,
  options: ProceduralLandmassOptions = {}
): MapLandmass[] {
  const random = createSeededRandom(seed);
  const count = clampInt(options.count ?? 1 + Math.floor(random() * 2), 1, 3);
  const margin = Math.max(40, options.margin ?? 90);
  const erosionPasses = clampInt(options.erosionPasses ?? 2, 1, 4);
  const cellSize = clampInt(options.cellSize ?? 8, 4, 16);
  const usableWidth = Math.max(240, viewport.width - margin * 2);
  const laneWidth = usableWidth / count;

  return Array.from({ length: count }, (_, index) => {
    const radiusX = laneWidth * (0.28 + random() * 0.12);
    const radiusY = viewport.height * (0.16 + random() * 0.08);
    const center = {
      x: margin + laneWidth * index + laneWidth * (0.38 + random() * 0.24),
      y: viewport.height * (0.35 + random() * 0.24)
    };

    let points = createLandmassCore(center, radiusX, radiusY, random);

    for (let pass = 0; pass < erosionPasses; pass += 1) {
      const bite = Math.min(radiusX, radiusY) * (0.12 / (pass + 1));
      points = erodePolygon(points, center, bite, random);
    }

    points = smoothClosedPolygon(points, 1);
    const boundedPoints = ensurePointBudget(
      points.map((point) => [
        clamp(point.x, 24, viewport.width - 24),
        clamp(point.y, 24, viewport.height - 24)
      ] as MapPoint)
    );

    return {
      id: `landmass-${index + 1}`,
      grid: rasterizeLandmassGrid(boundedPoints, viewport, cellSize),
      points: boundedPoints
    };
  });
}

export function rasterizeLandmassGrid(
  points: MapPoint[],
  viewport: MapViewport,
  cellSize: number
): MapLandmassGrid {
  const minX = Math.max(
    0,
    Math.floor(Math.min(...points.map(([x]) => x)) / cellSize) * cellSize - cellSize * 2
  );
  const minY = Math.max(
    0,
    Math.floor(Math.min(...points.map(([, y]) => y)) / cellSize) * cellSize - cellSize * 2
  );
  const maxX = Math.min(
    viewport.width,
    Math.ceil(Math.max(...points.map(([x]) => x)) / cellSize) * cellSize + cellSize * 2
  );
  const maxY = Math.min(
    viewport.height,
    Math.ceil(Math.max(...points.map(([, y]) => y)) / cellSize) * cellSize + cellSize * 2
  );
  const width = Math.max(1, Math.ceil((maxX - minX) / cellSize));
  const height = Math.max(1, Math.ceil((maxY - minY) / cellSize));
  const cells = new Array<number>(width * height).fill(0);

  for (let row = 0; row < height; row += 1) {
    for (let column = 0; column < width; column += 1) {
      const sampleX = minX + column * cellSize + cellSize / 2;
      const sampleY = minY + row * cellSize + cellSize / 2;

      if (isPointInPolygon([sampleX, sampleY], points)) {
        cells[row * width + column] = 1;
      }
    }
  }

  return {
    origin_x: minX,
    origin_y: minY,
    cell_size: cellSize,
    width,
    height,
    cells
  };
}

export function gridToPoints(grid: MapLandmassGrid): MapPoint[] {
  const points: MapPoint[] = [];

  for (let row = 0; row < grid.height; row += 1) {
    for (let column = 0; column < grid.width; column += 1) {
      if (grid.cells[row * grid.width + column] === 0) {
        continue;
      }

      if (hasEmptyNeighbor(grid, column, row)) {
        points.push([
          grid.origin_x + column * grid.cell_size + grid.cell_size / 2,
          grid.origin_y + row * grid.cell_size + grid.cell_size / 2
        ]);
      }
    }
  }

  return points.length >= 3 ? sortPointsAroundCentroid(points) : fallbackRectPoints(grid);
}

function createLandmassCore(
  center: PointVector,
  radiusX: number,
  radiusY: number,
  random: () => number
): PointVector[] {
  const pointCount = 14 + Math.floor(random() * 5);
  const angleOffset = random() * Math.PI * 2;
  const primaryWave = 1 + Math.floor(random() * 3);
  const secondaryWave = 2 + Math.floor(random() * 4);

  return Array.from({ length: pointCount }, (_, index) => {
    const ratio = index / pointCount;
    const angle = angleOffset + ratio * Math.PI * 2;
    const continentalShelf =
      0.92 +
      Math.sin(angle * primaryWave) * 0.12 +
      Math.cos(angle * secondaryWave) * 0.08;
    const noise = 0.84 + random() * 0.22;

    return {
      x: center.x + Math.cos(angle) * radiusX * continentalShelf * noise,
      y: center.y + Math.sin(angle) * radiusY * continentalShelf * (0.9 + random() * 0.2)
    };
  });
}

function erodePolygon(
  points: PointVector[],
  center: PointVector,
  biteStrength: number,
  random: () => number
): PointVector[] {
  const nextPoints: PointVector[] = [];

  for (let index = 0; index < points.length; index += 1) {
    const current = points[index];
    const next = points[(index + 1) % points.length];
    const midpoint = {
      x: (current.x + next.x) / 2,
      y: (current.y + next.y) / 2
    };
    const inward = normalize({
      x: center.x - midpoint.x,
      y: center.y - midpoint.y
    });
    const tangent = normalize({
      x: next.x - current.x,
      y: next.y - current.y
    });
    const inletBias = random() < 0.68 ? 1 : -0.22;
    const inwardShift = biteStrength * (0.3 + random() * 0.45) * inletBias;
    const lateralShift = biteStrength * (random() - 0.5) * 0.35;

    nextPoints.push(current);
    nextPoints.push({
      x: midpoint.x + inward.x * inwardShift + tangent.x * lateralShift,
      y: midpoint.y + inward.y * inwardShift + tangent.y * lateralShift
    });
  }

  return nextPoints;
}

function smoothClosedPolygon(points: PointVector[], iterations: number): PointVector[] {
  let current = points;

  for (let iteration = 0; iteration < iterations; iteration += 1) {
    const smoothed: PointVector[] = [];

    for (let index = 0; index < current.length; index += 1) {
      const point = current[index];
      const next = current[(index + 1) % current.length];
      smoothed.push({
        x: point.x * 0.78 + next.x * 0.22,
        y: point.y * 0.78 + next.y * 0.22
      });
      smoothed.push({
        x: point.x * 0.22 + next.x * 0.78,
        y: point.y * 0.22 + next.y * 0.78
      });
    }

    current = smoothed;
  }

  return current;
}

function ensurePointBudget(points: MapPoint[]): MapPoint[] {
  if (points.length <= 96) {
    return points;
  }

  const stride = Math.ceil(points.length / 96);
  return points.filter((_, index) => index % stride === 0);
}

function normalize(vector: PointVector): PointVector {
  const length = Math.hypot(vector.x, vector.y) || 1;
  return {
    x: vector.x / length,
    y: vector.y / length
  };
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

function hasEmptyNeighbor(grid: MapLandmassGrid, column: number, row: number): boolean {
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

function sortPointsAroundCentroid(points: MapPoint[]): MapPoint[] {
  const centroid = points.reduce(
    ([sumX, sumY], [x, y]) => [sumX + x, sumY + y],
    [0, 0]
  );
  const centerX = centroid[0] / points.length;
  const centerY = centroid[1] / points.length;

  return [...points].sort(
    (left, right) =>
      Math.atan2(left[1] - centerY, left[0] - centerX) -
      Math.atan2(right[1] - centerY, right[0] - centerX)
  );
}

function fallbackRectPoints(grid: MapLandmassGrid): MapPoint[] {
  return [
    [grid.origin_x, grid.origin_y],
    [grid.origin_x + grid.width * grid.cell_size, grid.origin_y],
    [grid.origin_x + grid.width * grid.cell_size, grid.origin_y + grid.height * grid.cell_size],
    [grid.origin_x, grid.origin_y + grid.height * grid.cell_size]
  ];
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function clampInt(value: number, min: number, max: number): number {
  return Math.round(clamp(value, min, max));
}
