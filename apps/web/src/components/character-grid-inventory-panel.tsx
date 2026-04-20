import { useEffect, useMemo, useRef, useState } from "react";
import type {
  CharacterProfileRecord,
  DimensionRecordRecord,
  EntityIndexEntryRecord,
  WorldCardRecord
} from "../lib/api-client";
import { PickerPopup } from "./picker-popup";

type GridInventory = CharacterProfileRecord["grid_inventory"];
type GridContainer = GridInventory["containers"][number];
type GridEntry = GridInventory["entries"][number];
type GridEntryType = GridEntry["entry_type"];
type GridKnowledgeScope = NonNullable<GridEntry["knowledge_scope"]>;
type GridCardSource = Extract<GridEntry["source"], { kind: "card" }>;
type GridEntitySource = Extract<GridEntry["source"], { kind: "entity" }>;
type GridStructuredSource = GridCardSource | GridEntitySource;

type InventorySourceOption = {
  id: string;
  name: string;
  summary: string;
  imageUrl?: string;
  route?: string;
  icon: string;
  category: string;
  entryType: GridEntryType;
  defaultScope?: GridKnowledgeScope;
  source: GridStructuredSource;
};

type EntryVisual = {
  name: string;
  summary: string;
  imageUrl?: string;
  route?: string;
  icon: string;
  category: string;
};

const DEFAULT_GRID_CONTAINERS: GridContainer[] = [
  {
    id: "field-kit",
    title: "随身物品栏",
    kind: "items",
    columns: 6,
    rows: 4,
    note: "存放角色携带中的物品卡。"
  },
  {
    id: "knowledge-archive",
    title: "图像索引栏",
    kind: "knowledge",
    columns: 8,
    rows: 5,
    note: "索引已有卡片、维度和子版块。"
  }
];

const KNOWLEDGE_SCOPE_LABELS: Record<GridKnowledgeScope, string> = {
  identity: "身份认知",
  worldview: "世界认知",
  "common-sense": "常识",
  specialized: "专门知识"
};

const CONTAINER_KIND_LABELS: Record<GridContainer["kind"], string> = {
  items: "物品",
  knowledge: "信息",
  mixed: "混合"
};

const CONTAINER_KIND_ICONS: Record<GridContainer["kind"], string> = {
  items: "I",
  knowledge: "K",
  mixed: "M"
};

const CARD_TYPE_ICONS: Record<string, string> = {
  item: "I",
  rule: "R",
  region: "@",
  faction: "F",
  event: "E",
  flora: "N",
  custom: "C",
  character: "P"
};

const ENTITY_KIND_ICONS: Record<GridEntitySource["entity_kind"], string> = {
  character: "P",
  region: "@",
  faction: "F",
  event: "E",
  rule: "R",
  "character-skill": "S",
  "ai-skill": "AI",
  dimension: "D",
  "dimension-section": "#"
};

const ENTRY_TYPE_STYLES: Record<GridEntryType, { border: string; badge: string; label: string }> = {
  item: {
    border: "rgba(180, 130, 50, 0.45)",
    badge: "linear-gradient(135deg, #b8862a, #d4a843)",
    label: "物品"
  },
  knowledge: {
    border: "rgba(60, 120, 160, 0.45)",
    badge: "linear-gradient(135deg, #3a7ca5, #5a9ec5)",
    label: "知识"
  }
};

export function CharacterGridInventoryPanel({
  character,
  cards,
  entityOptions,
  dimensions,
  worldId,
  onChange
}: {
  character: CharacterProfileRecord;
  cards: WorldCardRecord[];
  entityOptions: EntityIndexEntryRecord[];
  dimensions: DimensionRecordRecord[];
  worldId: string;
  onChange(character: CharacterProfileRecord): void;
}) {
  const gridInventory = useMemo(
    () => ensureGridInventory(character.grid_inventory),
    [character.grid_inventory]
  );
  const gridInventoryRef = useRef(gridInventory);
  const [activeContainerId, setActiveContainerId] = useState("knowledge-archive");
  const [selectedEntryId, setSelectedEntryId] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [pickerMode, setPickerMode] = useState<GridEntryType | null>(null);

  useEffect(() => {
    gridInventoryRef.current = gridInventory;
  }, [gridInventory]);

  const sourceOptions = useMemo(
    () => buildInventorySourceOptions(cards, entityOptions, dimensions, worldId),
    [cards, entityOptions, dimensions, worldId]
  );
  const sourceMap = useMemo(
    () => new Map(sourceOptions.map((option) => [option.id, option] as const)),
    [sourceOptions]
  );

  const activeContainer =
    gridInventory.containers.find((container) => container.id === activeContainerId) ??
    gridInventory.containers[0] ??
    null;

  const filteredEntries = useMemo(() => {
    if (!activeContainer) {
      return [];
    }

    const lowered = search.trim().toLowerCase();

    return gridInventory.entries
      .filter((entry) => entry.container_id === activeContainer.id)
      .filter((entry) => {
        if (!lowered) {
          return true;
        }

        const visual = resolveEntryVisual(entry, sourceMap);
        return [visual.name, visual.summary, visual.category, ...entry.tags]
          .join(" ")
          .toLowerCase()
          .includes(lowered);
      })
      .sort((left, right) => left.y - right.y || left.x - right.x || left.id.localeCompare(right.id));
  }, [activeContainer, gridInventory.entries, search, sourceMap]);

  const selectedEntry =
    filteredEntries.find((entry) => entry.id === selectedEntryId) ??
    (selectedEntryId
      ? gridInventory.entries.find((entry) => entry.id === selectedEntryId) ?? null
      : null);
  const selectedVisual = selectedEntry ? resolveEntryVisual(selectedEntry, sourceMap) : null;

  useEffect(() => {
    if (!activeContainer && gridInventory.containers[0]) {
      setActiveContainerId(gridInventory.containers[0].id);
    }
  }, [activeContainer, gridInventory.containers]);

  useEffect(() => {
    if (selectedEntryId && gridInventory.entries.some((entry) => entry.id === selectedEntryId)) {
      return;
    }

    setSelectedEntryId(filteredEntries[0]?.id ?? null);
  }, [filteredEntries, gridInventory.entries, selectedEntryId]);

  const pickerItems = useMemo(
    () =>
      sourceOptions
        .filter((option) => option.entryType === pickerMode)
        .map((option) => ({
          id: option.id,
          label: option.name,
          icon: option.icon,
          imageUrl: option.imageUrl,
          category: option.category
        })),
    [pickerMode, sourceOptions]
  );

  const occupiedSlots = useMemo(() => {
    if (!activeContainer) {
      return new Set<string>();
    }

    const occupied = new Set<string>();

    for (const entry of gridInventory.entries) {
      if (entry.container_id !== activeContainer.id) {
        continue;
      }

      for (let dx = 0; dx < entry.width; dx += 1) {
        for (let dy = 0; dy < entry.height; dy += 1) {
          occupied.add(`${entry.x + dx},${entry.y + dy}`);
        }
      }
    }

    return occupied;
  }, [activeContainer, gridInventory.entries]);

  const emptySlots = useMemo(() => {
    if (!activeContainer) {
      return [];
    }

    const slots: Array<{ x: number; y: number }> = [];

    for (let y = 0; y < activeContainer.rows; y += 1) {
      for (let x = 0; x < activeContainer.columns; x += 1) {
        if (!occupiedSlots.has(`${x},${y}`)) {
          slots.push({ x, y });
        }
      }
    }

    return slots;
  }, [activeContainer, occupiedSlots]);

  function commitGrid(updater: (current: GridInventory) => GridInventory) {
    const normalized = ensureGridInventory(updater(gridInventoryRef.current));

    onChange({
      ...character,
      grid_inventory: normalized,
      inventory: normalized.entries
        .filter(
          (entry): entry is GridEntry & { source: GridCardSource } =>
            entry.entry_type === "item" && entry.source.kind === "card"
        )
        .map((entry) => ({
          item_id: entry.source.card_id,
          quantity: entry.quantity,
          note: entry.note
        })),
      knowledge_bindings: normalized.entries
        .filter(
          (
            entry
          ): entry is GridEntry & {
            source: GridCardSource;
            knowledge_scope: GridKnowledgeScope;
          } =>
            entry.entry_type === "knowledge" &&
            entry.source.kind === "card" &&
            typeof entry.knowledge_scope === "string"
        )
        .map((entry) => ({
          card_id: entry.source.card_id,
          scope: entry.knowledge_scope,
          label: entry.title,
          note: entry.note
        }))
    });
  }

  function updateEntry(entryId: string, updater: (entry: GridEntry) => GridEntry) {
    commitGrid((current) => ({
      ...current,
      entries: current.entries.map((entry) => {
        if (entry.id !== entryId) {
          return entry;
        }

        return normalizeEntry(updater(entry), current.containers);
      })
    }));
  }

  function removeEntry(entryId: string) {
    commitGrid((current) => ({
      ...current,
      entries: current.entries.filter((entry) => entry.id !== entryId)
    }));

    if (selectedEntryId === entryId) {
      setSelectedEntryId(null);
    }
  }

  function addContainer() {
    const result =
      typeof window === "undefined" ? "新建分栏" : window.prompt("分栏名称", "新建分栏");
    const title = (result ?? "").trim();

    if (!title) {
      return;
    }

    const containerId = `container-${Date.now()}`;

    commitGrid((current) => ({
      ...current,
      containers: [
        ...current.containers,
        {
          id: containerId,
          title,
          kind: "mixed",
          columns: 8,
          rows: 5,
          note: ""
        }
      ]
    }));

    setActiveContainerId(containerId);
  }

  function addSourceEntry(sourceId: string) {
    const option = sourceMap.get(sourceId);

    if (!option) {
      return;
    }

    const entryId = `grid-entry-${Date.now()}`;
    let nextContainerId = activeContainer?.id ?? "";

    commitGrid((current) => {
      const preferred = resolvePreferredContainer(
        current.containers,
        current.containers.find((container) => container.id === nextContainerId),
        option.entryType
      );
      const position = findNextGridPosition(preferred, current.entries);
      nextContainerId = preferred.id;

      const nextEntry: GridEntry = {
        id: entryId,
        entry_type: option.entryType,
        container_id: preferred.id,
        x: position.x,
        y: position.y,
        width: 1,
        height: 1,
        title: option.name,
        summary: option.summary,
        note: "",
        tags: [option.category],
        quantity: 1,
        knowledge_scope:
          option.entryType === "knowledge" ? option.defaultScope ?? "worldview" : undefined,
        source: option.source
      };

      return {
        ...current,
        entries: [...current.entries, nextEntry]
      };
    });

    setSelectedEntryId(entryId);
    setActiveContainerId(nextContainerId);
    setPickerMode(null);
  }

  return (
    <section className="wb-card character-grid-panel">
      <div className="wb-section-heading">
        <div>
          <p className="wb-kicker">角色背包</p>
          <h2>图像索引栏</h2>
          <p className="wb-lead">这里只保存对已有词条的索引，格子展示图片，详情里可跳转回原词条。</p>
        </div>
        <button type="button" className="wb-button wb-button--ghost" onClick={addContainer}>
          新建分栏
        </button>
      </div>

      <div className="character-grid-panel__layout">
        <aside className="character-grid-panel__sidebar">
          <div className="character-grid-panel__container-list">
            {gridInventory.containers.map((container) => {
              const count = gridInventory.entries.filter(
                (entry) => entry.container_id === container.id
              ).length;
              const capacity = Math.max(1, container.columns * container.rows);
              const isActive = container.id === activeContainer?.id;
              const percent = Math.min(100, Math.round((count / capacity) * 100));

              return (
                <button
                  key={container.id}
                  type="button"
                  className={`character-grid-panel__container-button${isActive ? " is-active" : ""}`}
                  onClick={() => setActiveContainerId(container.id)}
                >
                  <div className="character-grid-panel__container-header">
                    <span className="character-grid-panel__container-icon">
                      {CONTAINER_KIND_ICONS[container.kind]}
                    </span>
                    <strong>{container.title}</strong>
                  </div>
                  <span className="character-grid-panel__container-meta">
                    {CONTAINER_KIND_LABELS[container.kind]} · {count} / {capacity} 格
                  </span>
                  <div className="character-grid-panel__container-bar">
                    <div
                      className="character-grid-panel__container-bar-fill"
                      style={{ width: `${percent}%` }}
                    />
                  </div>
                </button>
              );
            })}
          </div>
        </aside>

        <div className="character-grid-panel__main">
          <div className="character-grid-panel__toolbar">
            <input
              aria-label="搜索背包词条"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="搜索已索引的词条"
            />
            <div className="character-grid-panel__actions">
              <button
                type="button"
                className="wb-button wb-button--compact"
                onClick={() => setPickerMode("item")}
              >
                加入物品
              </button>
              <button
                type="button"
                className="wb-button wb-button--compact"
                onClick={() => setPickerMode("knowledge")}
              >
                加入信息
              </button>
            </div>
          </div>

          {activeContainer ? (
            <div
              className="character-grid-panel__board"
              style={{
                gridTemplateColumns: `repeat(${activeContainer.columns}, minmax(0, 1fr))`
              }}
            >
              {filteredEntries.map((entry) => {
                const visual = resolveEntryVisual(entry, sourceMap);
                const style = ENTRY_TYPE_STYLES[entry.entry_type];

                return (
                  <button
                    key={entry.id}
                    type="button"
                    aria-label={visual.name}
                    title={visual.name}
                    className={`character-grid-panel__slot${selectedEntry?.id === entry.id ? " is-selected" : ""}`}
                    style={{
                      gridColumn: `${entry.x + 1} / span ${entry.width}`,
                      gridRow: `${entry.y + 1} / span ${entry.height}`,
                      borderColor: style.border
                    }}
                    onClick={() => setSelectedEntryId(entry.id)}
                  >
                    <div className="character-grid-panel__slot-art">
                      {visual.imageUrl ? (
                        <img
                          className="character-grid-panel__slot-image"
                          src={visual.imageUrl}
                          alt={visual.name}
                        />
                      ) : (
                        <span className="character-grid-panel__slot-placeholder">{visual.icon}</span>
                      )}
                    </div>
                    <span
                      className="character-grid-panel__slot-type-badge"
                      style={{ background: style.badge }}
                    >
                      {style.label}
                    </span>
                    {entry.entry_type === "item" && entry.quantity > 1 ? (
                      <span className="character-grid-panel__slot-count">x{entry.quantity}</span>
                    ) : null}
                  </button>
                );
              })}

              {emptySlots.map((slot) => (
                <div
                  key={`empty-${slot.x}-${slot.y}`}
                  className="character-grid-panel__slot character-grid-panel__slot--empty"
                  style={{
                    gridColumn: `${slot.x + 1}`,
                    gridRow: `${slot.y + 1}`
                  }}
                  aria-hidden="true"
                />
              ))}

              {filteredEntries.length === 0 ? (
                <p className="wb-empty character-grid-panel__empty">这个分栏里还没有索引词条。</p>
              ) : null}
            </div>
          ) : null}

          {selectedEntry && selectedVisual ? (
            <div className="character-grid-panel__details">
              <div className="character-grid-panel__details-header">
                <div className="character-grid-panel__source-preview">
                  <div className="character-grid-panel__source-art">
                    {selectedVisual.imageUrl ? (
                      <img
                        className="character-grid-panel__source-image"
                        src={selectedVisual.imageUrl}
                        alt={selectedVisual.name}
                      />
                    ) : (
                      <span className="character-grid-panel__source-placeholder">
                        {selectedVisual.icon}
                      </span>
                    )}
                  </div>
                  <div>
                    <h3>{selectedVisual.name}</h3>
                    <p className="wb-hint">{selectedVisual.category}</p>
                    {selectedVisual.summary ? <p className="wb-hint">{selectedVisual.summary}</p> : null}
                  </div>
                </div>
                <div className="character-grid-panel__detail-actions">
                  {selectedVisual.route ? (
                    <a className="wb-link-button wb-button--ghost" href={selectedVisual.route}>
                      打开词条
                    </a>
                  ) : null}
                  <button
                    type="button"
                    className="wb-button wb-button--ghost"
                    onClick={() => removeEntry(selectedEntry.id)}
                  >
                    删除条目
                  </button>
                </div>
              </div>

              <div className="character-grid-panel__details-grid">
                <label className="wb-field">
                  <span>所在分栏</span>
                  <select
                    aria-label="所在分栏"
                    value={selectedEntry.container_id}
                    onChange={(event) =>
                      updateEntry(selectedEntry.id, (entry) => ({
                        ...entry,
                        container_id: event.target.value
                      }))
                    }
                  >
                    {gridInventory.containers.map((container) => (
                      <option key={container.id} value={container.id}>
                        {container.title}
                      </option>
                    ))}
                  </select>
                </label>

                {selectedEntry.entry_type === "knowledge" ? (
                  <label className="wb-field">
                    <span>知识分类</span>
                    <select
                      aria-label="知识分类"
                      value={selectedEntry.knowledge_scope ?? "worldview"}
                      onChange={(event) =>
                        updateEntry(selectedEntry.id, (entry) => ({
                          ...entry,
                          knowledge_scope: event.target.value as GridKnowledgeScope
                        }))
                      }
                    >
                      {Object.entries(KNOWLEDGE_SCOPE_LABELS).map(([scope, label]) => (
                        <option key={scope} value={scope}>
                          {label}
                        </option>
                      ))}
                    </select>
                  </label>
                ) : (
                  <label className="wb-field">
                    <span>数量</span>
                    <input
                      aria-label="物品数量"
                      type="number"
                      min={1}
                      value={selectedEntry.quantity}
                      onChange={(event) =>
                        updateEntry(selectedEntry.id, (entry) => ({
                          ...entry,
                          quantity: Math.max(1, Math.floor(Number(event.target.value) || 1))
                        }))
                      }
                    />
                  </label>
                )}

                <label className="wb-field">
                  <span>X</span>
                  <input
                    aria-label="格子 X"
                    type="number"
                    min={0}
                    value={selectedEntry.x}
                    onChange={(event) =>
                      updateEntry(selectedEntry.id, (entry) => ({
                        ...entry,
                        x: Math.max(0, Math.floor(Number(event.target.value) || 0))
                      }))
                    }
                  />
                </label>

                <label className="wb-field">
                  <span>Y</span>
                  <input
                    aria-label="格子 Y"
                    type="number"
                    min={0}
                    value={selectedEntry.y}
                    onChange={(event) =>
                      updateEntry(selectedEntry.id, (entry) => ({
                        ...entry,
                        y: Math.max(0, Math.floor(Number(event.target.value) || 0))
                      }))
                    }
                  />
                </label>
              </div>
            </div>
          ) : null}
        </div>
      </div>

      {pickerMode ? (
        <PickerPopup
          items={pickerItems}
          placeholder={pickerMode === "item" ? "搜索可加入的物品..." : "搜索可加入的信息..."}
          onSelect={addSourceEntry}
          onClose={() => setPickerMode(null)}
        />
      ) : null}
    </section>
  );
}

function ensureGridInventory(gridInventory: GridInventory | undefined): GridInventory {
  const source = gridInventory ?? {
    version: 1,
    containers: [],
    entries: []
  };
  const containers = source.containers.map((container) => normalizeContainerCopy(container));

  for (const defaultContainer of DEFAULT_GRID_CONTAINERS) {
    if (!containers.some((container) => container.id === defaultContainer.id)) {
      containers.push({ ...defaultContainer });
    }
  }

  return {
    version: 1,
    containers,
    entries: source.entries.map((entry) => normalizeEntry(entry, containers))
  };
}

function normalizeContainerCopy(container: GridContainer): GridContainer {
  const defaultContainer = DEFAULT_GRID_CONTAINERS.find((entry) => entry.id === container.id);

  if (!defaultContainer) {
    return {
      ...container,
      columns: Math.max(1, Math.floor(container.columns || 1)),
      rows: Math.max(1, Math.floor(container.rows || 1))
    };
  }

  return {
    ...container,
    title: shouldUseDefaultContainerText(container.id, container.title, "title")
      ? defaultContainer.title
      : container.title,
    note: shouldUseDefaultContainerText(container.id, container.note, "note")
      ? defaultContainer.note
      : container.note,
    columns: Math.max(1, Math.floor(container.columns || defaultContainer.columns)),
    rows: Math.max(1, Math.floor(container.rows || defaultContainer.rows))
  };
}

function normalizeEntry(entry: GridEntry, containers: GridContainer[]): GridEntry {
  const fallbackContainer = containers[0] ?? DEFAULT_GRID_CONTAINERS[0];
  const container =
    containers.find((candidate) => candidate.id === entry.container_id) ?? fallbackContainer;
  const maxX = Math.max(0, container.columns - Math.max(1, entry.width));
  const maxY = Math.max(0, container.rows - Math.max(1, entry.height));

  return {
    ...entry,
    container_id: container.id,
    x: clampInteger(entry.x, 0, maxX),
    y: clampInteger(entry.y, 0, maxY),
    width: Math.max(1, Math.floor(entry.width || 1)),
    height: Math.max(1, Math.floor(entry.height || 1)),
    quantity: Math.max(1, Math.floor(entry.quantity || 1)),
    tags: Array.isArray(entry.tags) ? entry.tags.filter(Boolean) : []
  };
}

function shouldUseDefaultContainerText(
  containerId: GridContainer["id"],
  value: string,
  field: "title" | "note"
): boolean {
  const trimmed = value.trim();

  if (trimmed.length === 0) {
    return true;
  }

  return getLegacyDefaultContainerText(containerId, field) === trimmed;
}

function getLegacyDefaultContainerText(
  containerId: GridContainer["id"],
  field: "title" | "note"
): string | null {
  if (containerId === "field-kit") {
    return field === "title" ? "Field Kit" : "Physical items, tools, and carried equipment.";
  }

  if (containerId === "knowledge-archive") {
    return field === "title" ? "Knowledge Archive" : "Cards, profile fragments, and freeform knowledge.";
  }

  return null;
}

function buildInventorySourceOptions(
  cards: WorldCardRecord[],
  entityOptions: EntityIndexEntryRecord[],
  dimensions: DimensionRecordRecord[],
  worldId: string
): InventorySourceOption[] {
  const options = new Map<string, InventorySourceOption>();

  for (const card of cards) {
    if (card.type === "character") {
      continue;
    }

    const entryType: GridEntryType = card.type === "item" ? "item" : "knowledge";
    const id = `card:${card.id}`;

    options.set(id, {
      id,
      name: card.title,
      summary: card.summary,
      imageUrl: card.image_url,
      route: `/worlds/${worldId}/cards/${card.id}`,
      icon: CARD_TYPE_ICONS[card.type] ?? "C",
      category: getCardCategory(card.type),
      entryType,
      defaultScope: inferKnowledgeScopeFromCard(card),
      source: {
        kind: "card",
        card_id: card.id
      }
    });
  }

  for (const entity of entityOptions) {
    if (["region", "faction", "event", "rule"].includes(entity.kind)) {
      continue;
    }

    const id = `entity:${entity.kind}:${entity.id}`;

    options.set(id, {
      id,
      name: entity.name,
      summary: entity.summary,
      imageUrl: entity.image_url,
      route: buildEntityRoute(worldId, entity.kind, entity.id),
      icon: ENTITY_KIND_ICONS[entity.kind],
      category: getEntityCategory(entity.kind),
      entryType: "knowledge",
      defaultScope: inferKnowledgeScopeFromEntityKind(entity.kind),
      source: {
        kind: "entity",
        entity_id: entity.id,
        entity_kind: entity.kind
      }
    });
  }

  for (const dimension of dimensions) {
    const rootId = `entity:dimension:${dimension.dimension_id}`;

    options.set(rootId, {
      id: rootId,
      name: dimension.title,
      summary: dimension.summary,
      route: `/worlds/${worldId}/dimensions/${dimension.dimension_id}`,
      icon: ENTITY_KIND_ICONS.dimension,
      category: "维度",
      entryType: "knowledge",
      defaultScope: "worldview",
      source: {
        kind: "entity",
        entity_id: dimension.dimension_id,
        entity_kind: "dimension"
      }
    });

    for (const section of dimension.sections) {
      const sectionId = `${dimension.dimension_id}:${section.id}`;
      const optionId = `entity:dimension-section:${sectionId}`;

      options.set(optionId, {
        id: optionId,
        name: `${dimension.title} / ${section.title}`,
        summary: section.body || dimension.summary,
        route: `/worlds/${worldId}/dimensions/${dimension.dimension_id}`,
        icon: ENTITY_KIND_ICONS["dimension-section"],
        category: "维度子版块",
        entryType: "knowledge",
        defaultScope: "worldview",
        source: {
          kind: "entity",
          entity_id: sectionId,
          entity_kind: "dimension-section"
        }
      });
    }
  }

  return [...options.values()].sort((left, right) => left.name.localeCompare(right.name, "zh-CN"));
}

function resolvePreferredContainer(
  containers: GridContainer[],
  activeContainer: GridContainer | undefined,
  entryType: GridEntryType
): GridContainer {
  if (activeContainer) {
    if (entryType === "item" && activeContainer.kind !== "knowledge") {
      return activeContainer;
    }

    if (entryType === "knowledge" && activeContainer.kind !== "items") {
      return activeContainer;
    }
  }

  if (entryType === "item") {
    return containers.find((container) => container.kind !== "knowledge") ?? containers[0];
  }

  return containers.find((container) => container.kind !== "items") ?? containers[0];
}

function findNextGridPosition(
  container: GridContainer,
  entries: GridEntry[]
): { x: number; y: number } {
  for (let y = 0; y < container.rows; y += 1) {
    for (let x = 0; x < container.columns; x += 1) {
      const occupied = entries.some(
        (entry) =>
          entry.container_id === container.id &&
          x >= entry.x &&
          x < entry.x + entry.width &&
          y >= entry.y &&
          y < entry.y + entry.height
      );

      if (!occupied) {
        return { x, y };
      }
    }
  }

  const count = entries.filter((entry) => entry.container_id === container.id).length;
  return {
    x: count % Math.max(1, container.columns),
    y: Math.floor(count / Math.max(1, container.columns))
  };
}

function resolveEntryVisual(
  entry: GridEntry,
  sourceMap: Map<string, InventorySourceOption>
): EntryVisual {
  if (entry.source.kind === "card" || entry.source.kind === "entity") {
    const option = sourceMap.get(buildSourceKey(entry.source));

    if (option) {
      return {
        name: option.name,
        summary: option.summary,
        imageUrl: option.imageUrl,
        route: option.route,
        icon: option.icon,
        category: option.category
      };
    }
  }

  if (entry.source.kind === "profile") {
    return {
      name: entry.title || "人物面板知识",
      summary: entry.summary || entry.note,
      icon: "P",
      category: "人物面板"
    };
  }

  return {
    name: entry.title || "自由文本知识",
    summary: entry.summary || entry.note,
    icon: "T",
    category: "文本"
  };
}

function buildSourceKey(source: GridStructuredSource): string {
  if (source.kind === "card") {
    return `card:${source.card_id}`;
  }

  return `entity:${source.entity_kind}:${source.entity_id}`;
}

function getCardCategory(cardType: WorldCardRecord["type"]): string {
  switch (cardType) {
    case "item":
      return "物品卡";
    case "rule":
      return "规则卡";
    case "region":
      return "地区卡";
    case "faction":
      return "势力卡";
    case "event":
      return "事件卡";
    case "flora":
      return "生态卡";
    default:
      return "词条卡";
  }
}

function getEntityCategory(entityKind: EntityIndexEntryRecord["kind"]): string {
  switch (entityKind) {
    case "character":
      return "角色";
    case "character-skill":
      return "角色技能";
    case "ai-skill":
      return "AI 技能";
    default:
      return entityKind;
  }
}

function buildEntityRoute(
  worldId: string,
  kind: EntityIndexEntryRecord["kind"],
  entityId: string
): string | undefined {
  switch (kind) {
    case "character":
      return `/worlds/${worldId}/characters/${entityId}`;
    case "character-skill":
      return `/worlds/${worldId}/character-skills`;
    case "ai-skill":
      return `/worlds/${worldId}/ai-skills`;
    default:
      return undefined;
  }
}

function inferKnowledgeScopeFromCard(card: WorldCardRecord): GridKnowledgeScope | undefined {
  switch (card.type) {
    case "rule":
      return "common-sense";
    case "event":
    case "region":
    case "faction":
    case "flora":
    case "custom":
      return "worldview";
    default:
      return undefined;
  }
}

function inferKnowledgeScopeFromEntityKind(
  entityKind: GridEntitySource["entity_kind"]
): GridKnowledgeScope {
  switch (entityKind) {
    case "character":
      return "identity";
    case "rule":
      return "common-sense";
    case "character-skill":
    case "ai-skill":
      return "specialized";
    default:
      return "worldview";
  }
}

function clampInteger(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) {
    return min;
  }

  return Math.min(max, Math.max(min, Math.floor(value)));
}
