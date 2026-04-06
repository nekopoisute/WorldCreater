import type { WorldModule } from "@world/domain";
import { describe, expect, it } from "vitest";
import { buildProjectIndex, validateModules } from "../index";

const makeModule = (overrides: Partial<WorldModule>): WorldModule => {
  const base: WorldModule = {
    id: "rule-root",
    type: "rule",
    title: "Root",
    summary: "",
    parent_id: null,
    tags: [],
    references: [],
    constraints: [],
    status: "draft",
    content: "content",
    updated_at: "2026-04-05T00:00:00.000Z",
    source: {
      kind: "user",
      created_at: "2026-04-05T00:00:00.000Z"
    }
  };

  return {
    ...base,
    ...overrides,
    updated_at: overrides.updated_at ?? base.updated_at
  };
};

describe("validation-service", () => {
  it("buildProjectIndex groups modules by parent-child relationships", () => {
    const modules: WorldModule[] = [
      makeModule({ id: "rule-root" }),
      makeModule({ id: "geo-island", type: "geography", parent_id: "rule-root" }),
      makeModule({ id: "civil-clan", type: "civilization", parent_id: "geo-island" })
    ];

    const index = buildProjectIndex(modules);

    expect(index.root_ids).toEqual(["rule-root"]);
    expect(index.children_by_parent).toEqual({
      "rule-root": ["geo-island"],
      "geo-island": ["civil-clan"]
    });
  });

  it("validateModules reports broken references with missing_reference code", () => {
    const modules: WorldModule[] = [
      makeModule({ id: "rule-root", references: ["rule-missing"] })
    ];

    const issues = validateModules(modules);

    expect(issues).toContainEqual(
      expect.objectContaining({
        severity: "error",
        code: "missing_reference",
        module_id: "rule-root"
      })
    );
  });

  it("validateModules reports invalid parents with invalid_parent code", () => {
    const modules: WorldModule[] = [
      makeModule({ id: "geo-island", type: "geography", parent_id: "rule-missing" })
    ];

    const issues = validateModules(modules);

    expect(issues).toContainEqual(
      expect.objectContaining({
        severity: "error",
        code: "invalid_parent",
        module_id: "geo-island"
      })
    );
  });

  it("validateModules reports duplicate module ids", () => {
    const modules: WorldModule[] = [
      makeModule({ id: "shared-id", type: "rule" }),
      makeModule({ id: "shared-id", type: "geography" })
    ];

    const issues = validateModules(modules);

    expect(issues).toContainEqual(
      expect.objectContaining({
        severity: "error",
        code: "duplicate_id",
        module_id: "shared-id"
      })
    );
  });

  it("indexing and validation are deterministic for same-id same-type duplicates", () => {
    const variantA = makeModule({
      id: "shared-id",
      type: "rule",
      title: "Alpha",
      references: ["missing-a"]
    });
    const variantB = makeModule({
      id: "shared-id",
      type: "rule",
      title: "Beta",
      references: ["missing-b"]
    });

    const firstIndex = buildProjectIndex([variantA, variantB]);
    const secondIndex = buildProjectIndex([variantB, variantA]);
    const firstIssues = validateModules([variantA, variantB]);
    const secondIssues = validateModules([variantB, variantA]);

    expect(firstIndex.by_id["shared-id"]).toEqual(secondIndex.by_id["shared-id"]);
    expect(firstIssues).toEqual(secondIssues);
  });
});
