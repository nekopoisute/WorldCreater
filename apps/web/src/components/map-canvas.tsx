import {
  useEffect,
  useRef,
  useState,
  type MouseEvent,
  type PointerEvent,
  type WheelEvent
} from "react";
import type { WorldMapRecord } from "../lib/api-client";
import { getMapAssetFrame } from "../lib/map-assets";
import {
  applyRegionStroke,
  drawRegionToCanvas,
  erodeRegion,
  ensureViewportForBounds,
  isPointInsideRegion,
  normalizeRegion,
  paintRegion
} from "../lib/map-regions";
import {
  buildRiverPreviewTiles,
  drawRiverLayerToCanvas,
  eraseRiverStrokeFromMap,
  findRiverAtPoint,
  getRiverMidpoint,
  mergeRiverStrokeIntoMap,
  type RiverBrushKind,
  type RiverBrushMode,
  type RiverEnabledMap
} from "../lib/map-rivers";
import { getMapPalette, isMapSelection, type MapInteractionMode, type MapSelection } from "../lib/map-render";

type CanvasPoint = [number, number];

type DragState =
  | {
      mode: "paint-region";
      regionId: string;
    }
  | {
      mode: "erode-region";
      regionId: string;
    }
  | {
      mode: "draw-river";
    };

type ViewTransform = {
  x: number;
  y: number;
  zoom: number;
};

type PanState = {
  startClientX: number;
  startClientY: number;
  originX: number;
  originY: number;
};

type PointerSnapshot = {
  clientX: number;
  clientY: number;
};

type ViewportMetrics = {
  width: number;
  height: number;
  fitScale: number;
  offsetX: number;
  offsetY: number;
};

type LoadedAssetImage = HTMLImageElement | "loading";

export type MapViewTransform = ViewTransform;

const MAP_FONT_FAMILY = "Georgia, Times New Roman, serif";
const MARKER_FONT_SIZE = 24;
const LABEL_FONT_SIZE = 30;

function areViewTransformsEqual(left: ViewTransform, right: ViewTransform): boolean {
  return (
    Math.abs(left.x - right.x) < 0.001 &&
    Math.abs(left.y - right.y) < 0.001 &&
    Math.abs(left.zoom - right.zoom) < 0.0001
  );
}

function areViewportMetricsEqual(left: ViewportMetrics, right: ViewportMetrics): boolean {
  return (
    Math.abs(left.width - right.width) < 0.5 &&
    Math.abs(left.height - right.height) < 0.5 &&
    Math.abs(left.fitScale - right.fitScale) < 0.0001 &&
    Math.abs(left.offsetX - right.offsetX) < 0.5 &&
    Math.abs(left.offsetY - right.offsetY) < 0.5
  );
}

function getViewportDisplayMetrics(
  viewport: WorldMapRecord["viewport"],
  width: number,
  height: number
): ViewportMetrics {
  const safeWidth = Math.max(1, width);
  const safeHeight = Math.max(1, height);
  const fitScale = Math.min(safeWidth / viewport.width, safeHeight / viewport.height);
  const contentWidth = viewport.width * fitScale;
  const contentHeight = viewport.height * fitScale;

  return {
    width: safeWidth,
    height: safeHeight,
    fitScale,
    offsetX: (safeWidth - contentWidth) / 2,
    offsetY: (safeHeight - contentHeight) / 2
  };
}

function getDistance(left: CanvasPoint, right: CanvasPoint): number {
  return Math.hypot(left[0] - right[0], left[1] - right[1]);
}

function appendSamplePoint(
  points: Array<CanvasPoint>,
  point: CanvasPoint,
  minimumDistance: number
): Array<CanvasPoint> {
  const lastPoint = points[points.length - 1];

  if (!lastPoint || getDistance(lastPoint, point) >= minimumDistance) {
    return [...points, point];
  }

  return points;
}

function isPointInsideCircle(point: CanvasPoint, x: number, y: number, radius: number): boolean {
  return Math.hypot(point[0] - x, point[1] - y) <= radius;
}

function isPointInsideRect(
  point: CanvasPoint,
  left: number,
  top: number,
  width: number,
  height: number
): boolean {
  return (
    point[0] >= left &&
    point[0] <= left + width &&
    point[1] >= top &&
    point[1] <= top + height
  );
}

function getTextWidth(
  context: CanvasRenderingContext2D | null,
  text: string,
  size: number
): number {
  if (!context) {
    return text.length * size * 0.6;
  }

  context.save();
  context.font = `${size}px ${MAP_FONT_FAMILY}`;
  const width = context.measureText(text).width;
  context.restore();
  return width;
}

function drawSelectionCircle(
  context: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  stroke: string,
  lineWidth: number
): void {
  context.save();
  context.beginPath();
  context.arc(x, y, radius, 0, Math.PI * 2);
  context.strokeStyle = stroke;
  context.lineWidth = lineWidth;
  context.stroke();
  context.restore();
}

export function MapCanvas({
  map,
  interactionMode,
  selectedElement,
  activeRegionId,
  initialViewTransform,
  brushRadius,
  riverBrushKind,
  riverBrushMode,
  draftRiverResetVersion,
  onSelect,
  onOpenSelection,
  onDraftRiverPointCountChange,
  onViewTransformChange,
  onChange
}: {
  map: RiverEnabledMap;
  interactionMode: MapInteractionMode;
  selectedElement: MapSelection;
  activeRegionId: string | null;
  initialViewTransform: ViewTransform;
  brushRadius: number;
  riverBrushKind: RiverBrushKind;
  riverBrushMode: RiverBrushMode;
  draftRiverResetVersion: number;
  onSelect(selection: MapSelection): void;
  onOpenSelection(selection: NonNullable<MapSelection>): void;
  onDraftRiverPointCountChange(count: number): void;
  onViewTransformChange(transform: ViewTransform): void;
  onChange(map: RiverEnabledMap): void;
}) {
  const palette = getMapPalette(map.style);
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const draftCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const dragRef = useRef<DragState | null>(null);
  const panStateRef = useRef<PanState | null>(null);
  const currentMapRef = useRef(map);
  const selectedElementRef = useRef<MapSelection>(selectedElement);
  const paletteRef = useRef(palette);
  const regionStrokeBaseMapRef = useRef<RiverEnabledMap | null>(null);
  const regionStrokePointsRef = useRef<Array<CanvasPoint>>([]);
  const draftRiverPointsRef = useRef<Array<[number, number]>>([]);
  const brushPreviewRef = useRef<CanvasPoint | null>(null);
  const previewFrameRef = useRef<number | null>(null);
  const pointerFrameRef = useRef<number | null>(null);
  const pendingPointerRef = useRef<PointerSnapshot | null>(null);
  const previewTileCacheRef = useRef<Map<string, Array<{ offsetX: number; offsetY: number; size: number }>>>(
    new Map()
  );
  const suppressClickRef = useRef(false);
  const lastReportedDraftPointCountRef = useRef(0);
  const reportedViewTransformRef = useRef<ViewTransform>(initialViewTransform);
  const assetImagesRef = useRef<Map<string, LoadedAssetImage>>(new Map());
  const [viewTransform, setViewTransform] = useState<ViewTransform>(initialViewTransform);
  const viewTransformRef = useRef<ViewTransform>(initialViewTransform);
  const [panState, setPanState] = useState<PanState | null>(null);
  const [viewportMetrics, setViewportMetrics] = useState<ViewportMetrics>(() =>
    getViewportDisplayMetrics(map.viewport, map.viewport.width, Math.max(820, map.viewport.height))
  );
  const viewportMetricsRef = useRef(viewportMetrics);

  currentMapRef.current = map;
  selectedElementRef.current = selectedElement;
  paletteRef.current = palette;
  viewTransformRef.current = viewTransform;
  viewportMetricsRef.current = viewportMetrics;

  useEffect(() => {
    const viewport = viewportRef.current;

    if (!viewport) {
      return;
    }

    const updateMetrics = () => {
      const nextMetrics = getViewportDisplayMetrics(
        map.viewport,
        viewport.clientWidth || map.viewport.width,
        viewport.clientHeight || Math.max(820, map.viewport.height)
      );

      setViewportMetrics((current) =>
        areViewportMetricsEqual(current, nextMetrics) ? current : nextMetrics
      );
    };

    updateMetrics();

    if (typeof ResizeObserver === "undefined") {
      return;
    }

    const observer = new ResizeObserver(() => {
      updateMetrics();
    });

    observer.observe(viewport);

    return () => {
      observer.disconnect();
    };
  }, [map.viewport.height, map.viewport.width]);

  useEffect(() => {
    if (!areViewTransformsEqual(initialViewTransform, viewTransform)) {
      setViewTransform(initialViewTransform);
    }
  }, [initialViewTransform.x, initialViewTransform.y, initialViewTransform.zoom, map.id]);

  useEffect(() => {
    draftRiverPointsRef.current = [];
    regionStrokeBaseMapRef.current = null;
    regionStrokePointsRef.current = [];
    brushPreviewRef.current = null;
    lastReportedDraftPointCountRef.current = 0;
    onDraftRiverPointCountChange(0);
    clearDraftCanvas();
    schedulePreviewDraw();
  }, [draftRiverResetVersion, map.id, onDraftRiverPointCountChange]);

  useEffect(() => {
    if (areViewTransformsEqual(viewTransform, reportedViewTransformRef.current)) {
      return;
    }

    reportedViewTransformRef.current = viewTransform;
    onViewTransformChange(viewTransform);
  }, [onViewTransformChange, viewTransform]);

  useEffect(() => {
    function handleWindowBlur() {
      flushPendingPointer();

      if (dragRef.current?.mode === "draw-river") {
        finalizeRiverStroke();
        return;
      }

      if (dragRef.current?.mode === "paint-region" || dragRef.current?.mode === "erode-region") {
        finalizeRegionStroke();
        return;
      }

      if (dragRef.current || panStateRef.current) {
        stopDragging();
      }
    }

    window.addEventListener("blur", handleWindowBlur);

    return () => {
      window.removeEventListener("blur", handleWindowBlur);
    };
  }, [brushRadius, onChange, onSelect, riverBrushKind, riverBrushMode]);

  useEffect(() => {
    const baseCanvas = canvasRef.current;
    const draftCanvas = draftCanvasRef.current;
    const previewCanvas = previewCanvasRef.current;

    if (baseCanvas) {
      baseCanvas.width = map.viewport.width;
      baseCanvas.height = map.viewport.height;
    }

    if (draftCanvas) {
      draftCanvas.width = map.viewport.width;
      draftCanvas.height = map.viewport.height;
    }

    if (previewCanvas) {
      previewCanvas.width = map.viewport.width;
      previewCanvas.height = map.viewport.height;
    }

    drawBaseScene();
    clearDraftCanvas();
    schedulePreviewDraw();
  }, [map.viewport.height, map.viewport.width]);

  useEffect(() => {
    drawBaseScene();
  }, [map, palette, selectedElement]);

  useEffect(() => {
    schedulePreviewDraw();
  }, [interactionMode, brushRadius, riverBrushKind, riverBrushMode, selectedElement]);

  useEffect(() => {
    return () => {
      if (previewFrameRef.current !== null) {
        window.cancelAnimationFrame(previewFrameRef.current);
      }

      if (pointerFrameRef.current !== null) {
        window.cancelAnimationFrame(pointerFrameRef.current);
      }
    };
  }, []);

  function updatePanState(nextPanState: PanState | null) {
    panStateRef.current = nextPanState;
    setPanState(nextPanState);
  }

  function clearDraftCanvas() {
    const draftCanvas = draftCanvasRef.current;

    if (!draftCanvas) {
      return;
    }

    const context = draftCanvas.getContext("2d");

    if (!context) {
      return;
    }

    context.clearRect(0, 0, draftCanvas.width, draftCanvas.height);
  }

  function drawDraftSegment(points: Array<[number, number]>) {
    const draftCanvas = draftCanvasRef.current;

    if (!draftCanvas || points.length === 0) {
      return;
    }

    const context = draftCanvas.getContext("2d");

    if (!context) {
      return;
    }

    const tiles = buildRiverPreviewTiles({
      points,
      brush_radius: brushRadius,
      brush_kind: riverBrushKind
    });

    context.save();
    context.fillStyle = riverBrushMode === "erase" ? "#c54b2c" : palette.selectionStroke;
    context.globalAlpha = riverBrushMode === "erase" ? 0.32 : 0.28;
    context.beginPath();
    for (const tile of tiles) {
      context.rect(tile.x, tile.y, tile.size, tile.size);
    }
    context.fill();
    context.restore();
  }

  function getRiverBrushPreviewTiles(point: CanvasPoint): Array<{
    offsetX: number;
    offsetY: number;
    size: number;
  }> {
    const offsetKeyX = ((point[0] % 8) + 8) % 8;
    const offsetKeyY = ((point[1] % 8) + 8) % 8;
    const cacheKey = `${brushRadius}:${riverBrushKind}:${offsetKeyX}:${offsetKeyY}`;
    const cached = previewTileCacheRef.current.get(cacheKey);

    if (cached) {
      return cached;
    }

    const tiles = buildRiverPreviewTiles({
      points: [[offsetKeyX, offsetKeyY]],
      brush_radius: brushRadius,
      brush_kind: riverBrushKind
    }).map((tile) => ({
      offsetX: tile.x - offsetKeyX,
      offsetY: tile.y - offsetKeyY,
      size: tile.size
    }));

    previewTileCacheRef.current.set(cacheKey, tiles);
    return tiles;
  }

  function drawPreviewOverlay() {
    const previewCanvas = previewCanvasRef.current;

    if (!previewCanvas) {
      return;
    }

    const context = previewCanvas.getContext("2d");

    if (!context) {
      return;
    }

    context.clearRect(0, 0, previewCanvas.width, previewCanvas.height);

    const brushPreview = brushPreviewRef.current;

    if (
      (interactionMode === "paint-region" ||
        interactionMode === "erode-region" ||
        interactionMode === "draw-river") &&
      brushPreview
    ) {
      context.save();

      if (interactionMode === "draw-river") {
        const previewTiles = getRiverBrushPreviewTiles(brushPreview);

        context.strokeStyle = riverBrushMode === "erase" ? "#c54b2c" : palette.selectionStroke;
        context.lineWidth = 1.8;
        context.setLineDash([6, 4]);
        context.globalAlpha = 0.72;
        context.beginPath();
        for (const tile of previewTiles) {
          context.rect(
            brushPreview[0] + tile.offsetX,
            brushPreview[1] + tile.offsetY,
            tile.size,
            tile.size
          );
        }
        context.stroke();
      } else {
        context.strokeStyle = palette.selectionStroke;
        context.setLineDash([10, 8]);
        context.lineWidth = 3;
        context.globalAlpha = 0.8;
        context.beginPath();
        context.arc(brushPreview[0], brushPreview[1], brushRadius, 0, Math.PI * 2);
        context.stroke();

        if (interactionMode === "erode-region") {
          context.setLineDash([6, 10]);
          context.lineWidth = 2;
          context.globalAlpha = 0.55;
          context.beginPath();
          context.arc(
            brushPreview[0],
            brushPreview[1],
            Math.max(0, brushRadius - Math.max(24, brushRadius * 0.32)),
            0,
            Math.PI * 2
          );
          context.stroke();
        }
      }

      context.restore();
    }
  }

  function schedulePreviewDraw() {
    if (previewFrameRef.current !== null) {
      window.cancelAnimationFrame(previewFrameRef.current);
    }

    previewFrameRef.current = window.requestAnimationFrame(() => {
      previewFrameRef.current = null;
      drawPreviewOverlay();
    });
  }

  function loadAssetImage(url: string): HTMLImageElement | null {
    const cached = assetImagesRef.current.get(url);

    if (cached instanceof HTMLImageElement) {
      return cached;
    }

    if (cached === "loading") {
      return null;
    }

    const image = new Image();
    image.crossOrigin = "anonymous";
    assetImagesRef.current.set(url, "loading");
    image.onload = () => {
      assetImagesRef.current.set(url, image);
      drawBaseScene();
    };
    image.onerror = () => {
      assetImagesRef.current.delete(url);
    };
    image.src = url;

    return null;
  }

  function drawBaseScene() {
    const canvas = canvasRef.current;

    if (!canvas) {
      return;
    }

    if (canvas.width !== map.viewport.width) {
      canvas.width = map.viewport.width;
    }

    if (canvas.height !== map.viewport.height) {
      canvas.height = map.viewport.height;
    }

    const context = canvas.getContext("2d");

    if (!context) {
      return;
    }

    const currentMap = currentMapRef.current;
    const currentSelectedElement = selectedElementRef.current;
    const currentPalette = paletteRef.current;

    context.clearRect(0, 0, canvas.width, canvas.height);
    context.fillStyle = currentPalette.background;
    context.fillRect(0, 0, canvas.width, canvas.height);

    for (let index = 0; index < currentMap.regions.length; index += 1) {
      const region = normalizeRegion(currentMap.regions[index], currentMap.viewport, index);
      drawRegionToCanvas(
        context,
        region,
        currentMap.viewport,
        isMapSelection(currentSelectedElement, "region", region.id),
        currentPalette.selectionStroke
      );
    }

    drawRiverLayerToCanvas(
      context,
      currentMap,
      currentPalette,
      currentSelectedElement?.kind === "river" ? currentSelectedElement.id : null
    );

    for (const asset of currentMap.assets) {
      const frame = getMapAssetFrame(asset.kind, asset.scale);
      const left = asset.x - frame.width / 2;
      const top = asset.y - frame.height / 2;

      if (isMapSelection(currentSelectedElement, "asset", asset.id)) {
        context.save();
        context.strokeStyle = currentPalette.selectionStroke;
        context.lineWidth = 3;
        context.setLineDash([10, 8]);
        context.strokeRect(left - 8, top - 8, frame.width + 16, frame.height + 16);
        context.restore();
      }

      const image = loadAssetImage(asset.url);

      if (image) {
        context.drawImage(image, left, top, frame.width, frame.height);
      } else {
        context.save();
        context.fillStyle = "rgba(255, 255, 255, 0.28)";
        context.fillRect(left, top, frame.width, frame.height);
        context.strokeStyle = "rgba(0, 0, 0, 0.18)";
        context.strokeRect(left, top, frame.width, frame.height);
        context.restore();
      }
    }

    context.save();
    context.font = `${MARKER_FONT_SIZE}px ${MAP_FONT_FAMILY}`;
    context.textBaseline = "alphabetic";
    context.fillStyle = currentPalette.textFill;

    for (const marker of currentMap.markers) {
      if (isMapSelection(currentSelectedElement, "marker", marker.id)) {
        drawSelectionCircle(context, marker.x, marker.y, 18, currentPalette.selectionStroke, 4);
      }

      context.save();
      context.fillStyle = currentPalette.markerFill;

      if (marker.kind === "mountain") {
        context.beginPath();
        context.moveTo(marker.x, marker.y - 16);
        context.lineTo(marker.x - 14, marker.y + 12);
        context.lineTo(marker.x + 14, marker.y + 12);
        context.closePath();
        context.fill();
      } else {
        context.beginPath();
        context.arc(marker.x, marker.y, 10, 0, Math.PI * 2);
        context.fill();
      }

      context.restore();
      context.fillText(marker.name ?? marker.kind, marker.x + 16, marker.y + 4);
    }

    for (const settlement of currentMap.settlements) {
      if (isMapSelection(currentSelectedElement, "settlement", settlement.id)) {
        drawSelectionCircle(context, settlement.x, settlement.y, 18, currentPalette.selectionStroke, 4);
      }

      context.save();
      context.fillStyle = "#f7f1dd";
      context.strokeStyle = currentPalette.markerFill;
      context.lineWidth = 3;
      context.fillRect(settlement.x - 9, settlement.y - 9, 18, 18);
      context.strokeRect(settlement.x - 9, settlement.y - 9, 18, 18);
      context.restore();

      context.fillText(settlement.name ?? settlement.kind, settlement.x + 16, settlement.y + 4);
    }

    for (const resource of currentMap.resources) {
      if (isMapSelection(currentSelectedElement, "resource", resource.id)) {
        drawSelectionCircle(context, resource.x, resource.y, 18, currentPalette.selectionStroke, 4);
      }

      context.save();
      context.beginPath();
      context.moveTo(resource.x, resource.y - 12);
      context.lineTo(resource.x - 12, resource.y);
      context.lineTo(resource.x, resource.y + 12);
      context.lineTo(resource.x + 12, resource.y);
      context.closePath();
      context.fillStyle = "#d5c1a2";
      context.strokeStyle = currentPalette.markerFill;
      context.lineWidth = 3;
      context.fill();
      context.stroke();
      context.restore();

      context.fillText(resource.name ?? resource.kind, resource.x + 16, resource.y + 4);
    }

    context.font = `${LABEL_FONT_SIZE}px ${MAP_FONT_FAMILY}`;

    for (const label of currentMap.labels) {
      if (isMapSelection(currentSelectedElement, "label", label.id)) {
        context.save();
        context.fillStyle = currentPalette.selectionStroke;
        context.beginPath();
        context.arc(label.x - 12, label.y - 12, 10, 0, Math.PI * 2);
        context.fill();
        context.restore();
      }

      context.fillText(label.text, label.x, label.y);
    }

    context.restore();

    if (currentSelectedElement?.kind === "river") {
      const selectedRiver = currentMap.rivers.find((river) => river.id === currentSelectedElement.id);

      if (selectedRiver) {
        const midpoint = getRiverMidpoint(selectedRiver.points);
        context.save();
        context.fillStyle = currentPalette.selectionStroke;
        context.beginPath();
        context.arc(midpoint[0], midpoint[1], 8, 0, Math.PI * 2);
        context.fill();
        context.restore();
      }
    }
  }

  function applyWorkspaceShift(offsetX: number, offsetY: number) {
    if (offsetX === 0 && offsetY === 0) {
      return;
    }

    setViewTransform((current) => ({
      ...current,
      x: current.x - offsetX * current.zoom,
      y: current.y - offsetY * current.zoom
    }));
  }

  function expandMapForStrokePoints(
    sourceMap: RiverEnabledMap,
    points: Array<CanvasPoint>
  ): {
    map: RiverEnabledMap;
    points: Array<CanvasPoint>;
    offsetX: number;
    offsetY: number;
  } {
    if (points.length === 0) {
      return {
        map: sourceMap,
        points: [],
        offsetX: 0,
        offsetY: 0
      };
    }

    let minX = points[0][0];
    let minY = points[0][1];
    let maxX = points[0][0];
    let maxY = points[0][1];

    for (let index = 1; index < points.length; index += 1) {
      const [x, y] = points[index];
      minX = Math.min(minX, x);
      minY = Math.min(minY, y);
      maxX = Math.max(maxX, x);
      maxY = Math.max(maxY, y);
    }

    const ensured = ensureViewportForBounds(sourceMap, {
      minX,
      minY,
      maxX,
      maxY
    });
    const shiftedPoints =
      ensured.offsetX === 0 && ensured.offsetY === 0
        ? [...points]
        : points.map(([x, y]) => [x + ensured.offsetX, y + ensured.offsetY] as CanvasPoint);

    return {
      map: ensured.map,
      points: shiftedPoints,
      offsetX: ensured.offsetX,
      offsetY: ensured.offsetY
    };
  }

  function stopDragging() {
    dragRef.current = null;
    updatePanState(null);
  }

  function updateDraftRiverPoints(
    point: CanvasPoint,
    offsetX: number,
    offsetY: number,
    forceAppend = false
  ): Array<CanvasPoint> {
    const shiftedPoints = draftRiverPointsRef.current.map(
      ([draftX, draftY]) => [draftX + offsetX, draftY + offsetY] as CanvasPoint
    );
    const previousLastPoint = shiftedPoints[shiftedPoints.length - 1] ?? null;
    const nextPoints = forceAppend
      ? [...shiftedPoints, point]
      : appendSamplePoint(shiftedPoints, point, Math.max(2, Math.min(4, brushRadius * 0.06)));

    if (forceAppend || !previousLastPoint || nextPoints.length > shiftedPoints.length) {
      drawDraftSegment(previousLastPoint ? [previousLastPoint, point] : [point]);
    }

    draftRiverPointsRef.current = nextPoints;

    if (
      forceAppend ||
      nextPoints.length === 0 ||
      nextPoints.length - lastReportedDraftPointCountRef.current >= 12
    ) {
      lastReportedDraftPointCountRef.current = nextPoints.length;
      onDraftRiverPointCountChange(nextPoints.length);
    }

    return nextPoints;
  }

  function finalizeRegionStroke() {
    const dragState = dragRef.current;
    const baseMap = regionStrokeBaseMapRef.current;
    const strokePoints = regionStrokePointsRef.current;

    regionStrokeBaseMapRef.current = null;
    regionStrokePointsRef.current = [];

    if (
      !dragState ||
      (dragState.mode !== "paint-region" && dragState.mode !== "erode-region") ||
      !baseMap ||
      strokePoints.length === 0
    ) {
      stopDragging();
      return;
    }

    const expanded = expandMapForStrokePoints(baseMap, strokePoints);

    if (expanded.offsetX !== 0 || expanded.offsetY !== 0) {
      const nextMap = applyRegionStroke(
        expanded.map,
        dragState.regionId,
        expanded.points,
        brushRadius,
        dragState.mode === "erode-region" ? "erode" : "paint"
      );

      currentMapRef.current = nextMap;
      applyWorkspaceShift(expanded.offsetX, expanded.offsetY);
      onChange(nextMap);
    }

    stopDragging();
  }

  function finalizeRiverStroke() {
    if (draftRiverPointsRef.current.length === 0) {
      stopDragging();
      return;
    }

    const expanded = expandMapForStrokePoints(currentMapRef.current as RiverEnabledMap, draftRiverPointsRef.current);
    const riverMap = expanded.map;
    const strokePoints = expanded.points;

    if (expanded.offsetX !== 0 || expanded.offsetY !== 0) {
      applyWorkspaceShift(expanded.offsetX, expanded.offsetY);
    }

    if (riverBrushMode === "erase") {
      const result = eraseRiverStrokeFromMap(riverMap, {
        id: `river-erase-${Date.now()}`,
        points: strokePoints,
        brush_radius: brushRadius,
        brush_kind: riverBrushKind
      });

      currentMapRef.current = result.map;
      onChange(result.map);
      onSelect(null);
    } else {
      const result = mergeRiverStrokeIntoMap(riverMap, {
        id: `river-${Date.now()}`,
        points: strokePoints,
        brush_radius: brushRadius,
        brush_kind: riverBrushKind
      });

      currentMapRef.current = result.map;
      onChange(result.map);
    }
    draftRiverPointsRef.current = [];
    brushPreviewRef.current = null;
    lastReportedDraftPointCountRef.current = 0;
    onDraftRiverPointCountChange(0);
    clearDraftCanvas();
    schedulePreviewDraw();
    stopDragging();
  }

  function findRegionAt(point: CanvasPoint) {
    for (let index = currentMapRef.current.regions.length - 1; index >= 0; index -= 1) {
      const region = normalizeRegion(
        currentMapRef.current.regions[index],
        currentMapRef.current.viewport,
        index
      );

      if (isPointInsideRegion(region, currentMapRef.current.viewport, point)) {
        return region;
      }
    }

    return null;
  }

  function getBaseContext() {
    return canvasRef.current?.getContext("2d") ?? null;
  }

  function findLabelAt(point: CanvasPoint): MapSelection {
    const context = getBaseContext();

    for (let index = currentMapRef.current.labels.length - 1; index >= 0; index -= 1) {
      const label = currentMapRef.current.labels[index];
      const width = getTextWidth(context, label.text, LABEL_FONT_SIZE);

      if (
        isPointInsideCircle(point, label.x - 12, label.y - 12, 12) ||
        isPointInsideRect(point, label.x, label.y - LABEL_FONT_SIZE, width, LABEL_FONT_SIZE * 1.25)
      ) {
        return { kind: "label", id: label.id };
      }
    }

    return null;
  }

  function findResourceAt(point: CanvasPoint): MapSelection {
    const context = getBaseContext();

    for (let index = currentMapRef.current.resources.length - 1; index >= 0; index -= 1) {
      const resource = currentMapRef.current.resources[index];
      const width = getTextWidth(context, resource.name ?? resource.kind, MARKER_FONT_SIZE);

      if (
        isPointInsideCircle(point, resource.x, resource.y, 18) ||
        isPointInsideRect(point, resource.x + 16, resource.y - MARKER_FONT_SIZE, width, MARKER_FONT_SIZE * 1.2)
      ) {
        return { kind: "resource", id: resource.id };
      }
    }

    return null;
  }

  function findSettlementAt(point: CanvasPoint): MapSelection {
    const context = getBaseContext();

    for (let index = currentMapRef.current.settlements.length - 1; index >= 0; index -= 1) {
      const settlement = currentMapRef.current.settlements[index];
      const width = getTextWidth(context, settlement.name ?? settlement.kind, MARKER_FONT_SIZE);

      if (
        isPointInsideRect(point, settlement.x - 12, settlement.y - 12, 24, 24) ||
        isPointInsideRect(
          point,
          settlement.x + 16,
          settlement.y - MARKER_FONT_SIZE,
          width,
          MARKER_FONT_SIZE * 1.2
        )
      ) {
        return { kind: "settlement", id: settlement.id };
      }
    }

    return null;
  }

  function findMarkerAt(point: CanvasPoint): MapSelection {
    const context = getBaseContext();

    for (let index = currentMapRef.current.markers.length - 1; index >= 0; index -= 1) {
      const marker = currentMapRef.current.markers[index];
      const width = getTextWidth(context, marker.name ?? marker.kind, MARKER_FONT_SIZE);

      if (
        isPointInsideCircle(point, marker.x, marker.y, marker.kind === "mountain" ? 18 : 14) ||
        isPointInsideRect(point, marker.x + 16, marker.y - MARKER_FONT_SIZE, width, MARKER_FONT_SIZE * 1.2)
      ) {
        return { kind: "marker", id: marker.id };
      }
    }

    return null;
  }

  function findAssetAt(point: CanvasPoint): MapSelection {
    for (let index = currentMapRef.current.assets.length - 1; index >= 0; index -= 1) {
      const asset = currentMapRef.current.assets[index];
      const frame = getMapAssetFrame(asset.kind, asset.scale);
      const left = asset.x - frame.width / 2;
      const top = asset.y - frame.height / 2;

      if (isPointInsideRect(point, left, top, frame.width, frame.height)) {
        return { kind: "asset", id: asset.id };
      }
    }

    return null;
  }

  function findSelectionAt(point: CanvasPoint): MapSelection {
    const labelSelection = findLabelAt(point);

    if (labelSelection) {
      return labelSelection;
    }

    const resourceSelection = findResourceAt(point);

    if (resourceSelection) {
      return resourceSelection;
    }

    const settlementSelection = findSettlementAt(point);

    if (settlementSelection) {
      return settlementSelection;
    }

    const markerSelection = findMarkerAt(point);

    if (markerSelection) {
      return markerSelection;
    }

    const assetSelection = findAssetAt(point);

    if (assetSelection) {
      return assetSelection;
    }

    const river = findRiverAtPoint(currentMapRef.current as RiverEnabledMap, point);

    if (river) {
      return { kind: "river", id: river.id };
    }

    const region = findRegionAt(point);

    return region ? { kind: "region", id: region.id } : null;
  }

  function getContentPointFromClient(clientX: number, clientY: number): CanvasPoint | null {
    const viewport = viewportRef.current;
    const metrics = viewportMetricsRef.current;

    if (!viewport || metrics.fitScale <= 0) {
      return null;
    }

    const rect = viewport.getBoundingClientRect();
    return [
      (clientX - rect.left - metrics.offsetX) / metrics.fitScale,
      (clientY - rect.top - metrics.offsetY) / metrics.fitScale
    ];
  }

  function getCanvasPointFromClient(clientX: number, clientY: number): CanvasPoint | null {
    const contentPoint = getContentPointFromClient(clientX, clientY);

    if (!contentPoint) {
      return null;
    }

    const current = viewTransformRef.current;

    return [
      Math.round((contentPoint[0] - current.x) / current.zoom),
      Math.round((contentPoint[1] - current.y) / current.zoom)
    ];
  }

  function startRegionPaint(clientX: number, clientY: number) {
    if (!activeRegionId) {
      return;
    }

    const rawPoint = getCanvasPointFromClient(clientX, clientY);

    if (!rawPoint) {
      return;
    }

    const currentMap = currentMapRef.current;
    const nextMap =
      interactionMode === "erode-region"
        ? erodeRegion(currentMap, activeRegionId, rawPoint, brushRadius)
        : paintRegion(currentMap, activeRegionId, rawPoint, brushRadius);

    regionStrokeBaseMapRef.current = currentMap;
    regionStrokePointsRef.current = [rawPoint];
    brushPreviewRef.current = rawPoint;
    schedulePreviewDraw();
    dragRef.current = {
      mode: interactionMode === "erode-region" ? "erode-region" : "paint-region",
      regionId: activeRegionId
    };
    currentMapRef.current = nextMap;
    onSelect({ kind: "region", id: activeRegionId });
    onChange(nextMap);
  }

  function startRiverStroke(clientX: number, clientY: number) {
    const rawPoint = getCanvasPointFromClient(clientX, clientY);

    if (!rawPoint) {
      return;
    }

    brushPreviewRef.current = rawPoint;
    clearDraftCanvas();
    schedulePreviewDraw();
    dragRef.current = {
      mode: "draw-river"
    };
    updateDraftRiverPoints(rawPoint, 0, 0, true);
  }

  function processPointerPosition(clientX: number, clientY: number) {
    const currentPanState = panStateRef.current;

    if (currentPanState) {
      const fitScale = viewportMetricsRef.current.fitScale;

      if (fitScale <= 0) {
        return;
      }

      setViewTransform((current) => ({
        ...current,
        x: currentPanState.originX + (clientX - currentPanState.startClientX) / fitScale,
        y: currentPanState.originY + (clientY - currentPanState.startClientY) / fitScale
      }));
      return;
    }

    const point = getCanvasPointFromClient(clientX, clientY);

    if (!point) {
      return;
    }

    if (
      interactionMode === "paint-region" ||
      interactionMode === "erode-region" ||
      interactionMode === "draw-river"
    ) {
      brushPreviewRef.current = point;
      schedulePreviewDraw();
    }

    const dragState = dragRef.current;

    if (!dragState) {
      return;
    }

    if (dragState.mode === "draw-river") {
      brushPreviewRef.current = point;
      schedulePreviewDraw();
      updateDraftRiverPoints(point, 0, 0);
      return;
    }

    regionStrokePointsRef.current = appendSamplePoint(regionStrokePointsRef.current, point, 2);

    const nextMap =
      dragState.mode === "erode-region"
        ? erodeRegion(currentMapRef.current, dragState.regionId, point, brushRadius)
        : paintRegion(currentMapRef.current, dragState.regionId, point, brushRadius);
    currentMapRef.current = nextMap;
    brushPreviewRef.current = point;
    schedulePreviewDraw();
    onChange(nextMap);
  }

  function schedulePointerProcessing(clientX: number, clientY: number) {
    pendingPointerRef.current = { clientX, clientY };

    if (pointerFrameRef.current !== null) {
      return;
    }

    pointerFrameRef.current = window.requestAnimationFrame(() => {
      pointerFrameRef.current = null;
      const pendingPointer = pendingPointerRef.current;
      pendingPointerRef.current = null;

      if (pendingPointer) {
        processPointerPosition(pendingPointer.clientX, pendingPointer.clientY);
      }
    });
  }

  function flushPendingPointer(forcePointer?: PointerSnapshot) {
    if (pointerFrameRef.current !== null) {
      window.cancelAnimationFrame(pointerFrameRef.current);
      pointerFrameRef.current = null;
    }

    const pendingPointer = forcePointer ?? pendingPointerRef.current;
    pendingPointerRef.current = null;

    if (pendingPointer) {
      processPointerPosition(pendingPointer.clientX, pendingPointer.clientY);
    }
  }

  function releaseSuppressedClickSoon() {
    window.setTimeout(() => {
      suppressClickRef.current = false;
    }, 0);
  }

  function handlePointerDown(event: PointerEvent<HTMLDivElement>) {
    if (event.button === 1) {
      event.preventDefault();
      suppressClickRef.current = true;
      event.currentTarget.setPointerCapture(event.pointerId);
      updatePanState({
        startClientX: event.clientX,
        startClientY: event.clientY,
        originX: viewTransformRef.current.x,
        originY: viewTransformRef.current.y
      });
      return;
    }

    if (event.button !== 0) {
      return;
    }

    if (interactionMode === "paint-region" || interactionMode === "erode-region") {
      event.preventDefault();
      suppressClickRef.current = true;
      event.currentTarget.setPointerCapture(event.pointerId);
      startRegionPaint(event.clientX, event.clientY);
      return;
    }

    if (interactionMode === "draw-river") {
      event.preventDefault();
      suppressClickRef.current = true;
      event.currentTarget.setPointerCapture(event.pointerId);
      startRiverStroke(event.clientX, event.clientY);
    }
  }

  function handlePointerMove(event: PointerEvent<HTMLDivElement>) {
    if (dragRef.current || panStateRef.current) {
      event.preventDefault();
    }

    schedulePointerProcessing(event.clientX, event.clientY);
  }

  function handlePointerUp(event: PointerEvent<HTMLDivElement>) {
    flushPendingPointer({
      clientX: event.clientX,
      clientY: event.clientY
    });

    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }

    if (dragRef.current?.mode === "draw-river") {
      releaseSuppressedClickSoon();
      finalizeRiverStroke();
      return;
    }

    if (dragRef.current?.mode === "paint-region" || dragRef.current?.mode === "erode-region") {
      releaseSuppressedClickSoon();
      finalizeRegionStroke();
      return;
    }

    releaseSuppressedClickSoon();
    stopDragging();
  }

  function handlePointerCancel(event: PointerEvent<HTMLDivElement>) {
    flushPendingPointer({
      clientX: event.clientX,
      clientY: event.clientY
    });

    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }

    if (dragRef.current?.mode === "draw-river") {
      releaseSuppressedClickSoon();
      finalizeRiverStroke();
      return;
    }

    if (dragRef.current?.mode === "paint-region" || dragRef.current?.mode === "erode-region") {
      releaseSuppressedClickSoon();
      finalizeRegionStroke();
      return;
    }

    releaseSuppressedClickSoon();
    stopDragging();
  }

  function handlePointerLeave() {
    if (dragRef.current || panStateRef.current) {
      return;
    }

    brushPreviewRef.current = null;
    schedulePreviewDraw();
  }

  function handleWheel(event: WheelEvent<HTMLDivElement>) {
    if (event.ctrlKey || event.metaKey) {
      return;
    }

    if (!event.altKey) {
      return;
    }

    event.preventDefault();
    const pointer = getContentPointFromClient(event.clientX, event.clientY);

    if (!pointer) {
      return;
    }

    const [pointerX, pointerY] = pointer;

    setViewTransform((current) => {
      const nextZoom = Math.min(4.5, Math.max(0.45, current.zoom * (event.deltaY < 0 ? 1.12 : 0.9)));
      const worldX = (pointerX - current.x) / current.zoom;
      const worldY = (pointerY - current.y) / current.zoom;

      return {
        zoom: nextZoom,
        x: pointerX - worldX * nextZoom,
        y: pointerY - worldY * nextZoom
      };
    });
  }

  function handleCanvasClick(event: MouseEvent<HTMLDivElement>) {
    if (suppressClickRef.current) {
      suppressClickRef.current = false;
      return;
    }

    const point = getCanvasPointFromClient(event.clientX, event.clientY);

    if (!point) {
      return;
    }

    if (interactionMode === "add-settlement") {
      const ensured = expandMapForStrokePoints(currentMapRef.current, [point]);
      const name = window.prompt("Settlement name", "New Settlement") ?? "New Settlement";
      const settlementId = `settlement-${Date.now()}`;
      const nextMap: RiverEnabledMap = {
        ...ensured.map,
        settlements: [
          ...ensured.map.settlements,
          {
            id: settlementId,
            kind: "city",
            x: ensured.points[0][0],
            y: ensured.points[0][1],
            name
          }
        ]
      };
      if (ensured.offsetX !== 0 || ensured.offsetY !== 0) {
        applyWorkspaceShift(ensured.offsetX, ensured.offsetY);
      }
      currentMapRef.current = nextMap;
      onChange(nextMap);
      onSelect({ kind: "settlement", id: settlementId });
      return;
    }

    if (interactionMode === "add-resource") {
      const ensured = expandMapForStrokePoints(currentMapRef.current, [point]);
      const name = window.prompt("Resource site name", "New Resource Site") ?? "New Resource Site";
      const resourceType = window.prompt(
        "Resource kind (mine, farm, forest, quarry, ruin, landmark)",
        "mine"
      );
      const resourceId = `resource-${Date.now()}`;
      const kind: RiverEnabledMap["resources"][number]["kind"] =
        resourceType === "farm" ||
        resourceType === "forest" ||
        resourceType === "quarry" ||
        resourceType === "ruin" ||
        resourceType === "landmark"
          ? resourceType
          : "mine";
      const nextMap: RiverEnabledMap = {
        ...ensured.map,
        resources: [
          ...ensured.map.resources,
          {
            id: resourceId,
            kind,
            x: ensured.points[0][0],
            y: ensured.points[0][1],
            name
          }
        ]
      };
      if (ensured.offsetX !== 0 || ensured.offsetY !== 0) {
        applyWorkspaceShift(ensured.offsetX, ensured.offsetY);
      }
      currentMapRef.current = nextMap;
      onChange(nextMap);
      onSelect({ kind: "resource", id: resourceId });
      return;
    }

    if (interactionMode === "add-label") {
      const ensured = expandMapForStrokePoints(currentMapRef.current, [point]);
      const text = window.prompt("Label text", "New Label") ?? "New Label";
      const labelId = `label-${Date.now()}`;
      const nextMap: RiverEnabledMap = {
        ...ensured.map,
        labels: [
          ...ensured.map.labels,
          {
            id: labelId,
            text,
            x: ensured.points[0][0],
            y: ensured.points[0][1]
          }
        ]
      };
      if (ensured.offsetX !== 0 || ensured.offsetY !== 0) {
        applyWorkspaceShift(ensured.offsetX, ensured.offsetY);
      }
      currentMapRef.current = nextMap;
      onChange(nextMap);
      onSelect({ kind: "label", id: labelId });
      return;
    }

    if (interactionMode === "draw-river") {
      return;
    }

    if (interactionMode === "inspect") {
      const selection = findSelectionAt(point);
      onSelect(selection);
    }
  }

  function handleCanvasDoubleClick(event: MouseEvent<HTMLDivElement>) {
    if (interactionMode !== "inspect") {
      return;
    }

    const point = getCanvasPointFromClient(event.clientX, event.clientY);

    if (!point) {
      return;
    }

    const selection = findSelectionAt(point);

    if (
      selection &&
      (selection.kind === "region" ||
        selection.kind === "asset" ||
        selection.kind === "settlement" ||
        selection.kind === "resource")
    ) {
      event.stopPropagation();
      onOpenSelection(selection);
    }
  }

  const stageTransform = `translate(${viewportMetrics.offsetX + viewTransform.x * viewportMetrics.fitScale}px, ${
    viewportMetrics.offsetY + viewTransform.y * viewportMetrics.fitScale
  }px) scale(${viewTransform.zoom * viewportMetrics.fitScale})`;

  return (
    <section className="wb-card">
      <div className="wb-section-heading">
        <div>
          <p className="wb-kicker">Canvas</p>
          <h2>{map.title}</h2>
        </div>
        <div className="button-row">
          <span className="chip">{Math.round(viewTransform.zoom * 100)}%</span>
          <span className="chip">Alt+Wheel Zoom</span>
          <button
            className="wb-button wb-button--ghost wb-button--compact"
            type="button"
            onClick={() => setViewTransform({ x: 0, y: 0, zoom: 1 })}
          >
            Reset View
          </button>
        </div>
      </div>
      <div
        ref={viewportRef}
        style={{
          position: "relative",
          width: "100%",
          minHeight: 820,
          aspectRatio: `${map.viewport.width} / ${map.viewport.height}`,
          borderRadius: 16,
          overflow: "hidden",
          background: palette.background,
          touchAction: "none",
          contain: "layout paint style",
          cursor:
            panState
              ? "grabbing"
              : interactionMode === "paint-region" ||
                  interactionMode === "erode-region" ||
                  interactionMode === "draw-river"
                ? "crosshair"
                : "default"
        }}
        onWheel={handleWheel}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerCancel}
        onPointerLeave={handlePointerLeave}
        onClick={handleCanvasClick}
        onDoubleClick={handleCanvasDoubleClick}
      >
        <div
          style={{
            position: "absolute",
            left: 0,
            top: 0,
            width: map.viewport.width,
            height: map.viewport.height,
            transform: stageTransform,
            transformOrigin: "0 0",
            willChange: "transform",
            contain: "paint"
          }}
        >
          <canvas
            ref={canvasRef}
            width={map.viewport.width}
            height={map.viewport.height}
            style={{
              position: "absolute",
              inset: 0,
              width: map.viewport.width,
              height: map.viewport.height,
              display: "block",
              pointerEvents: "none"
            }}
          />
          <canvas
            ref={draftCanvasRef}
            width={map.viewport.width}
            height={map.viewport.height}
            style={{
              position: "absolute",
              inset: 0,
              width: map.viewport.width,
              height: map.viewport.height,
              display: "block",
              pointerEvents: "none"
            }}
          />
          <canvas
            ref={previewCanvasRef}
            width={map.viewport.width}
            height={map.viewport.height}
            style={{
              position: "absolute",
              inset: 0,
              width: map.viewport.width,
              height: map.viewport.height,
              display: "block",
              pointerEvents: "none"
            }}
          />
        </div>
      </div>
    </section>
  );
}
