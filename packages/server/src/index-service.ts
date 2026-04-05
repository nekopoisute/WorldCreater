import type { WorldModule } from "@world/domain";

export type ProjectIndex = {
  by_id: Record<string, WorldModule>;
  root_ids: string[];
  children_by_parent: Record<string, string[]>;
  inbound_references: Record<string, string[]>;
  duplicate_ids: string[];
};

export function buildProjectIndex(modules: WorldModule[]): ProjectIndex {
  const by_id: Record<string, WorldModule> = {};
  const idCounts: Record<string, number> = {};
  const sortedModules = [...modules].sort((left, right) => {
    const idCompare = left.id.localeCompare(right.id);
    if (idCompare !== 0) {
      return idCompare;
    }
    return left.type.localeCompare(right.type);
  });

  for (const module of sortedModules) {
    idCounts[module.id] = (idCounts[module.id] ?? 0) + 1;
    if (!by_id[module.id]) {
      by_id[module.id] = module;
    }
  }

  const duplicate_ids = Object.keys(idCounts)
    .filter((id) => idCounts[id] > 1)
    .sort();
  const sortedIds = Object.keys(by_id).sort();
  const root_ids: string[] = [];
  const children_by_parent: Record<string, string[]> = {};
  const inbound_references: Record<string, string[]> = {};

  for (const id of sortedIds) {
    const module = by_id[id];

    if (module.parent_id === null) {
      root_ids.push(module.id);
    } else if (by_id[module.parent_id]) {
      if (!children_by_parent[module.parent_id]) {
        children_by_parent[module.parent_id] = [];
      }
      children_by_parent[module.parent_id].push(module.id);
    }

    for (const referenceId of [...module.references].sort()) {
      if (!by_id[referenceId]) {
        continue;
      }
      if (!inbound_references[referenceId]) {
        inbound_references[referenceId] = [];
      }
      inbound_references[referenceId].push(module.id);
    }
  }

  return {
    by_id,
    root_ids,
    children_by_parent,
    inbound_references,
    duplicate_ids
  };
}
