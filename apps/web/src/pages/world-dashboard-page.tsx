import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { DimensionProgressPanel } from "../components/dimension-progress-panel";
import { WorkbenchShell } from "../components/workbench-shell";
import { WorldSummaryCard } from "../components/world-summary-card";
import type { ApiClient, WorldDashboardPayload } from "../lib/api-client";
import { uiCopy } from "../lib/ui-copy";

export function WorldDashboardPage({
  api
}: {
  api: Pick<ApiClient, "getWorldDashboard" | "saveCard">;
}) {
  const { worldId = "" } = useParams();
  const [dashboard, setDashboard] = useState<WorldDashboardPayload | null>(null);

  useEffect(() => {
    api.getWorldDashboard(worldId).then(setDashboard);
  }, [api, worldId]);

  if (!dashboard) {
    return <main className="page-state">{uiCopy.worldDashboard.loading}</main>;
  }

  return (
    <WorkbenchShell title={dashboard.world.title} worldId={worldId} section="overview">
      <div className="workbench-stack">
        <WorldSummaryCard world={dashboard.world} />
        <section className="wb-card">
          <p className="wb-kicker">快捷入口</p>
          <h2>继续构建</h2>
          <div className="button-row">
            <Link className="wb-button wb-button--ghost" to={`/worlds/${worldId}/maps`}>
              地图绘制
            </Link>
            <Link className="wb-button wb-button--ghost" to={`/worlds/${worldId}/items`}>
              物品道具
            </Link>
            <Link className="wb-button wb-button--ghost" to={`/worlds/${worldId}/flora`}>
              生物百科
            </Link>
          </div>
        </section>
        <div className="workbench-columns">
          <DimensionProgressPanel groups={dashboard.dimension_groups} worldId={worldId} />
          <section className="wb-card">
            <p className="wb-kicker">{uiCopy.worldDashboard.focusKicker}</p>
            <h2>{uiCopy.worldDashboard.focusHeading}</h2>
            <ul className="wb-list">
              {dashboard.featured_cards.length === 0 ? (
                <li>
                  <span>{uiCopy.worldDashboard.emptyFeatured}</span>
                </li>
              ) : (
                dashboard.featured_cards.map((card) => (
                  <li key={card.id}>
                    <Link
                      to={
                        card.type === "character"
                          ? `/worlds/${worldId}/characters/${card.id}`
                          : `/worlds/${worldId}/cards/${card.id}`
                      }
                    >
                      {card.title}
                    </Link>
                    <span>{card.summary}</span>
                  </li>
                ))
              )}
            </ul>
          </section>
        </div>
      </div>
    </WorkbenchShell>
  );
}
