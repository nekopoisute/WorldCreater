export type MapAssetPresetKind =
  | "forest"
  | "ruins"
  | "tower"
  | "village"
  | "clouds"
  | "swamp"
  | "mountains"
  | "custom";

export const mapAssetPresetCatalog: Array<{
  kind: MapAssetPresetKind;
  label: string;
  baseSize: number;
  prompt: string;
}> = [
  {
    kind: "forest",
    label: "森林",
    baseSize: 220,
    prompt: "dense fantasy forest canopy with clustered trees"
  },
  {
    kind: "ruins",
    label: "废墟",
    baseSize: 180,
    prompt: "ancient stone ruins with broken pillars"
  },
  {
    kind: "tower",
    label: "高塔",
    baseSize: 180,
    prompt: "wizard tower or strange landmark structure"
  },
  {
    kind: "village",
    label: "村镇",
    baseSize: 200,
    prompt: "small fantasy settlement with huts and wooden walls"
  },
  {
    kind: "clouds",
    label: "云层",
    baseSize: 240,
    prompt: "billowing illustrated cloud bank"
  },
  {
    kind: "swamp",
    label: "沼泽",
    baseSize: 220,
    prompt: "murky swamp pools with reeds and wetland shapes"
  },
  {
    kind: "mountains",
    label: "山群",
    baseSize: 220,
    prompt: "cluster of hand-drawn mountains with ridgelines"
  },
  {
    kind: "custom",
    label: "自定义",
    baseSize: 200,
    prompt: "fantasy map illustration asset"
  }
];

export function getMapAssetPreset(kind: string) {
  return (
    mapAssetPresetCatalog.find((entry) => entry.kind === kind) ??
    mapAssetPresetCatalog.find((entry) => entry.kind === "custom")!
  );
}

export function getMapAssetFrame(kind: string, scale: number): { width: number; height: number } {
  const preset = getMapAssetPreset(kind);
  const size = preset.baseSize * scale;

  return {
    width: size,
    height: size
  };
}

export function getMapAssetLabel(kind: string): string {
  return getMapAssetPreset(kind).label;
}

export function buildMapAssetPrompt(kind: MapAssetPresetKind, customPrompt: string): string {
  const preset = getMapAssetPreset(kind);
  const stylePrompt =
    "whimsical illustrated fantasy map asset, hand-drawn ink linework, flat pastel colors, playful cartography style, isolated cutout, transparent background, no frame, no border, no text";
  const extraPrompt = customPrompt.trim();

  return extraPrompt.length > 0
    ? `${stylePrompt}, ${preset.prompt}, ${extraPrompt}`
    : `${stylePrompt}, ${preset.prompt}`;
}
