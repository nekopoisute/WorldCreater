import type { WorldModule } from "@world/domain";
import { buildProjectIndex, sortModulesDeterministically } from "./index-service";

export type ValidationIssue = {
  severity: "error";
  code: "missing_reference" | "invalid_parent" | "duplicate_id";
  module_id: string;
  field?: string;
  message: string;
};

export function validateModules(modules: WorldModule[]): ValidationIssue[] {
  const index = buildProjectIndex(modules);
  const issues: ValidationIssue[] = [];
  const sortedModules = sortModulesDeterministically(modules);

  for (const duplicateId of index.duplicate_ids) {
    issues.push({
      severity: "error",
      code: "duplicate_id",
      module_id: duplicateId,
      field: "id",
      message: `Duplicate module id "${duplicateId}" detected.`
    });
  }

  for (const module of sortedModules) {
    if (module.parent_id !== null && !index.by_id[module.parent_id]) {
      issues.push({
        severity: "error",
        code: "invalid_parent",
        module_id: module.id,
        field: "parent_id",
        message: `Module "${module.id}" has invalid parent "${module.parent_id}".`
      });
    }

    for (const referenceId of [...module.references].sort()) {
      if (index.by_id[referenceId]) {
        continue;
      }

      issues.push({
        severity: "error",
        code: "missing_reference",
        module_id: module.id,
        field: "references",
        message: `Module "${module.id}" references missing module "${referenceId}".`
      });
    }
  }

  return issues;
}
