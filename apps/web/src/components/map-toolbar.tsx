import { useEffect, useId, useMemo, useState, type ChangeEvent } from "react";
import type { WorldMapRecord } from "../lib/api-client";
import type { MapAssetPresetKind } from "../lib/map-assets";
import type { RiverBrushKind, RiverBrushMode, RiverEnabledMap } from "../lib/map-rivers";
import { type MapInteractionMode, type MapSelection } from "../lib/map-render";

type ToolbarPanel = "map" | "region" | "asset" | "ai" | "selection";

type MapToolbarProps = {
  map: RiverEnabledMap;
  interactionMode: MapInteractionMode;
  selectedElement: MapSelection;
  selectedLabel: string;
  suggestionNames: string[];
  brushRadius: number;
  riverBrushKind: RiverBrushKind;
  riverBrushMode: RiverBrushMode;
  isSaving: boolean;
  isSuggesting: boolean;
  isGeneratingFeatures: boolean;
  statusMessage: string;
  draftRiverPointCount: number;
  assetPresetKind: MapAssetPresetKind;
  assetPrompt: string;
  assetNegativePrompt: string;
  assetProvider: "comfyui" | "openai-images";
  assetScale: number;
  activeRegionId: string | null;
  isGeneratingAsset: boolean;
  isUploadingAsset: boolean;
  fullscreen?: boolean;
  onInteractionModeChange(mode: MapInteractionMode): void;
  onMapChange(nextMap: RiverEnabledMap): void;
  onBrushRadiusChange(radius: number): void;
  onRiverBrushKindChange(kind: RiverBrushKind): void;
  onRiverBrushModeChange(mode: RiverBrushMode): void;
  onShiftSelection(dx: number, dy: number): void;
  onRenameSelection(): void;
  onDeleteSelection(): void;
  onClearSelection(): void;
  onFinishRiver(): void;
  onCancelRiver(): void;
  onAddRegion(): void;
  onActiveRegionChange(regionId: string): void;
  onRegionNameChange(regionId: string, name: string): void;
  onRegionColorChange(regionId: string, color: string): void;
  onAssetPresetKindChange(kind: MapAssetPresetKind): void;
  onAssetPromptChange(value: string): void;
  onAssetNegativePromptChange(value: string): void;
  onAssetProviderChange(value: "comfyui" | "openai-images"): void;
  onAssetScaleChange(value: number): void;
  onUploadAsset(file: File): Promise<void>;
  onSuggestNames(): Promise<void>;
  onApplySuggestion(name: string): void;
  onGenerateAsset(): Promise<void>;
  onGenerateFeatures(feature: "mountains" | "cities"): Promise<void>;
  onExportPng(): Promise<void>;
  onSave(): Promise<void>;
};

type IconName =
  | "cursor"
  | "brush"
  | "erode"
  | "river"
  | "settlement"
  | "resource"
  | "label"
  | "map"
  | "regions"
  | "asset"
  | "spark"
  | "selection"
  | "export"
  | "save";

const toolButtons: Array<{
  mode: MapInteractionMode;
  icon: IconName;
  label: string;
}> = [
  { mode: "inspect", icon: "cursor", label: "选择" },
  { mode: "paint-region", icon: "brush", label: "绘制区域" },
  { mode: "erode-region", icon: "erode", label: "侵蚀边缘" },
  { mode: "draw-river", icon: "river", label: "绘制河流" },
  { mode: "add-settlement", icon: "settlement", label: "添加聚落" },
  { mode: "add-resource", icon: "resource", label: "添加资源" },
  { mode: "add-label", icon: "label", label: "添加标签" }
];

const panelButtons: Array<{
  panel: ToolbarPanel;
  icon: IconName;
  label: string;
}> = [
  { panel: "map", icon: "map", label: "地图" },
  { panel: "region", icon: "regions", label: "区域" },
  { panel: "asset", icon: "asset", label: "素材" },
  { panel: "ai", icon: "spark", label: "智能生成" },
  { panel: "selection", icon: "selection", label: "选中项" }
];

const assetPresetOptions: Array<{ value: MapAssetPresetKind; label: string }> = [
  { value: "forest", label: "森林" },
  { value: "ruins", label: "遗迹" },
  { value: "tower", label: "高塔" },
  { value: "village", label: "村镇" },
  { value: "clouds", label: "云层" },
  { value: "swamp", label: "沼泽" },
  { value: "mountains", label: "山脉" },
  { value: "custom", label: "自定义" }
];

function clampScale(value: number): number {
  return Math.min(2.5, Math.max(0.5, value));
}

const riverBrushKindOptions: Array<{ value: RiverBrushKind; label: string }> = [
  { value: "round", label: "Round" },
  { value: "flat", label: "Flat" },
  { value: "fan", label: "Fan" },
  { value: "rake", label: "Rake" },
  { value: "diamond", label: "Diamond" },
  { value: "crescent", label: "Crescent" },
  { value: "fork", label: "Fork" }
];

function getStyleLabel(style: WorldMapRecord["style"]): string {
  if (style === "ink") {
    return "墨绘";
  }

  if (style === "painted") {
    return "彩绘";
  }

  return "羊皮纸";
}

function getSelectionSummary(
  selectedElement: MapSelection,
  selectedLabel: string,
  suggestionNames: string[]
): string {
  if (!selectedElement) {
    return suggestionNames.length > 0 ? "可直接应用下方名称，或先选择地图元素。" : "未选择对象";
  }

  return selectedLabel;
}

function ToolbarIcon({ name }: { name: IconName }) {
  if (name === "cursor") {
    return (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
        <path d="M6 4.5v13l3.8-3.6 2.9 5.6 2.3-1.2-2.9-5.5 5.9-.6L6 4.5Z" />
      </svg>
    );
  }

  if (name === "brush") {
    return (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
        <path d="M14.5 5.5 18.5 9.5" />
        <path d="M6 18c0 1.7 1.3 3 3 3 2.8 0 5-2.2 5-5 0-1.1-.3-2.2-.9-3.1l6-6a1.8 1.8 0 0 0-2.6-2.5l-6.1 6A5.6 5.6 0 0 0 7 14c0 .8-.2 1.6-.6 2.3L6 17Z" />
      </svg>
    );
  }

  if (name === "erode") {
    return (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
        <path d="M6 8c0-2.2 1.8-4 4-4h4l4 4v6c0 2.2-1.8 4-4 4h-4a4 4 0 0 1-4-4V8Z" />
        <path d="m9 12 2 2 4-4" />
        <path d="M5 19h4" />
      </svg>
    );
  }

  if (name === "river") {
    return (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
        <path d="M5 6c4 0 4 4 8 4s4-4 6-4" />
        <path d="M5 12c4 0 4 4 8 4s4-4 6-4" />
        <path d="M5 18c4 0 4-4 8-4s4 4 6 4" />
      </svg>
    );
  }

  if (name === "settlement") {
    return (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
        <path d="M4 19h16" />
        <path d="M6 19v-7l4-3 4 3v7" />
        <path d="M14 19v-9l3-2 3 2v9" />
        <path d="M9 14h2" />
      </svg>
    );
  }

  if (name === "resource") {
    return (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
        <path d="M12 4 6 8v8l6 4 6-4V8l-6-4Z" />
        <path d="M12 4v16" />
        <path d="M6 8l6 4 6-4" />
      </svg>
    );
  }

  if (name === "label") {
    return (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
        <path d="M5 6h14" />
        <path d="M12 6v12" />
        <path d="M8.5 18h7" />
      </svg>
    );
  }

  if (name === "map") {
    return (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
        <path d="m4 6 5-2 6 2 5-2v14l-5 2-6-2-5 2V6Z" />
        <path d="M9 4v14" />
        <path d="M15 6v14" />
      </svg>
    );
  }

  if (name === "regions") {
    return (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
        <path d="m5 7 4-3 5 2 5 5-2 7H8l-3-5V7Z" />
        <path d="M9 4v14" />
        <path d="M14 6v12" />
      </svg>
    );
  }

  if (name === "asset") {
    return (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
        <rect x="4" y="5" width="16" height="14" rx="2" />
        <path d="m7 15 3-3 3 2 4-5" />
        <circle cx="9" cy="9" r="1.2" fill="currentColor" stroke="none" />
      </svg>
    );
  }

  if (name === "spark") {
    return (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
        <path d="m12 4 1.7 4.3L18 10l-4.3 1.7L12 16l-1.7-4.3L6 10l4.3-1.7L12 4Z" />
        <path d="m18.5 4 .7 1.8L21 6.5l-1.8.7-.7 1.8-.7-1.8L16 6.5l1.8-.7.7-1.8Z" />
      </svg>
    );
  }

  if (name === "selection") {
    return (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
        <rect x="6" y="6" width="12" height="12" rx="2" />
        <path d="M9 3v3M15 3v3M9 18v3M15 18v3M3 9h3M3 15h3M18 9h3M18 15h3" />
      </svg>
    );
  }

  if (name === "export") {
    return (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
        <path d="M12 4v10" />
        <path d="m8 10 4 4 4-4" />
        <path d="M5 19h14" />
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      <path d="M6 12.5 10 16.5 18 7.5" />
    </svg>
  );
}

export function MapToolbar({
  map,
  interactionMode,
  selectedElement,
  selectedLabel,
  suggestionNames,
  brushRadius,
  riverBrushKind,
  riverBrushMode,
  isSaving,
  isSuggesting,
  isGeneratingFeatures,
  statusMessage,
  draftRiverPointCount,
  assetPresetKind,
  assetPrompt,
  assetNegativePrompt,
  assetProvider,
  assetScale,
  activeRegionId,
  isGeneratingAsset,
  isUploadingAsset,
  fullscreen = false,
  onInteractionModeChange,
  onMapChange,
  onBrushRadiusChange,
  onRiverBrushKindChange,
  onRiverBrushModeChange,
  onShiftSelection,
  onRenameSelection,
  onDeleteSelection,
  onClearSelection,
  onFinishRiver,
  onCancelRiver,
  onAddRegion,
  onActiveRegionChange,
  onRegionNameChange,
  onRegionColorChange,
  onAssetPresetKindChange,
  onAssetPromptChange,
  onAssetNegativePromptChange,
  onAssetProviderChange,
  onAssetScaleChange,
  onUploadAsset,
  onSuggestNames,
  onApplySuggestion,
  onGenerateAsset,
  onGenerateFeatures,
  onExportPng,
  onSave
}: MapToolbarProps) {
  const [openPanel, setOpenPanel] = useState<ToolbarPanel>("region");
  const uploadInputId = useId();

  const activeRegion = useMemo(
    () => map.regions.find((region) => region.id === activeRegionId) ?? null,
    [activeRegionId, map.regions]
  );
  const riverCount = map.rivers.length;
  const showBrushRadius =
    interactionMode === "paint-region" ||
    interactionMode === "erode-region" ||
    interactionMode === "draw-river";
  const selectionSummary = getSelectionSummary(selectedElement, selectedLabel, suggestionNames);

  useEffect(() => {
    if (interactionMode === "paint-region" || interactionMode === "erode-region") {
      setOpenPanel("region");
      return;
    }

    if (interactionMode === "draw-river") {
      setOpenPanel("map");
      return;
    }

    if (selectedElement) {
      setOpenPanel("selection");
    }
  }, [interactionMode, selectedElement]);

  function patchMap(patch: Partial<WorldMapRecord>) {
    onMapChange({
      ...map,
      ...patch
    });
  }

  async function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];

    if (!file) {
      return;
    }

    await onUploadAsset(file);
    event.target.value = "";
  }

  return (
    <section className={`map-toolbar ${fullscreen ? "map-toolbar--fullscreen" : ""}`}>
      <div className="map-toolbar__dock">
        <div className="map-toolbar__dock-group">
          {toolButtons.map((tool) => (
            <button
              key={tool.mode}
              type="button"
              className={`map-toolbar__icon-button ${interactionMode === tool.mode ? "is-active" : ""}`}
              aria-label={tool.label}
              title={tool.label}
              data-label={tool.label}
              onClick={() => onInteractionModeChange(tool.mode)}
            >
              <span className="map-toolbar__icon" aria-hidden="true">
                <ToolbarIcon name={tool.icon} />
              </span>
            </button>
          ))}
        </div>

        <div className="map-toolbar__dock-group">
          {panelButtons.map((panel) => (
            <button
              key={panel.panel}
              type="button"
              className={`map-toolbar__icon-button ${openPanel === panel.panel ? "is-active" : ""}`}
              aria-label={panel.label}
              title={panel.label}
              data-label={panel.label}
              onClick={() => setOpenPanel((current) => (current === panel.panel ? "map" : panel.panel))}
            >
              <span className="map-toolbar__icon" aria-hidden="true">
                <ToolbarIcon name={panel.icon} />
              </span>
            </button>
          ))}
        </div>

        <div className="map-toolbar__dock-group">
          <button
            type="button"
            className="map-toolbar__icon-button"
            aria-label="导出 PNG"
            title="导出 PNG"
            data-label="导出 PNG"
            onClick={() => void onExportPng()}
          >
            <span className="map-toolbar__icon" aria-hidden="true">
              <ToolbarIcon name="export" />
            </span>
          </button>
          <button
            type="button"
            className="map-toolbar__icon-button map-toolbar__icon-button--accent"
            aria-label="保存地图"
            title="保存地图"
            data-label={isSaving ? "保存中" : "保存地图"}
            disabled={isSaving}
            onClick={() => void onSave()}
          >
            <span className="map-toolbar__icon" aria-hidden="true">
              <ToolbarIcon name="save" />
            </span>
          </button>
        </div>
      </div>

      <div className="map-toolbar__meta">
        <div className="map-toolbar__meta-item">
          <strong>{map.title}</strong>
          <span>{getStyleLabel(map.style)}</span>
        </div>
        <div className="map-toolbar__meta-item">
          <strong>{map.regions.length}</strong>
          <span>区域</span>
        </div>
        <div className="map-toolbar__meta-item">
          <strong>{riverCount}</strong>
          <span>河流</span>
        </div>
        <div className="map-toolbar__meta-item">
          <strong>{map.settlements.length + map.resources.length + map.assets.length}</strong>
          <span>已放置</span>
        </div>
      </div>

      <div className="map-toolbar__panel">
        {openPanel === "map" ? (
          <div className="map-toolbar__panel-grid">
            <label className="wb-field map-toolbar__field">
              <span>地图名称</span>
              <input
                value={map.title}
                onChange={(event) => patchMap({ title: event.target.value })}
                placeholder="未命名地图"
              />
            </label>

            <label className="wb-field map-toolbar__field">
              <span>风格</span>
              <select
                value={map.style}
                onChange={(event) =>
                  patchMap({ style: event.target.value as WorldMapRecord["style"] })
                }
              >
                <option value="parchment">羊皮纸</option>
                <option value="ink">墨绘</option>
                <option value="painted">彩绘</option>
              </select>
            </label>

            <label className="wb-field map-toolbar__field">
              <span>种子</span>
              <input
                type="number"
                value={map.seed}
                onChange={(event) => {
                  const seed = Number(event.target.value);
                  patchMap({ seed: Number.isFinite(seed) ? seed : map.seed });
                }}
              />
            </label>

            {showBrushRadius ? (
              <label className="wb-field map-toolbar__field">
                <span>
                  {interactionMode === "draw-river" ? "水体笔刷半径" : "笔刷半径"} {Math.round(brushRadius)}
                </span>
                <input
                  type="range"
                  min={24}
                  max={240}
                  step={4}
                  value={brushRadius}
                  onChange={(event) => onBrushRadiusChange(Number(event.target.value))}
                />
              </label>
            ) : null}

            {interactionMode === "draw-river" ? (
              <>
                <div className="map-toolbar__row">
                  <span className="map-toolbar__panel-label">River Brush</span>
                  <span className="wb-hint">
                    {draftRiverPointCount > 0 ? `${draftRiverPointCount} pts in stroke` : "Start drawing on canvas"}
                  </span>
                </div>

                <div className="map-toolbar__button-row">
                  <button
                    type="button"
                    className={`map-toolbar__mode-chip ${riverBrushMode === "paint" ? "is-active" : ""}`}
                    onClick={() => onRiverBrushModeChange("paint")}
                  >
                    Draw
                  </button>
                  <button
                    type="button"
                    className={`map-toolbar__mode-chip ${riverBrushMode === "erase" ? "is-active" : ""}`}
                    onClick={() => onRiverBrushModeChange("erase")}
                  >
                    Eraser
                  </button>
                  <button
                    type="button"
                    className="wb-button wb-button--compact wb-button--ghost"
                    onClick={onCancelRiver}
                  >
                    Clear
                  </button>
                </div>

                <label className="wb-field map-toolbar__field">
                  <span>Brush Size {Math.round(brushRadius)}</span>
                  <input
                    type="range"
                    min={12}
                    max={240}
                    step={4}
                    value={brushRadius}
                    onChange={(event) => onBrushRadiusChange(Number(event.target.value))}
                  />
                </label>

                <div className="map-toolbar__button-row">
                  {[36, 72, 120, 180].map((size) => (
                    <button
                      key={size}
                      type="button"
                      className={`map-toolbar__mode-chip ${Math.abs(brushRadius - size) < 8 ? "is-active" : ""}`}
                      onClick={() => onBrushRadiusChange(size)}
                    >
                      {size}
                    </button>
                  ))}
                </div>

                <div className="map-toolbar__button-row">
                  {riverBrushKindOptions.map((option) => (
                    <button
                      key={option.value}
                      type="button"
                      className={`map-toolbar__mode-chip ${riverBrushKind === option.value ? "is-active" : ""}`}
                      onClick={() => onRiverBrushKindChange(option.value)}
                    >
                      {option.label}
                    </button>
                  ))}
                </div>
              </>
            ) : null}

            {interactionMode === "draw-river" ? (
              <div className="map-toolbar__row">
                <span className="map-toolbar__panel-label">
                  当前笔迹 {draftRiverPointCount > 0 ? `${draftRiverPointCount} 点` : "未开始"}
                </span>
                <button
                  type="button"
                  className="wb-button wb-button--compact wb-button--ghost"
                  onClick={onCancelRiver}
                >
                  清空当前笔迹
                </button>
              </div>
            ) : null}
          </div>
        ) : null}

        {openPanel === "region" ? (
          <div className="map-toolbar__panel-grid">
            <div className="map-toolbar__row">
              <span className="map-toolbar__panel-label">区域图层</span>
              <button
                type="button"
                className="wb-button wb-button--compact"
                onClick={onAddRegion}
              >
                新建区域
              </button>
            </div>

            <label className="wb-field map-toolbar__field">
              <span>当前区域</span>
              <select
                value={activeRegionId ?? ""}
                onChange={(event) => onActiveRegionChange(event.target.value)}
                disabled={map.regions.length === 0}
              >
                {map.regions.length === 0 ? <option value="">暂无区域</option> : null}
                {map.regions.map((region, index) => (
                  <option key={region.id} value={region.id}>
                    {region.name?.trim() || `区域 ${index + 1}`}
                  </option>
                ))}
              </select>
            </label>

            {activeRegion ? (
              <>
                <label className="wb-field map-toolbar__field">
                  <span>名称</span>
                  <input
                    value={activeRegion.name ?? ""}
                    onChange={(event) => onRegionNameChange(activeRegion.id, event.target.value)}
                    placeholder="区域名称"
                  />
                </label>

                <label className="wb-field map-toolbar__field">
                  <span>颜色</span>
                  <input
                    type="color"
                    value={activeRegion.color ?? "#b48a52"}
                    onChange={(event) => onRegionColorChange(activeRegion.id, event.target.value)}
                  />
                </label>
              </>
            ) : (
              <p className="wb-hint">先创建区域，再直接在地图上绘制或侵蚀边界。</p>
            )}

            <div className="map-toolbar__button-row">
              <button
                type="button"
                className={`map-toolbar__mode-chip ${interactionMode === "paint-region" ? "is-active" : ""}`}
                onClick={() => onInteractionModeChange("paint-region")}
              >
                绘制
              </button>
              <button
                type="button"
                className={`map-toolbar__mode-chip ${interactionMode === "erode-region" ? "is-active" : ""}`}
                onClick={() => onInteractionModeChange("erode-region")}
              >
                侵蚀
              </button>
            </div>

            {showBrushRadius ? (
              <label className="wb-field map-toolbar__field">
                <span>笔刷半径 {Math.round(brushRadius)}</span>
                <input
                  type="range"
                  min={24}
                  max={240}
                  step={4}
                  value={brushRadius}
                  onChange={(event) => onBrushRadiusChange(Number(event.target.value))}
                />
              </label>
            ) : null}
          </div>
        ) : null}

        {openPanel === "asset" ? (
          <div className="map-toolbar__panel-grid">
            <label className="wb-field map-toolbar__field">
              <span>预设</span>
              <select
                value={assetPresetKind}
                onChange={(event) =>
                  onAssetPresetKindChange(event.target.value as MapAssetPresetKind)
                }
              >
                {assetPresetOptions.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </label>

            <label className="wb-field map-toolbar__field">
              <span>生成源</span>
              <select
                value={assetProvider}
                onChange={(event) =>
                  onAssetProviderChange(event.target.value as "comfyui" | "openai-images")
                }
              >
                <option value="openai-images">OpenAI 图像</option>
                <option value="comfyui">ComfyUI</option>
              </select>
            </label>

            <label className="wb-field map-toolbar__field">
              <span>缩放 {assetScale.toFixed(2)}</span>
              <input
                type="range"
                min={0.5}
                max={2.5}
                step={0.05}
                value={assetScale}
                onChange={(event) => onAssetScaleChange(clampScale(Number(event.target.value)))}
              />
            </label>

            <label className="wb-field map-toolbar__field">
              <span>提示词</span>
              <textarea
                value={assetPrompt}
                onChange={(event) => onAssetPromptChange(event.target.value)}
                placeholder="补充风格、题材或细节要求"
              />
            </label>

            <label className="wb-field map-toolbar__field">
              <span>反向提示词</span>
              <textarea
                value={assetNegativePrompt}
                onChange={(event) => onAssetNegativePromptChange(event.target.value)}
                placeholder="排除不需要的画面元素或渲染瑕疵"
              />
            </label>

            <div className="map-toolbar__button-row">
              <label
                className={`wb-button wb-button--ghost wb-button--compact ${
                  isUploadingAsset ? "is-disabled" : ""
                }`}
                htmlFor={uploadInputId}
              >
                {isUploadingAsset ? "上传中..." : "上传"}
              </label>
              <input
                id={uploadInputId}
                className="map-toolbar__file-input"
                type="file"
                accept="image/*"
                onChange={(event) => void handleFileChange(event)}
                disabled={isUploadingAsset}
              />
              <button
                type="button"
                className="wb-button wb-button--compact"
                disabled={isGeneratingAsset}
                onClick={() => void onGenerateAsset()}
              >
                {isGeneratingAsset ? "生成中..." : "生成"}
              </button>
            </div>
          </div>
        ) : null}

        {openPanel === "ai" ? (
          <div className="map-toolbar__panel-grid">
            <div className="map-toolbar__row">
              <span className="map-toolbar__panel-label">智能生成图层</span>
              <span className="wb-hint">自动放置地形和聚落。</span>
            </div>

            <div className="map-toolbar__button-row">
              <button
                type="button"
                className="wb-button wb-button--compact"
                disabled={isGeneratingFeatures}
                onClick={() => void onGenerateFeatures("mountains")}
              >
                {isGeneratingFeatures ? "生成中..." : "山脉"}
              </button>
              <button
                type="button"
                className="wb-button wb-button--compact wb-button--ghost"
                disabled={isGeneratingFeatures}
                onClick={() => void onGenerateFeatures("cities")}
              >
                {isGeneratingFeatures ? "生成中..." : "城市"}
              </button>
            </div>
          </div>
        ) : null}

        {openPanel === "selection" ? (
          <div className="map-toolbar__panel-grid">
            <div className="map-toolbar__row">
              <span className="map-toolbar__panel-label">当前选中</span>
              <strong className="map-toolbar__selection-title">{selectionSummary}</strong>
            </div>

            <div className="map-toolbar__button-row">
              <button
                type="button"
                className="wb-button wb-button--compact wb-button--ghost"
                disabled={!selectedElement}
                onClick={onRenameSelection}
              >
                重命名
              </button>
              <button
                type="button"
                className="wb-button wb-button--compact wb-button--ghost"
                disabled={isSuggesting}
                onClick={() => void onSuggestNames()}
              >
                {isSuggesting ? "生成中..." : "命名建议"}
              </button>
            </div>

            <div className="map-toolbar__nudge-grid">
              <span />
              <button
                type="button"
                className="map-toolbar__nudge"
                disabled={!selectedElement}
                onClick={() => onShiftSelection(0, -16)}
              >
                ^
              </button>
              <span />
              <button
                type="button"
                className="map-toolbar__nudge"
                disabled={!selectedElement}
                onClick={() => onShiftSelection(-16, 0)}
              >
                &lt;
              </button>
              <button
                type="button"
                className="map-toolbar__nudge"
                disabled={!selectedElement}
                onClick={() => onShiftSelection(0, 16)}
              >
                v
              </button>
              <button
                type="button"
                className="map-toolbar__nudge"
                disabled={!selectedElement}
                onClick={() => onShiftSelection(16, 0)}
              >
                &gt;
              </button>
            </div>

            {suggestionNames.length > 0 ? (
              <div className="map-toolbar__suggestions">
                {suggestionNames.map((name) => (
                  <button
                    key={name}
                    type="button"
                    className="map-toolbar__suggestion"
                    onClick={() => onApplySuggestion(name)}
                  >
                    {name}
                  </button>
                ))}
              </div>
            ) : null}

            <div className="map-toolbar__button-row">
              <button
                type="button"
                className="wb-button wb-button--compact wb-button--ghost"
                onClick={onClearSelection}
              >
                取消选择
              </button>
              <button
                type="button"
                className="wb-button wb-button--compact wb-button--danger"
                disabled={!selectedElement}
                onClick={onDeleteSelection}
              >
                删除
              </button>
            </div>
          </div>
        ) : null}
      </div>

      {statusMessage ? <p className="map-toolbar__status">{statusMessage}</p> : null}
    </section>
  );
}
