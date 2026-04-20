import { useState } from "react";
import type { CardPackRecord, WorldCardRecord } from "../lib/api-client";

export function PackBuilder({
  cards,
  onSave
}: {
  cards: WorldCardRecord[];
  onSave(
    pack: Omit<CardPackRecord, "updated_at">
  ): Promise<CardPackRecord>;
}) {
  const [selectedCardIds, setSelectedCardIds] = useState<string[]>([]);

  return (
    <section className="wb-card">
      <div className="wb-section-heading">
        <div>
          <p className="wb-kicker">卡包工坊</p>
          <h2>把唯一档案组装成一次生成上下文</h2>
        </div>
        <button
          className="wb-button"
          onClick={() =>
            void onSave({
              id: "harbor-pack",
              title: "Harbor Pack",
              template_id: "story-starter",
              card_ids: selectedCardIds,
              note: "",
              status: "ready"
            })
          }
          type="button"
        >
          Save Pack
        </button>
      </div>
      <ul className="wb-list">
        {cards.map((card) => (
          <li key={card.id}>
            <strong>{card.title}</strong>
            <span>{card.type}</span>
            <button
              className="wb-button"
              onClick={() =>
                setSelectedCardIds((current) =>
                  current.includes(card.id) ? current : [...current, card.id]
                )
              }
              type="button"
            >
              Add {card.title}
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
