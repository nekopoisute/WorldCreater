import { Link } from "react-router-dom";
import type { WorldCardRecord } from "../lib/api-client";

export function CardLibraryPanel({
  worldId,
  cards
}: {
  worldId: string;
  cards: WorldCardRecord[];
}) {
  return (
    <section className="wb-card">
      <p className="wb-kicker">卡片索引</p>
      <h2>世界内的唯一档案</h2>
      <ul className="wb-list">
        {cards.length === 0 ? (
          <li>还没有其他设定卡。</li>
        ) : (
          cards.map((card) => (
            <li key={card.id}>
              <Link to={`/worlds/${worldId}/cards/${card.id}`}>{card.title}</Link>
              <span>{card.type}</span>
            </li>
          ))
        )}
      </ul>
    </section>
  );
}
