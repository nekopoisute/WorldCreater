import type { WorldMapRecord } from "./api-client";

export type MapInteractionMode =
  | "inspect"
  | "paint-region"
  | "erode-region"
  | "draw-river"
  | "add-settlement"
  | "add-resource"
  | "add-label";

export type MapSelection =
  | {
      kind:
        | "region"
        | "marker"
        | "settlement"
        | "resource"
        | "label"
        | "river"
        | "asset";
      id: string;
    }
  | null;

type MapPalette = {
  background: string;
  landFill: string;
  landStroke: string;
  coastAccent: string;
  coastShadow: string;
  riverStroke: string;
  riverGlow: string;
  markerFill: string;
  textFill: string;
  selectionStroke: string;
};

export function getMapPalette(style: WorldMapRecord["style"]): MapPalette {
  if (style === "ink") {
    return {
      background: "#f6f3ea",
      landFill: "#ddd6c7",
      landStroke: "#1d1d1d",
      coastAccent: "#6c5845",
      coastShadow: "#171717",
      riverStroke: "#2c5f8f",
      riverGlow: "#dfe8f0",
      markerFill: "#202020",
      textFill: "#1d1d1d",
      selectionStroke: "#b6541a"
    };
  }

  if (style === "painted") {
    return {
      background: "#d9e7ef",
      landFill: "#8ead78",
      landStroke: "#496046",
      coastAccent: "#d4c69a",
      coastShadow: "#2d4330",
      riverStroke: "#2f6ea5",
      riverGlow: "#dcecf5",
      markerFill: "#7b4131",
      textFill: "#203040",
      selectionStroke: "#f2d16b"
    };
  }

  return {
    background: "#efe4c8",
    landFill: "#d8c39a",
    landStroke: "#5f4a2c",
    coastAccent: "#f3e8c9",
    coastShadow: "#8c734a",
    riverStroke: "#4c85c5",
    riverGlow: "#dde8f4",
    markerFill: "#8f3f2e",
    textFill: "#2e2318",
    selectionStroke: "#c46c2c"
  };
}

export function isMapSelection(
  selection: MapSelection,
  kind: NonNullable<MapSelection>["kind"],
  id: string
): boolean {
  return selection?.kind === kind && selection.id === id;
}

export function getSmoothPathData(points: Array<[number, number]>): string {
  if (points.length === 0) {
    return "";
  }

  if (points.length === 1) {
    const [x, y] = points[0];
    return `M ${x} ${y}`;
  }

  if (points.length === 2) {
    const [startX, startY] = points[0];
    const [endX, endY] = points[1];
    return `M ${startX} ${startY} L ${endX} ${endY}`;
  }

  const [startX, startY] = points[0];
  let path = `M ${startX} ${startY}`;

  for (let index = 1; index < points.length - 1; index += 1) {
    const [controlX, controlY] = points[index];
    const [nextX, nextY] = points[index + 1];
    const midX = (controlX + nextX) / 2;
    const midY = (controlY + nextY) / 2;
    path += ` Q ${controlX} ${controlY} ${midX} ${midY}`;
  }

  const [lastControlX, lastControlY] = points[points.length - 2];
  const [endX, endY] = points[points.length - 1];
  path += ` Q ${lastControlX} ${lastControlY} ${endX} ${endY}`;

  return path;
}

export function drawSmoothCanvasPath(
  context: CanvasRenderingContext2D,
  points: Array<[number, number]>
): void {
  if (points.length === 0) {
    return;
  }

  context.beginPath();
  context.moveTo(points[0][0], points[0][1]);

  if (points.length === 1) {
    return;
  }

  if (points.length === 2) {
    context.lineTo(points[1][0], points[1][1]);
    return;
  }

  for (let index = 1; index < points.length - 1; index += 1) {
    const [controlX, controlY] = points[index];
    const [nextX, nextY] = points[index + 1];
    const midX = (controlX + nextX) / 2;
    const midY = (controlY + nextY) / 2;
    context.quadraticCurveTo(controlX, controlY, midX, midY);
  }

  const [lastControlX, lastControlY] = points[points.length - 2];
  const [endX, endY] = points[points.length - 1];
  context.quadraticCurveTo(lastControlX, lastControlY, endX, endY);
}
