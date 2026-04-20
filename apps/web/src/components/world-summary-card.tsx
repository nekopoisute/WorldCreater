import type { WorldSummary } from "../lib/api-client";
import { uiCopy } from "../lib/ui-copy";

export function WorldSummaryCard({ world }: { world: WorldSummary }) {
  return (
    <section className="wb-card wb-card--hero">
      <p className="wb-kicker">{uiCopy.worldDashboard.summaryKicker}</p>
      <h1>{world.title}</h1>
      <p className="wb-lead">{world.summary || uiCopy.worldDashboard.summaryFallback}</p>
    </section>
  );
}
