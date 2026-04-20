import { useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import { MapCanvas, type MapViewTransform } from "../components/map-canvas";
import { MapToolbar } from "../components/map-toolbar";
import { WorkbenchShell } from "../components/workbench-shell";
import type {
  ApiClient,
  SuggestMapNamesInput,
  WorldCardRecord,
  WorldMapRecord,
  WorldSummary
} from "../lib/api-client";
import {
  getMapPalette,
  type MapInteractionMode,
  type MapSelection
} from "../lib/map-render";
import {
  buildMapAssetPrompt,
  getMapAssetFrame,
  getMapAssetLabel,
  type MapAssetPresetKind
} from "../lib/map-assets";
import {
  deleteRiverFromMap,
  drawRiverLayerToCanvas,
  getRiverMidpoint,
  normalizeRiverMap,
  shiftRiverInMap,
  type RiverEnabledMap,
  type RiverBrushKind,
  type RiverBrushMode
} from "../lib/map-rivers";
import {
  createEmptyRegion,
  drawRegionToCanvas,
  getDefaultRegionColor,
  getRegionCenter,
  normalizeRegion
} from "../lib/map-regions";
import { buildStarterCard } from "../lib/worldbuilding-catalog";

function parseViewTransform(search: string): MapViewTransform {
  const params = new URLSearchParams(search);
  const x = Number(params.get("x"));
  const y = Number(params.get("y"));
  const zoom = Number(params.get("zoom"));

  return {
    x: Number.isFinite(x) ? x : 0,
    y: Number.isFinite(y) ? y : 0,
    zoom:
      Number.isFinite(zoom) && zoom >= 0.45 && zoom <= 4.5
        ? zoom
        : 1
  };
}

function formatViewValue(value: number): string {
  return value.toFixed(4).replace(/\.?0+$/, "");
}

function buildMapReturnTo(pathname: string, transform: MapViewTransform): string {
  const params = new URLSearchParams();
  params.set("x", formatViewValue(transform.x));
  params.set("y", formatViewValue(transform.y));
  params.set("zoom", formatViewValue(transform.zoom));
  return `${pathname}?${params.toString()}`;
}

function shiftTargetLabels(
  labels: WorldMapRecord["labels"],
  targetId: string,
  dx: number,
  dy: number
): WorldMapRecord["labels"] {
  return labels.map((label) =>
    label.target_id === targetId ? { ...label, x: label.x + dx, y: label.y + dy } : label
  );
}

function upsertTargetLabel(
  map: RiverEnabledMap,
  targetId: string,
  text: string,
  position: [number, number]
): RiverEnabledMap {
  const linkedLabels = map.labels.filter((label) => label.target_id === targetId);

  if (linkedLabels.length > 0) {
    return {
      ...map,
      labels: map.labels.map((label) =>
        label.target_id === targetId ? { ...label, text, x: position[0], y: position[1] } : label
      )
    };
  }

  return {
    ...map,
    labels: [
      ...map.labels,
      {
        id: `${targetId}-label`,
        text,
        x: position[0],
        y: position[1],
        target_id: targetId
      }
    ]
  };
}

function getMarkerLabelPosition(marker: WorldMapRecord["markers"][number]): [number, number] {
  return [marker.x + 16, marker.y - (marker.kind === "mountain" ? 14 : 18)];
}

function getSettlementLabelPosition(
  settlement: WorldMapRecord["settlements"][number]
): [number, number] {
  return [settlement.x + 16, settlement.y - 18];
}

function getResourceLabelPosition(resource: WorldMapRecord["resources"][number]): [number, number] {
  return [resource.x + 16, resource.y - 18];
}

function getSelectionAnchorPoint(
  map: RiverEnabledMap,
  selection: MapSelection
): [number, number] {
  const fallback: [number, number] = [
    Math.round(map.viewport.width / 2),
    Math.round(map.viewport.height / 2)
  ];

  if (!selection) {
    return fallback;
  }

  if (selection.kind === "region") {
    const region = map.regions.find((entry) => entry.id === selection.id);
    return region ? getRegionCenter(region, map.viewport) : fallback;
  }

  if (selection.kind === "marker") {
    const marker = map.markers.find((entry) => entry.id === selection.id);
    return marker ? [marker.x, marker.y] : fallback;
  }

  if (selection.kind === "settlement") {
    const settlement = map.settlements.find((entry) => entry.id === selection.id);
    return settlement ? [settlement.x, settlement.y] : fallback;
  }

  if (selection.kind === "resource") {
    const resource = map.resources.find((entry) => entry.id === selection.id);
    return resource ? [resource.x, resource.y] : fallback;
  }

  if (selection.kind === "label") {
    const label = map.labels.find((entry) => entry.id === selection.id);
    return label ? [label.x, label.y] : fallback;
  }

  if (selection.kind === "river") {
    const river = map.rivers.find((entry) => entry.id === selection.id);
    return river ? getRiverMidpoint(river.points) : fallback;
  }

  const asset = map.assets.find((entry) => entry.id === selection.id);
  return asset ? [asset.x, asset.y] : fallback;
}

async function loadMapAssetImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.crossOrigin = "anonymous";
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error(`Failed to load asset image: ${url}`));
    image.src = url;
  });
}

function readMapLayer<T>(value: T[] | undefined): T[] {
  return Array.isArray(value) ? [...value] : [];
}

type LegacyWorldMapDocument = WorldMapRecord & {
  rivers?: Array<{
    id: string;
    points: Array<[number, number]>;
    brush_radius?: number;
    brush_kind?: RiverBrushKind;
    card_id?: string;
  }>;
  regions?: WorldMapRecord["regions"];
  markers?: WorldMapRecord["markers"];
  settlements?: WorldMapRecord["settlements"];
  resources?: WorldMapRecord["resources"];
  labels?: WorldMapRecord["labels"];
  assets?: WorldMapRecord["assets"];
};

export function normalizeMapDocument(map: WorldMapRecord): RiverEnabledMap {
  const legacyMap = map as LegacyWorldMapDocument;
  const markers = readMapLayer(legacyMap.markers);
  const settlements = readMapLayer(legacyMap.settlements);
  const resources = readMapLayer(legacyMap.resources);
  const rivers = readMapLayer(legacyMap.rivers);
  const regions = readMapLayer(legacyMap.regions);
  const labels = readMapLayer(legacyMap.labels);
  const assets = readMapLayer(legacyMap.assets);
  const terrainMarkers: WorldMapRecord["markers"] = [];

  for (const marker of markers) {
    if (marker.kind === "city" || marker.kind === "port") {
      if (!settlements.some((entry) => entry.id === marker.id)) {
        settlements.push({
          id: marker.id,
          kind: marker.kind,
          x: marker.x,
          y: marker.y,
          name: marker.name,
          card_id: marker.card_id
        });
      }
      continue;
    }

    if (marker.kind === "ruin" || marker.kind === "landmark") {
      if (!resources.some((entry) => entry.id === marker.id)) {
        resources.push({
          id: marker.id,
          kind: marker.kind,
          x: marker.x,
          y: marker.y,
          name: marker.name,
          card_id: marker.card_id
        });
      }
      continue;
    }

    terrainMarkers.push(marker);
  }

  return normalizeRiverMap({
    ...map,
    landmasses: [],
    rivers: rivers.map((river) => ({
      ...river,
      brush_radius:
        typeof river.brush_radius === "number" && Number.isFinite(river.brush_radius)
          ? Math.max(6, river.brush_radius)
          : 18,
      brush_kind: river.brush_kind ?? "round"
    })),
    markers: terrainMarkers,
    settlements,
    resources,
    labels,
    assets,
    regions: regions.map((region, index) => normalizeRegion(region, map.viewport, index))
  } as RiverEnabledMap);
}

function shiftSelectedElement(
  map: RiverEnabledMap,
  selection: MapSelection,
  dx: number,
  dy: number
): RiverEnabledMap {
  if (!selection) {
    return map;
  }

  if (selection.kind === "marker") {
    return {
      ...map,
      markers: map.markers.map((marker) =>
        marker.id === selection.id ? { ...marker, x: marker.x + dx, y: marker.y + dy } : marker
      ),
      labels: shiftTargetLabels(map.labels, selection.id, dx, dy)
    };
  }

  if (selection.kind === "settlement") {
    return {
      ...map,
      settlements: map.settlements.map((settlement) =>
        settlement.id === selection.id
          ? { ...settlement, x: settlement.x + dx, y: settlement.y + dy }
          : settlement
      ),
      labels: shiftTargetLabels(map.labels, selection.id, dx, dy)
    };
  }

  if (selection.kind === "resource") {
    return {
      ...map,
      resources: map.resources.map((resource) =>
        resource.id === selection.id
          ? { ...resource, x: resource.x + dx, y: resource.y + dy }
          : resource
      ),
      labels: shiftTargetLabels(map.labels, selection.id, dx, dy)
    };
  }

  if (selection.kind === "river") {
    return shiftRiverInMap(map, selection.id, dx, dy);
  }

  if (selection.kind === "asset") {
    return {
      ...map,
      assets: map.assets.map((asset) =>
        asset.id === selection.id ? { ...asset, x: asset.x + dx, y: asset.y + dy } : asset
      )
    };
  }

  if (selection.kind === "label") {
    return {
      ...map,
      labels: map.labels.map((label) =>
        label.id === selection.id ? { ...label, x: label.x + dx, y: label.y + dy } : label
      )
    };
  }

  return map;
}

function deleteSelectedElement(map: RiverEnabledMap, selection: MapSelection): RiverEnabledMap {
  if (!selection) {
    return map;
  }

  if (selection.kind === "marker") {
    return {
      ...map,
      markers: map.markers.filter((marker) => marker.id !== selection.id),
      labels: map.labels.filter((label) => label.target_id !== selection.id)
    };
  }

  if (selection.kind === "settlement") {
    return {
      ...map,
      settlements: map.settlements.filter((settlement) => settlement.id !== selection.id),
      labels: map.labels.filter((label) => label.target_id !== selection.id)
    };
  }

  if (selection.kind === "resource") {
    return {
      ...map,
      resources: map.resources.filter((resource) => resource.id !== selection.id),
      labels: map.labels.filter((label) => label.target_id !== selection.id)
    };
  }

  if (selection.kind === "river") {
    return deleteRiverFromMap(map, selection.id);
  }

  if (selection.kind === "asset") {
    return {
      ...map,
      assets: map.assets.filter((asset) => asset.id !== selection.id)
    };
  }

  if (selection.kind === "region") {
    return {
      ...map,
      regions: map.regions.filter((region) => region.id !== selection.id)
    };
  }

  return {
    ...map,
    labels: map.labels.filter((label) => label.id !== selection.id)
  };
}

function formatMapKindLabel(value: string): string {
  return value
    .split(/[-_\s]+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

function getSelectedLabel(map: RiverEnabledMap, selection: MapSelection): string {
  if (!selection) {
    return "Nothing Selected";
  }

  if (selection.kind === "region") {
    return map.regions.find((entry) => entry.id === selection.id)?.name ?? "Region";
  }

  if (selection.kind === "marker") {
    const marker = map.markers.find((entry) => entry.id === selection.id);
    return marker ? `Terrain: ${marker.name ?? formatMapKindLabel(marker.kind)}` : "Terrain Marker";
  }

  if (selection.kind === "settlement") {
    const settlement = map.settlements.find((entry) => entry.id === selection.id);
    return settlement
      ? `Settlement: ${settlement.name ?? formatMapKindLabel(settlement.kind)}`
      : "Settlement";
  }

  if (selection.kind === "resource") {
    const resource = map.resources.find((entry) => entry.id === selection.id);
    return resource ? `Resource: ${resource.name ?? formatMapKindLabel(resource.kind)}` : "Resource";
  }

  if (selection.kind === "river") {
    const river = map.rivers.find((entry) => entry.id === selection.id);
    const riverLabel = map.labels.find((entry) => entry.target_id === selection.id);
    return riverLabel?.text ?? (river ? `水体（${river.points.length} 点）` : "水体");
  }

  if (selection.kind === "asset") {
    const asset = map.assets.find((entry) => entry.id === selection.id);
    return asset ? `Asset: ${getMapAssetLabel(asset.kind)}` : "Asset";
  }

  const label = map.labels.find((entry) => entry.id === selection.id);
  return label ? `Label: ${label.text}` : "Label";
}

function applySuggestedName(
  map: RiverEnabledMap,
  selection: MapSelection,
  name: string
): RiverEnabledMap {
  if (!selection) {
    return {
      ...map,
      title: name
    };
  }

  if (selection.kind === "region") {
    return {
      ...map,
      regions: map.regions.map((region) =>
        region.id === selection.id ? { ...region, name } : region
      )
    };
  }

  if (selection.kind === "marker") {
    const nextMap = {
      ...map,
      markers: map.markers.map((marker) =>
        marker.id === selection.id ? { ...marker, name } : marker
      )
    };
    const marker = nextMap.markers.find((entry) => entry.id === selection.id);
    return marker ? upsertTargetLabel(nextMap, selection.id, name, getMarkerLabelPosition(marker)) : nextMap;
  }

  if (selection.kind === "settlement") {
    const nextMap = {
      ...map,
      settlements: map.settlements.map((settlement) =>
        settlement.id === selection.id ? { ...settlement, name } : settlement
      )
    };
    const settlement = nextMap.settlements.find((entry) => entry.id === selection.id);
    return settlement
      ? upsertTargetLabel(nextMap, selection.id, name, getSettlementLabelPosition(settlement))
      : nextMap;
  }

  if (selection.kind === "resource") {
    const nextMap = {
      ...map,
      resources: map.resources.map((resource) =>
        resource.id === selection.id ? { ...resource, name } : resource
      )
    };
    const resource = nextMap.resources.find((entry) => entry.id === selection.id);
    return resource
      ? upsertTargetLabel(nextMap, selection.id, name, getResourceLabelPosition(resource))
      : nextMap;
  }

  if (selection.kind === "river") {
    const river = map.rivers.find((entry) => entry.id === selection.id);

    if (!river) {
      return map;
    }

    const [x, y] = getRiverMidpoint(river.points);
    return upsertTargetLabel(map, selection.id, name, [x + 18, y - 12]);
  }

  if (selection.kind === "label") {
    return {
      ...map,
      labels: map.labels.map((label) =>
        label.id === selection.id ? { ...label, text: name } : label
      )
    };
  }

  return map;
}

function buildSuggestionInput(map: RiverEnabledMap, selection: MapSelection): SuggestMapNamesInput {
  if (!selection) {
    return {
      target: "map",
      count: 6,
      context: `${map.regions.length} regions, ${map.settlements.length} settlements, ${map.resources.length} resources, ${map.rivers.length} rivers`
    };
  }

  if (selection.kind === "marker") {
    const marker = map.markers.find((entry) => entry.id === selection.id);
    return {
      target: "marker",
      count: 6,
      marker_kind: marker?.kind ?? "mountain",
      context: marker?.name ?? marker?.kind ?? "mountain range"
    };
  }

  if (selection.kind === "settlement") {
    const settlement = map.settlements.find((entry) => entry.id === selection.id);
    return {
      target: "settlement",
      count: 6,
      context: settlement?.name ?? settlement?.kind ?? "settlement"
    };
  }

  if (selection.kind === "resource") {
    const resource = map.resources.find((entry) => entry.id === selection.id);
    return {
      target: "resource",
      count: 6,
      context: resource?.name ?? resource?.kind ?? "resource site"
    };
  }

  if (selection.kind === "region") {
    const region = map.regions.find((entry) => entry.id === selection.id);
    return {
      target: "label",
      count: 6,
      context: region?.name ?? "region"
    };
  }

  if (selection.kind === "river") {
    const riverLabel = map.labels.find((entry) => entry.target_id === selection.id);
    return {
      target: "label",
      count: 6,
      context: riverLabel?.text ?? "river or lake"
    };
  }

  const label = map.labels.find((entry) => entry.id === selection.id);
  return {
    target: "label",
    count: 6,
    context: label?.text ?? "map label"
  };
}

function renameSelectedElement(map: RiverEnabledMap, selection: MapSelection): RiverEnabledMap {
  if (!selection || selection.kind === "asset") {
    return map;
  }

  if (selection.kind === "region") {
    const region = map.regions.find((entry) => entry.id === selection.id);
    const nextName = window.prompt("Rename region", region?.name ?? "New Region");
    return nextName ? applySuggestedName(map, selection, nextName) : map;
  }

  if (selection.kind === "marker") {
    const marker = map.markers.find((entry) => entry.id === selection.id);
    const nextName = window.prompt("Rename terrain feature", marker?.name ?? "New Mountain");
    return nextName ? applySuggestedName(map, selection, nextName) : map;
  }

  if (selection.kind === "settlement") {
    const settlement = map.settlements.find((entry) => entry.id === selection.id);
    const nextName = window.prompt("Rename settlement", settlement?.name ?? "New Settlement");
    return nextName ? applySuggestedName(map, selection, nextName) : map;
  }

  if (selection.kind === "resource") {
    const resource = map.resources.find((entry) => entry.id === selection.id);
    const nextName = window.prompt("Rename resource site", resource?.name ?? "New Resource Site");
    return nextName ? applySuggestedName(map, selection, nextName) : map;
  }

  if (selection.kind === "river") {
    const currentLabel = map.labels.find((entry) => entry.target_id === selection.id);
    const nextText = window.prompt("重命名水体", currentLabel?.text ?? "新水体");
    return nextText ? applySuggestedName(map, selection, nextText) : map;
  }

  const label = map.labels.find((entry) => entry.id === selection.id);
  const nextText = window.prompt("Rename label", label?.text ?? "New Label");
  return nextText ? applySuggestedName(map, selection, nextText) : map;
}

async function exportMapAsPng(map: RiverEnabledMap): Promise<void> {
  const canvas = document.createElement("canvas");
  canvas.width = map.viewport.width;
  canvas.height = map.viewport.height;
  const context = canvas.getContext("2d");

  if (!context) {
    throw new Error("Canvas export is not available in this browser.");
  }

  const palette = getMapPalette(map.style);
  context.fillStyle = palette.background;
  context.fillRect(0, 0, canvas.width, canvas.height);

  for (let index = 0; index < map.regions.length; index += 1) {
    const region = normalizeRegion(map.regions[index], map.viewport, index);
    drawRegionToCanvas(context, region, map.viewport, false, palette.selectionStroke);
  }

  drawRiverLayerToCanvas(context, map, palette);

  for (const asset of map.assets) {
    try {
      const image = await loadMapAssetImage(asset.url);
      const frame = getMapAssetFrame(asset.kind, asset.scale);
      context.drawImage(
        image,
        asset.x - frame.width / 2,
        asset.y - frame.height / 2,
        frame.width,
        frame.height
      );
    } catch {
      // Ignore assets that cannot be loaded into the export canvas.
    }
  }

  for (const marker of map.markers) {
    context.fillStyle = palette.markerFill;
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
    context.fillStyle = palette.textFill;
    context.font = "24px Georgia";
    context.fillText(marker.name ?? marker.kind, marker.x + 16, marker.y + 4);
  }

  for (const settlement of map.settlements) {
    context.fillStyle = "#f7f1dd";
    context.strokeStyle = palette.markerFill;
    context.lineWidth = 3;
    context.beginPath();
    context.roundRect(settlement.x - 9, settlement.y - 9, 18, 18, 4);
    context.fill();
    context.stroke();
    context.fillStyle = palette.textFill;
    context.font = "24px Georgia";
    context.fillText(settlement.name ?? settlement.kind, settlement.x + 16, settlement.y + 4);
  }

  for (const resource of map.resources) {
    context.fillStyle = "#d5c1a2";
    context.strokeStyle = palette.markerFill;
    context.lineWidth = 3;
    context.beginPath();
    context.moveTo(resource.x, resource.y - 12);
    context.lineTo(resource.x - 12, resource.y);
    context.lineTo(resource.x, resource.y + 12);
    context.lineTo(resource.x + 12, resource.y);
    context.closePath();
    context.fill();
    context.stroke();
    context.fillStyle = palette.textFill;
    context.font = "24px Georgia";
    context.fillText(resource.name ?? resource.kind, resource.x + 16, resource.y + 4);
  }

  for (const label of map.labels) {
    context.fillStyle = palette.textFill;
    context.font = "30px Georgia";
    context.fillText(label.text, label.x, label.y);
  }

  const link = document.createElement("a");
  link.href = canvas.toDataURL("image/png");
  link.download = `${slugifyFileName(map.title || "fantasy-map")}.png`;
  link.click();
}

function slugifyFileName(value: string): string {
  const slug = value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

  return slug || "fantasy-map";
}

function buildMapSaveInput(
  map: RiverEnabledMap
): Omit<WorldMapRecord, "updated_at" | "world_id"> {
  const normalizedMap = normalizeMapDocument(map);

  return {
    id: normalizedMap.id,
    title: normalizedMap.title,
    seed: normalizedMap.seed,
    style: normalizedMap.style,
    viewport: normalizedMap.viewport,
    landmasses: [],
    river_layer: normalizedMap.river_layer,
    rivers: normalizedMap.rivers.map((river) => ({
      id: river.id,
      points: river.points,
      brush_radius: river.brush_radius,
      brush_kind: river.brush_kind
    })),
    regions: normalizedMap.regions,
    markers: normalizedMap.markers,
    settlements: normalizedMap.settlements,
    resources: normalizedMap.resources,
    labels: normalizedMap.labels,
    assets: normalizedMap.assets
  } as Omit<WorldMapRecord, "updated_at" | "world_id">;
}

function getLinkedCardId(
  map: RiverEnabledMap,
  selection: NonNullable<MapSelection>
): string | null {
  if (selection.kind === "region") {
    return map.regions.find((region) => region.id === selection.id)?.card_id ?? null;
  }

  if (selection.kind === "settlement") {
    return map.settlements.find((settlement) => settlement.id === selection.id)?.card_id ?? null;
  }

  if (selection.kind === "resource") {
    return map.resources.find((resource) => resource.id === selection.id)?.card_id ?? null;
  }

  if (selection.kind === "asset") {
    return map.assets.find((asset) => asset.id === selection.id)?.card_id ?? null;
  }

  return null;
}

function linkSelectionToCard(
  map: RiverEnabledMap,
  selection: NonNullable<MapSelection>,
  cardId: string
): RiverEnabledMap {
  if (selection.kind === "region") {
    return {
      ...map,
      regions: map.regions.map((region) =>
        region.id === selection.id ? { ...region, card_id: cardId } : region
      )
    };
  }

  if (selection.kind === "settlement") {
    return {
      ...map,
      settlements: map.settlements.map((settlement) =>
        settlement.id === selection.id ? { ...settlement, card_id: cardId } : settlement
      )
    };
  }

  if (selection.kind === "resource") {
    return {
      ...map,
      resources: map.resources.map((resource) =>
        resource.id === selection.id ? { ...resource, card_id: cardId } : resource
      )
    };
  }

  if (selection.kind === "asset") {
    return {
      ...map,
      assets: map.assets.map((asset) =>
        asset.id === selection.id ? { ...asset, card_id: cardId } : asset
      )
    };
  }

  return map;
}

function buildSelectionCard(
  map: RiverEnabledMap,
  selection: NonNullable<MapSelection>,
  createdAt: string
): WorldCardRecord | null {
  if (selection.kind === "region") {
    const region = map.regions.find((entry) => entry.id === selection.id);

    if (!region) {
      return null;
    }

    const cardType: WorldCardRecord["type"] = "map-region";
    const cardId = region.card_id ?? `${cardType}-${region.id}`;
    const title = region.name?.trim() || "Untitled Region";
    const [x, y] = getRegionCenter(region, map.viewport);

    return buildStarterCard(cardType, title, cardId, createdAt, {
      library: "map",
      map_id: map.id,
      map_title: map.title,
      map_object_kind: "region",
      map_object_id: region.id,
      position: { x, y },
      color: region.color ?? getDefaultRegionColor(0)
    });
  }

  if (selection.kind === "settlement") {
    const settlement = map.settlements.find((entry) => entry.id === selection.id);

    if (!settlement) {
      return null;
    }

    const cardType: WorldCardRecord["type"] = "settlement";
    const cardId = settlement.card_id ?? `${cardType}-${settlement.id}`;
    const title = settlement.name?.trim() || "Untitled Settlement";

    return buildStarterCard(cardType, title, cardId, createdAt, {
      library: "map",
      map_id: map.id,
      map_title: map.title,
      map_object_kind: "settlement",
      map_object_id: settlement.id,
      settlement_kind: settlement.kind,
      position: {
        x: settlement.x,
        y: settlement.y
      }
    });
  }

  if (selection.kind === "resource") {
    const resource = map.resources.find((entry) => entry.id === selection.id);

    if (!resource) {
      return null;
    }

    const cardType: WorldCardRecord["type"] = "resource-site";
    const cardId = resource.card_id ?? `${cardType}-${resource.id}`;
    const title = resource.name?.trim() || `Untitled ${formatMapKindLabel(resource.kind)}`;

    return buildStarterCard(cardType, title, cardId, createdAt, {
      library: "map",
      map_id: map.id,
      map_title: map.title,
      map_object_kind: "resource",
      map_object_id: resource.id,
      resource_kind: resource.kind,
      position: {
        x: resource.x,
        y: resource.y
      }
    });
  }

  if (selection.kind === "asset") {
    const asset = map.assets.find((entry) => entry.id === selection.id);

    if (!asset) {
      return null;
    }

    const cardType: WorldCardRecord["type"] = "resource-site";
    const cardId = asset.card_id ?? `${cardType}-${asset.id}`;
    const title = `${getMapAssetLabel(asset.kind)} Detail`;

    return buildStarterCard(cardType, title, cardId, createdAt, {
      library: "map",
      map_id: map.id,
      map_title: map.title,
      map_object_kind: "asset",
      map_object_id: asset.id,
      asset_kind: asset.kind,
      position: {
        x: asset.x,
        y: asset.y
      }
    });
  }

  return null;
}

export function MapEditorPage({
  api,
  fullscreen = false
}: {
  api: Pick<
    ApiClient,
    | "getWorld"
    | "getMap"
    | "saveMap"
    | "saveCard"
    | "suggestMapNames"
    | "generateMapFeatures"
    | "uploadAsset"
    | "generateImage"
  >;
  fullscreen?: boolean;
}) {
  const navigate = useNavigate();
  const location = useLocation();
  const { worldId = "", mapId = "" } = useParams();
  const [world, setWorld] = useState<WorldSummary | null>(null);
  const [map, setMap] = useState<RiverEnabledMap | null>(null);
  const [interactionMode, setInteractionMode] = useState<MapInteractionMode>("inspect");
  const [selectedElement, setSelectedElement] = useState<MapSelection>(null);
  const [activeRegionId, setActiveRegionId] = useState<string | null>(null);
  const [suggestionNames, setSuggestionNames] = useState<string[]>([]);
  const [draftRiverPointCount, setDraftRiverPointCount] = useState(0);
  const [draftRiverResetVersion, setDraftRiverResetVersion] = useState(0);
  const [assetPresetKind, setAssetPresetKind] = useState<MapAssetPresetKind>("forest");
  const [assetPrompt, setAssetPrompt] = useState("");
  const [assetNegativePrompt, setAssetNegativePrompt] = useState("");
  const [assetProvider, setAssetProvider] = useState<"comfyui" | "openai-images">("openai-images");
  const [assetScale, setAssetScale] = useState(1);
  const [brushRadius, setBrushRadius] = useState(120);
  const [riverBrushKind, setRiverBrushKind] = useState<RiverBrushKind>("round");
  const [riverBrushMode, setRiverBrushMode] = useState<RiverBrushMode>("paint");
  const [isSaving, setIsSaving] = useState(false);
  const [isSuggesting, setIsSuggesting] = useState(false);
  const [isGeneratingFeatures, setIsGeneratingFeatures] = useState(false);
  const [isGeneratingAsset, setIsGeneratingAsset] = useState(false);
  const [isUploadingAsset, setIsUploadingAsset] = useState(false);
  const [statusMessage, setStatusMessage] = useState("");
  const [persistedViewTransform, setPersistedViewTransform] = useState<MapViewTransform>(() =>
    parseViewTransform(location.search)
  );
  const liveViewTransformRef = useRef<MapViewTransform>(persistedViewTransform);
  const internalSearchUpdateRef = useRef<string | null>(null);
  const persistViewTransformTimeoutRef = useRef<number | null>(null);

  useEffect(() => {
    if (!fullscreen) {
      return;
    }

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [fullscreen]);

  useEffect(() => {
    return () => {
      if (persistViewTransformTimeoutRef.current !== null) {
        window.clearTimeout(persistViewTransformTimeoutRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (internalSearchUpdateRef.current === location.search) {
      internalSearchUpdateRef.current = null;
      return;
    }

    const nextTransform = parseViewTransform(location.search);
    liveViewTransformRef.current = nextTransform;
    setPersistedViewTransform(nextTransform);
  }, [location.search]);

  function schedulePersistedViewTransform(transform: MapViewTransform) {
    liveViewTransformRef.current = transform;

    if (persistViewTransformTimeoutRef.current !== null) {
      window.clearTimeout(persistViewTransformTimeoutRef.current);
    }

    persistViewTransformTimeoutRef.current = window.setTimeout(() => {
      const nextUrl = buildMapReturnTo(location.pathname, liveViewTransformRef.current);
      const nextSearch = nextUrl.slice(location.pathname.length);

      persistViewTransformTimeoutRef.current = null;

      if (location.search === nextSearch) {
        setPersistedViewTransform(liveViewTransformRef.current);
        return;
      }

      internalSearchUpdateRef.current = nextSearch;
      window.history.replaceState(window.history.state, "", nextUrl);
      setPersistedViewTransform(liveViewTransformRef.current);
    }, 180);
  }

  useEffect(() => {
    if (interactionMode !== "draw-river") {
      return;
    }

    setStatusMessage(
      riverBrushMode === "erase"
        ? "Drag across rivers to erase touched sections."
        : "Drag on the canvas to paint rivers. Crossing strokes will merge automatically."
    );
  }, [interactionMode, riverBrushMode]);

  useEffect(() => {
    let isActive = true;

    async function load() {
      const [nextWorld, nextMap] = await Promise.all([api.getWorld(worldId), api.getMap(worldId, mapId)]);

      if (!isActive) {
        return;
      }

      const normalizedMap = normalizeMapDocument(nextMap);

      setWorld(nextWorld);
      setMap(normalizedMap);
      setSelectedElement(null);
      setActiveRegionId(normalizedMap.regions[0]?.id ?? null);
      setSuggestionNames([]);
      setDraftRiverPointCount(0);
      setDraftRiverResetVersion((current) => current + 1);
      setStatusMessage("");
    }

    void load();

    return () => {
      isActive = false;
    };
  }, [api, mapId, worldId]);

  if (!world || !map) {
    return <main className="page-state">Loading map editor...</main>;
  }

  const selectedLabel =
    selectedElement?.kind === "river"
      ? (() => {
          const river = map.rivers.find((entry) => entry.id === selectedElement.id);
          const riverLabel = map.labels.find((entry) => entry.target_id === selectedElement.id);
          return riverLabel?.text ?? (river ? `River (${river.points.length} points)` : "River");
        })()
      : getSelectedLabel(map, selectedElement);

  const content = (
    <div className="map-editor-page">
      <div className="map-editor-page__header">
        <div>
          <p className="wb-kicker">Map Workspace</p>
          <h1>{map.title}</h1>
        </div>
        <div className="map-editor-page__actions">
          {fullscreen ? (
            <Link
              className="wb-button wb-button--ghost wb-button--compact"
              to={`/worlds/${worldId}/maps/${mapId}`}
            >
              Standard Editor
            </Link>
          ) : (
            <>
              <Link
                className="wb-button wb-button--ghost wb-button--compact"
                to={`/worlds/${worldId}/maps/${mapId}/workspace`}
              >
                Fullscreen Workspace
              </Link>
              <a
                className="wb-button wb-button--ghost wb-button--compact"
                href={`/worlds/${worldId}/maps/${mapId}/workspace`}
                target="_blank"
                rel="noreferrer"
              >
                New Window
              </a>
            </>
          )}
          <Link className="wb-button wb-button--ghost wb-button--compact" to={`/worlds/${worldId}/maps`}>
            Map Library
          </Link>
        </div>
      </div>

      <div className={`map-editor-layout ${fullscreen ? "map-editor-layout--fullscreen" : ""}`}>
        <div className="map-editor-layout__sidebar">
          <MapToolbar
            map={map}
            interactionMode={interactionMode}
            selectedElement={selectedElement}
            selectedLabel={selectedLabel}
            suggestionNames={suggestionNames}
            brushRadius={brushRadius}
            riverBrushKind={riverBrushKind}
            riverBrushMode={riverBrushMode}
            isSaving={isSaving}
            isSuggesting={isSuggesting}
            isGeneratingFeatures={isGeneratingFeatures}
            statusMessage={statusMessage}
            draftRiverPointCount={draftRiverPointCount}
            assetPresetKind={assetPresetKind}
            assetPrompt={assetPrompt}
            assetNegativePrompt={assetNegativePrompt}
            assetProvider={assetProvider}
            assetScale={assetScale}
            activeRegionId={activeRegionId}
            isGeneratingAsset={isGeneratingAsset}
            isUploadingAsset={isUploadingAsset}
            fullscreen={fullscreen}
            onInteractionModeChange={(mode) => {
              setInteractionMode(mode);
              if (mode !== "draw-river") {
                setDraftRiverPointCount(0);
                setDraftRiverResetVersion((current) => current + 1);
              }
              if (mode === "paint-region") {
                setStatusMessage(
                  activeRegionId
                    ? "Paint directly on the canvas to assign territory to the active region."
                    : "Create a region first, then paint on the canvas."
                );
                return;
              }
              if (mode === "erode-region") {
                setStatusMessage(
                  activeRegionId
                    ? "Use the brush edge to erode the active region and carve the border."
                    : "Create or select a region first, then erode its edge."
                );
                return;
              }
              if (mode === "draw-river") {
                setStatusMessage("按住拖拽绘制水体，单击也可落一个湖泊。水体会随笔刷半径改变宽度。");
                return;
              }
              setStatusMessage("");
            }}
            onMapChange={(nextMap) => {
              const normalizedMap = normalizeMapDocument(nextMap);
              setMap(normalizedMap);
              if (activeRegionId && !normalizedMap.regions.some((region) => region.id === activeRegionId)) {
                setActiveRegionId(normalizedMap.regions[0]?.id ?? null);
              }
              setSuggestionNames([]);
              setStatusMessage("");
            }}
            onBrushRadiusChange={setBrushRadius}
            onRiverBrushKindChange={(kind) => {
              setRiverBrushKind(kind);
              setStatusMessage(
                riverBrushMode === "erase"
                  ? `River eraser shape: ${kind}.`
                  : `River brush shape: ${kind}.`
              );
            }}
            onRiverBrushModeChange={(mode) => {
              setRiverBrushMode(mode);
              if (interactionMode === "draw-river") {
                setStatusMessage(
                  mode === "erase"
                    ? "Drag across rivers to erase touched sections."
                    : "Drag on the canvas to paint rivers. Crossing strokes will merge automatically."
                );
              }
            }}
            onShiftSelection={(dx, dy) => {
              setMap((current) =>
                current ? normalizeMapDocument(shiftSelectedElement(current, selectedElement, dx, dy)) : current
              );
              setSuggestionNames([]);
              setStatusMessage("");
            }}
            onRenameSelection={() => {
              if (selectedElement?.kind === "river") {
                setMap((current) => {
                  if (!current) {
                    return current;
                  }

                  const currentLabel = current.labels.find(
                    (entry) => entry.target_id === selectedElement.id
                  );
                  const nextName = window.prompt(
                    "Rename river",
                    currentLabel?.text ?? "New River"
                  );

                  return nextName
                    ? normalizeMapDocument(
                        applySuggestedName(current, selectedElement, nextName)
                      )
                    : current;
                });
              } else {
                setMap((current) =>
                  current ? normalizeMapDocument(renameSelectedElement(current, selectedElement)) : current
                );
              }
              setSuggestionNames([]);
              setStatusMessage("");
            }}
            onDeleteSelection={() => {
              if (selectedElement?.kind === "region" && selectedElement.id === activeRegionId) {
                const remaining = map.regions.filter((region) => region.id !== selectedElement.id);
                setActiveRegionId(remaining[0]?.id ?? null);
              }
              setMap((current) =>
                current ? normalizeMapDocument(deleteSelectedElement(current, selectedElement)) : current
              );
              setSelectedElement(null);
              setSuggestionNames([]);
              setStatusMessage("Selection deleted.");
            }}
            onClearSelection={() => {
              setSelectedElement(null);
              setSuggestionNames([]);
              setStatusMessage("");
            }}
            onFinishRiver={() => {
              setStatusMessage("现在水体会在松开鼠标时自动提交。");
            }}
            onCancelRiver={() => {
              setDraftRiverPointCount(0);
              setDraftRiverResetVersion((current) => current + 1);
              setStatusMessage("已取消当前水体笔迹。");
            }}
            onAddRegion={() => {
              const nextRegion = createEmptyRegion(map.viewport, map.regions.length);
              const nextMap = normalizeMapDocument({
                ...map,
                regions: [...map.regions, nextRegion]
              });
              setMap(nextMap);
              setActiveRegionId(nextRegion.id);
              setSelectedElement({ kind: "region", id: nextRegion.id });
              setInteractionMode("paint-region");
              setSuggestionNames([]);
              setStatusMessage("Paint directly on the canvas to define the new region. The workspace expands as needed.");
            }}
            onActiveRegionChange={(regionId) => {
              setActiveRegionId(regionId);
              setSelectedElement({ kind: "region", id: regionId });
              setSuggestionNames([]);
              setStatusMessage("");
            }}
            onRegionNameChange={(regionId, name) => {
              setMap((current) =>
                current
                  ? {
                      ...current,
                      regions: current.regions.map((region) =>
                        region.id === regionId ? { ...region, name } : region
                      )
                    }
                  : current
              );
            }}
            onRegionColorChange={(regionId, color) => {
              setMap((current) =>
                current
                  ? {
                      ...current,
                      regions: current.regions.map((region, index) =>
                        region.id === regionId
                          ? { ...region, color }
                          : {
                              ...region,
                              color: region.color ?? getDefaultRegionColor(index)
                            }
                      )
                    }
                  : current
              );
            }}
            onAssetPresetKindChange={setAssetPresetKind}
            onAssetPromptChange={setAssetPrompt}
            onAssetNegativePromptChange={setAssetNegativePrompt}
            onAssetProviderChange={setAssetProvider}
            onAssetScaleChange={setAssetScale}
            onUploadAsset={async (file) => {
              setIsUploadingAsset(true);

              try {
                const { url } = await api.uploadAsset(worldId, file);
                setMap((current) => {
                  if (!current) {
                    return current;
                  }

                  const [x, y] = getSelectionAnchorPoint(current, selectedElement);
                  const assetId = `asset-${Date.now()}`;

                  return {
                    ...current,
                    assets: [
                      ...current.assets,
                      {
                        id: assetId,
                        kind: assetPresetKind,
                        url,
                        x,
                        y,
                        scale: assetScale
                      }
                    ]
                  };
                });
                setStatusMessage("Asset uploaded to the map.");
              } catch (error) {
                setStatusMessage(error instanceof Error ? error.message : "Asset upload failed.");
              } finally {
                setIsUploadingAsset(false);
              }
            }}
            onSuggestNames={async () => {
              setIsSuggesting(true);

              try {
                const result = await api.suggestMapNames(
                  worldId,
                  map.id,
                  buildSuggestionInput(map, selectedElement)
                );
                setSuggestionNames(result.names);
                setStatusMessage(result.names.length > 0 ? "Name suggestions generated." : "No suggestions returned.");
              } catch (error) {
                setStatusMessage(error instanceof Error ? error.message : "Name generation failed.");
              } finally {
                setIsSuggesting(false);
              }
            }}
            onApplySuggestion={(name) => {
              setMap((current) =>
                current ? normalizeMapDocument(applySuggestedName(current, selectedElement, name)) : current
              );
              setStatusMessage(`Applied name: ${name}`);
            }}
            onGenerateAsset={async () => {
              setIsGeneratingAsset(true);

              try {
                const result = await api.generateImage(worldId, {
                  prompt: buildMapAssetPrompt(assetPresetKind, assetPrompt),
                  negative_prompt:
                    assetNegativePrompt.trim() || "photorealistic, 3d render, border, frame, text, watermark",
                  provider: assetProvider
                });

                setMap((current) => {
                  if (!current) {
                    return current;
                  }

                  const [x, y] = getSelectionAnchorPoint(current, selectedElement);
                  const assetId = `asset-${Date.now()}`;

                  return {
                    ...current,
                    assets: [
                      ...current.assets,
                      {
                        id: assetId,
                        kind: assetPresetKind,
                        url: result.url,
                        x,
                        y,
                        scale: assetScale
                      }
                    ]
                  };
                });
                setStatusMessage(`${getMapAssetLabel(assetPresetKind)} asset generated.`);
              } catch (error) {
                setStatusMessage(error instanceof Error ? error.message : "Asset generation failed.");
              } finally {
                setIsGeneratingAsset(false);
              }
            }}
            onGenerateFeatures={async (feature) => {
              setIsGeneratingFeatures(true);

              try {
                const result = await api.generateMapFeatures(worldId, map.id, { feature });
                setMap((current) =>
                  current
                    ? normalizeMapDocument({
                        ...current,
                        markers: [...current.markers, ...result.markers],
                        settlements: [...current.settlements, ...result.settlements],
                        resources: [...current.resources, ...result.resources],
                        labels: [...current.labels, ...result.labels]
                      })
                    : current
                );
                setSuggestionNames([]);
                setStatusMessage(
                  feature === "mountains" ? "Mountain layer generated." : "Settlement layer generated."
                );
              } catch (error) {
                setStatusMessage(error instanceof Error ? error.message : "Feature generation failed.");
              } finally {
                setIsGeneratingFeatures(false);
              }
            }}
            onExportPng={async () => {
              try {
                await exportMapAsPng(map);
                setStatusMessage("PNG exported.");
              } catch (error) {
                setStatusMessage(error instanceof Error ? error.message : "PNG export failed.");
              }
            }}
            onSave={async () => {
              setIsSaving(true);

              try {
                const saved = await api.saveMap(worldId, buildMapSaveInput(map));
                setMap(normalizeMapDocument(saved));
                setStatusMessage("Map saved.");
              } catch (error) {
                setStatusMessage(error instanceof Error ? error.message : "Map save failed.");
              } finally {
                setIsSaving(false);
              }
            }}
          />
        </div>

        <div className="map-editor-layout__canvas">
          <MapCanvas
            map={map}
            interactionMode={interactionMode}
            selectedElement={selectedElement}
            activeRegionId={activeRegionId}
            initialViewTransform={persistedViewTransform}
            brushRadius={brushRadius}
            riverBrushKind={riverBrushKind}
            riverBrushMode={riverBrushMode}
            draftRiverResetVersion={draftRiverResetVersion}
            onSelect={(selection) => {
              setSelectedElement(selection);
              if (selection?.kind === "region") {
                setActiveRegionId(selection.id);
              }
              setSuggestionNames([]);
              setStatusMessage("");
            }}
            onOpenSelection={async (selection) => {
              setSelectedElement(selection);
              setSuggestionNames([]);

              const existingCardId = getLinkedCardId(map, selection);

              if (existingCardId) {
                setStatusMessage("");
                navigate(
                  `/worlds/${worldId}/cards/${existingCardId}?returnTo=${encodeURIComponent(
                    buildMapReturnTo(location.pathname, liveViewTransformRef.current)
                  )}`
                );
                return;
              }

              const nextCard = buildSelectionCard(map, selection, new Date().toISOString());

              if (!nextCard) {
                setStatusMessage("Only regions, settlements, resources, and placed assets can open cards right now.");
                return;
              }

              try {
                await api.saveCard(worldId, nextCard);
                const linkedMap = linkSelectionToCard(map, selection, nextCard.id);
                const savedMap = await api.saveMap(worldId, buildMapSaveInput(linkedMap));
                setMap(normalizeMapDocument(savedMap));
                setStatusMessage("");
                navigate(
                  `/worlds/${worldId}/cards/${nextCard.id}?returnTo=${encodeURIComponent(
                    buildMapReturnTo(location.pathname, liveViewTransformRef.current)
                  )}`
                );
              } catch (error) {
                setStatusMessage(
                  error instanceof Error ? error.message : "Failed to open the linked card."
                );
              }
            }}
            onDraftRiverPointCountChange={setDraftRiverPointCount}
            onViewTransformChange={schedulePersistedViewTransform}
            onChange={(nextMap) => {
              setMap(normalizeMapDocument(nextMap));
              setSuggestionNames([]);
              setStatusMessage("");
            }}
          />

          <section className="wb-card map-stats-card">
            <div className="wb-section-heading">
              <div>
                <p className="wb-kicker">Stats</p>
                <h2>Map Layers</h2>
              </div>
            </div>
            <div className="map-stats-grid">
              <div className="dimension-chip">
                <strong>{map.regions.length}</strong>
                <span>Regions</span>
              </div>
              <div className="dimension-chip">
                <strong>{map.rivers.length}</strong>
                <span>Rivers</span>
              </div>
              <div className="dimension-chip">
                <strong>{map.markers.length}</strong>
                <span>Terrain</span>
              </div>
              <div className="dimension-chip">
                <strong>{map.settlements.length}</strong>
                <span>Settlements</span>
              </div>
              <div className="dimension-chip">
                <strong>{map.resources.length}</strong>
                <span>Resources</span>
              </div>
              <div className="dimension-chip">
                <strong>{map.assets.length}</strong>
                <span>Decor</span>
              </div>
              <div className="dimension-chip">
                <strong>{map.labels.length}</strong>
                <span>Labels</span>
              </div>
              <div className="dimension-chip">
                <strong>{map.seed}</strong>
                <span>Seed</span>
              </div>
            </div>
          </section>
        </div>
      </div>
    </div>
  );

  return (
    <WorkbenchShell title={world.title} worldId={worldId} section="maps" fullscreen={fullscreen}>
      {content}
    </WorkbenchShell>
  );
}
