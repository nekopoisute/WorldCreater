import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { WorkbenchShell } from "../components/workbench-shell";
import type { ApiClient, DimensionRecordRecord, WorldSummary } from "../lib/api-client";
import { buildDimensionCatalog } from "../lib/worldbuilding-catalog";

export function DimensionCatalogPage({
  api
}: {
  api: Pick<ApiClient, "getWorld" | "listDimensions">;
}) {
  const { worldId = "" } = useParams();
  const [world, setWorld] = useState<WorldSummary | null>(null);
  const [notes, setNotes] = useState<DimensionRecordRecord[]>([]);

  useEffect(() => {
    let isActive = true;

    async function loadCatalog() {
      const [nextWorld, nextNotes] = await Promise.all([
        api.getWorld(worldId),
        api.listDimensions(worldId)
      ]);

      if (!isActive) {
        return;
      }

      setWorld(nextWorld);
      setNotes(nextNotes);
    }

    void loadCatalog();

    return () => {
      isActive = false;
    };
  }, [api, worldId]);

  if (!world) {
    return <main className="page-state">Loading dimension catalog...</main>;
  }

  const groups = buildDimensionCatalog(notes);

  return (
    <WorkbenchShell title={world.title} worldId={worldId} section="dimensions">
      <section className="wb-card">
        <div className="wb-section-heading">
          <div>
            <p className="wb-kicker">维度目录</p>
            <h1>二十五维度</h1>
          </div>
          <span className="chip">{groups.reduce((sum, group) => sum + group.items.length, 0)} 个维度</span>
        </div>
        <p className="wb-lead">
          以参考书的结构为底，但改造成可直接推进设定的工作目录。先选维度，再进入具体卡与细节。
        </p>
        <div className="dimension-groups">
          {groups.map((group) => (
            <section key={group.id} className="dimension-group">
              <div className="wb-section-heading">
                <div>
                  <p className="wb-kicker">维度分组</p>
                  <h2>{group.label}</h2>
                </div>
              </div>
              <div className="dimension-group__grid">
                {group.items.map((item) => (
                  <Link
                    key={item.id}
                    className={`dimension-chip dimension-chip--${item.reviewStatus}`}
                    to={`/worlds/${worldId}/dimensions/${item.id}`}
                  >
                    <strong>{item.note?.title ?? item.title}</strong>
                    <span>{item.note?.summary || "尚未填写总览摘要"}</span>
                    <span>{item.progress}%</span>
                    <span>{item.evidenceCount} 条证据</span>
                  </Link>
                ))}
              </div>
            </section>
          ))}
        </div>
      </section>
    </WorkbenchShell>
  );
}
