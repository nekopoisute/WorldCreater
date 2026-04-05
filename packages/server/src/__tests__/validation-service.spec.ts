import type { WorldModule } from "@world/domain";
import { describe, expect, it } from "vitest";
import { buildProjectIndex, validateModules } from "../index";

const makeModule = (overrides: Partial<WorldModule>): WorldModule => ({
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
  source: {
    kind: "user",
    created_at: "2026-04-05T00:00:00.000Z"
  },
  ...overrides
});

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
});
