import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { MapToolbar } from "../components/map-toolbar";
import type { RiverEnabledMap } from "../lib/map-rivers";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

function createMap(): RiverEnabledMap {
  return {
    id: "glass-harbor",
    world_id: "glass-harbor",
    title: "Glass Harbor",
    seed: 42,
    style: "ink",
    viewport: {
      width: 1200,
      height: 800
    },
    landmasses: [],
    river_layer: {
      stamps: []
    },
    rivers: [],
    regions: [],
    markers: [],
    settlements: [],
    resources: [],
    labels: [],
    assets: []
  };
}

describe("MapToolbar", () => {
  it("keeps the river drawing panel visible while a selection exists", () => {
    render(
      <MapToolbar
        map={createMap()}
        interactionMode="draw-river"
        selectedElement={{ kind: "river", id: "river-1" }}
        selectedLabel="River"
        suggestionNames={[]}
        brushRadius={72}
        riverBrushKind="round"
        riverBrushMode="paint"
        isSaving={false}
        isSuggesting={false}
        isGeneratingFeatures={false}
        statusMessage=""
        draftRiverPointCount={2}
        assetPresetKind="forest"
        assetPrompt=""
        assetNegativePrompt=""
        assetProvider="openai-images"
        assetScale={1}
        activeRegionId={null}
        isGeneratingAsset={false}
        isUploadingAsset={false}
        onInteractionModeChange={() => {}}
        onMapChange={() => {}}
        onBrushRadiusChange={() => {}}
        onRiverBrushKindChange={() => {}}
        onRiverBrushModeChange={() => {}}
        onShiftSelection={() => {}}
        onRenameSelection={() => {}}
        onDeleteSelection={() => {}}
        onClearSelection={() => {}}
        onFinishRiver={() => {}}
        onCancelRiver={() => {}}
        onAddRegion={() => {}}
        onActiveRegionChange={() => {}}
        onRegionNameChange={() => {}}
        onRegionColorChange={() => {}}
        onAssetPresetKindChange={() => {}}
        onAssetPromptChange={() => {}}
        onAssetNegativePromptChange={() => {}}
        onAssetProviderChange={() => {}}
        onAssetScaleChange={() => {}}
        onUploadAsset={async () => {}}
        onSuggestNames={async () => {}}
        onApplySuggestion={() => {}}
        onGenerateAsset={async () => {}}
        onGenerateFeatures={async () => {}}
        onExportPng={async () => {}}
        onSave={async () => {}}
      />
    );

    expect(screen.getByText("River Brush")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Draw" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Eraser" })).toBeTruthy();
  });
});
