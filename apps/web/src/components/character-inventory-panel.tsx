import { useState } from "react";
import { Link } from "react-router-dom";
import type { CharacterProfileRecord, WorldCardRecord } from "../lib/api-client";
import { PickerPopup } from "./picker-popup";

function readField(fields: Record<string, unknown>, key: string): string {
  const v = fields[key];
  return typeof v === "string" ? v : "";
}

function ItemTooltip({ card }: { card: WorldCardRecord }) {
  const f = card.fields as Record<string, unknown>;

  return (
    <div className="inventory-tooltip">
      <strong className="inventory-tooltip__name">{card.title}</strong>
      {readField(f, "category") ? (
        <span className="wb-tag">{readField(f, "category")}</span>
      ) : null}
      {readField(f, "rarity") ? (
        <span className="inventory-tooltip__rarity">{readField(f, "rarity")}</span>
      ) : null}
      {card.summary ? (
        <p className="inventory-tooltip__desc">{card.summary}</p>
      ) : null}
      {readField(f, "function_desc") ? (
        <p className="inventory-tooltip__desc">{readField(f, "function_desc")}</p>
      ) : null}
      {readField(f, "material") ? (
        <p className="inventory-tooltip__meta">{"材质：" + readField(f, "material")}</p>
      ) : null}
      {readField(f, "origin") ? (
        <p className="inventory-tooltip__meta">{"来源：" + readField(f, "origin")}</p>
      ) : null}
      <p className="inventory-tooltip__hint">{"点击查看详情"}</p>
    </div>
  );
}

function InventorySlot({
  entry,
  card,
  worldId,
  onRemove,
  onChangeNote
}: {
  entry: CharacterProfileRecord["inventory"][number];
  card: WorldCardRecord | undefined;
  worldId: string;
  onRemove(): void;
  onChangeNote(note: string): void;
}) {
  const [hovered, setHovered] = useState(false);

  const categoryIcon: Record<string, string> = {
    装备: "⚔",
    武器: "🗡",
    场景设施: "🏛",
    生活用品: "🧴",
    食物: "🍞",
    货币: "🪙",
    其他: "📦"
  };

  const f = card ? (card.fields as Record<string, unknown>) : {};
  const category = readField(f, "category");
  const fallbackIcon = categoryIcon[category] ?? "📦";

  return (
    <div
      className={`inventory-slot${hovered ? " inventory-slot--hovered" : ""}`}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
    >
      {hovered && card ? <ItemTooltip card={card} /> : null}

      <Link
        to={`/worlds/${worldId}/cards/${entry.item_id}`}
        className="inventory-slot__icon"
        title={card?.title ?? entry.item_id}
      >
        {card?.image_url ? (
          <img
            className="inventory-slot__img"
            src={card.image_url}
            alt={card.title}
          />
        ) : (
          <span className="inventory-slot__emoji">{fallbackIcon}</span>
        )}
        {entry.quantity > 1 ? (
          <span className="inventory-slot__qty">{entry.quantity}</span>
        ) : null}
      </Link>

      <span className="inventory-slot__name">
        {card?.title ?? entry.item_id}
      </span>

      <button
        className="inventory-slot__remove"
        type="button"
        title="移除"
        onClick={onRemove}
      >
        ×
      </button>

      {entry.note ? (
        <input
          className="inventory-slot__note"
          value={entry.note}
          onChange={(event) => onChangeNote(event.target.value)}
          placeholder="备注"
          title="备注"
        />
      ) : null}
    </div>
  );
}

export function CharacterInventoryPanel({
  character,
  itemCards,
  worldId,
  onChange
}: {
  character: CharacterProfileRecord;
  itemCards: WorldCardRecord[];
  worldId: string;
  onChange(character: CharacterProfileRecord): void;
}) {
  const [pickerOpen, setPickerOpen] = useState(false);

  const inventoryItemIds = new Set(character.inventory.map((e) => e.item_id));
  const availableItems = itemCards.filter((card) => !inventoryItemIds.has(card.id));
  const itemMap = new Map(itemCards.map((card) => [card.id, card]));

  const pickerItems = availableItems.map((card) => {
    const f = card.fields as Record<string, unknown>;
    const category = typeof f["category"] === "string" ? f["category"] : "";
    const categoryIcon: Record<string, string> = {
      装备: "⚔",
      武器: "🗡",
      场景设施: "🏛",
      生活用品: "🧴",
      食物: "🍞",
      货币: "🪙",
      其他: "📦"
    };
    return {
      id: card.id,
      label: card.title,
      icon: categoryIcon[category] ?? "📦",
      imageUrl: card.image_url ?? undefined,
      category
    };
  });

  function handleAdd(itemId: string) {
    if (inventoryItemIds.has(itemId)) return;
    onChange({
      ...character,
      inventory: [
        ...character.inventory,
        { item_id: itemId, quantity: 1, note: "" }
      ]
    });
  }

  function handleRemove(itemId: string) {
    onChange({
      ...character,
      inventory: character.inventory.filter((e) => e.item_id !== itemId)
    });
  }

  function handleChangeNote(itemId: string, note: string) {
    onChange({
      ...character,
      inventory: character.inventory.map((e) =>
        e.item_id === itemId ? { ...e, note } : e
      )
    });
  }

  return (
    <section className="wb-card">
      <div className="wb-section-heading">
        <div>
          <p className="wb-kicker">{"物品栏"}</p>
          <h2>{"背包道具"}</h2>
        </div>
        <div className="picker-anchor">
          {pickerOpen ? (
            <div className="picker-backdrop" onClick={() => setPickerOpen(false)} />
          ) : null}
          <button
            className="wb-button wb-button--compact"
            type="button"
            disabled={pickerItems.length === 0}
            onClick={() => setPickerOpen((o) => !o)}
          >
            {"+ 添加道具"}
          </button>
          {pickerOpen ? (
            <PickerPopup
              items={pickerItems}
              placeholder={"搜索道具..."}
              onSelect={(id) => {
                handleAdd(id);
                setPickerOpen(false);
              }}
              onClose={() => setPickerOpen(false)}
            />
          ) : null}
        </div>
      </div>

      {character.inventory.length === 0 ? (
        <p className="wb-lead">{"背包为空。从道具库中添加物品。"}</p>
      ) : (
        <div className="inventory-grid">
          {character.inventory.map((entry) => (
            <InventorySlot
              key={entry.item_id}
              entry={entry}
              card={itemMap.get(entry.item_id)}
              worldId={worldId}
              onRemove={() => handleRemove(entry.item_id)}
              onChangeNote={(note) => handleChangeNote(entry.item_id, note)}
            />
          ))}
        </div>
      )}
    </section>
  );
}
