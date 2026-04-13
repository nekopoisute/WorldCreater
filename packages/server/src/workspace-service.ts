import type { ProjectManifest, WorldModule } from "@world/domain";
import type { ValidationIssue } from "./validation-service";

type ProjectHomeCollection = {
  id: string;
  label: string;
  count: number;
};

type ProjectHomeSnapshot = {
  project: ProjectManifest;
  pinned_modules: WorldModule[];
  recent_modules: WorldModule[];
  collections: ProjectHomeCollection[];
  issues: ValidationIssue[];
};

export function buildProjectHomeSnapshot(
  project: ProjectManifest,
  modules: WorldModule[],
  issues: ValidationIssue[]
): ProjectHomeSnapshot {
  const pinnedIds = new Set(project.workspace.pinned_module_ids);
  const recentModules = [...modules].sort(
    (left, right) => Date.parse(right.updated_at) - Date.parse(left.updated_at)
  );

  const collectionCounts = modules.reduce<Record<string, number>>(
    (accumulator, module) => {
      accumulator[module.type] = (accumulator[module.type] ?? 0) + 1;
      return accumulator;
    },
    {}
  );

  return {
    project,
    pinned_modules: modules.filter((module) => pinnedIds.has(module.id)),
    recent_modules: recentModules.slice(0, 8),
    collections: Object.entries(collectionCounts).map(([type, count]) => ({
      id: `type-${type}`,
      label: type,
      count
    })),
    issues
  };
}
