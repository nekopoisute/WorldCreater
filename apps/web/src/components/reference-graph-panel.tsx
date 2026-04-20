import type { WorldCardRecord } from "../lib/api-client";

export function ReferenceGraphPanel({ card }: { card: WorldCardRecord }) {
  return (
    <section className="wb-card">
      <p className="wb-kicker">引用关系</p>
      <h2>当前卡片连接</h2>
      <ul className="wb-list">
        {card.references.length === 0 ? (
          <li>还没有引用关系。</li>
        ) : (
          card.references.map((reference) => (
            <li key={`${reference.target_id}-${reference.relation}`}>
              <strong>{reference.target_id}</strong>
              <span>{reference.relation}</span>
            </li>
          ))
        )}
      </ul>
    </section>
  );
}
