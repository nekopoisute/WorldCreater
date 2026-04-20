import { Link } from "react-router-dom";
import type { DimensionGroup } from "../lib/api-client";

export function DimensionProgressPanel({
  groups,
  worldId
}: {
  groups: DimensionGroup[];
  worldId: string;
}) {
  return (
    <section className="wb-card">
      <div className="wb-section-heading">
        <div>
          <p className="wb-kicker">维度推进</p>
          <h2>从世界基础到冲突核心</h2>
        </div>
      </div>
      <div className="dimension-groups">
        {groups.length === 0 ? (
          <p className="wb-empty">还没有维度记录。先从“神话”“权力”或“日常秩序”任选一个开始。</p>
        ) : null}
        {groups.map((group) => (
          <section key={group.id} className="dimension-group">
            <h3>{group.label}</h3>
            <div className="dimension-group__grid">
              {group.items.map((item) => (
                <Link
                  key={item.id}
                  className="dimension-chip"
                  to={`/worlds/${worldId}/dimensions/${item.id}`}
                >
                  <strong>{item.title}</strong>
                  <span>{item.progress}% 完成</span>
                  <span>{item.linked_cards} 条引用</span>
                </Link>
              ))}
            </div>
          </section>
        ))}
      </div>
    </section>
  );
}
