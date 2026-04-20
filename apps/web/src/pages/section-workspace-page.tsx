import { WorkbenchShell } from "../components/workbench-shell";
import { SectionWorkspacePanel } from "../components/section-workspace-panel";

export function SectionWorkspacePage({
  worldId,
  section,
  title,
  description,
  bullets
}: {
  worldId: string;
  section: "maps" | "timeline" | "factions" | "relationships";
  title: string;
  description: string;
  bullets: string[];
}) {
  return (
    <WorkbenchShell title={title} worldId={worldId} section={section}>
      <SectionWorkspacePanel
        title={title}
        description={description}
        bullets={bullets}
      />
    </WorkbenchShell>
  );
}
