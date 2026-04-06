import { describe, expect, it, vi } from "vitest";
import { createProviderRegistry } from "../provider-registry";
import { fakeAdapter } from "../providers/fake-adapter";

describe("provider registry", () => {
  it("normalizes completion responses", async () => {
    const registry = createProviderRegistry({ fake: fakeAdapter });

    const response = await registry.completeModule("fake", {
      module: {
        id: "rule-storm-oath",
        type: "rule",
        title: "Storm Oath",
        summary: "",
        content: "Silence during lightning.",
        references: [],
        parent_id: null,
        status: "draft"
      }
    });

    expect(response.fieldSuggestions).toEqual([
      expect.objectContaining({ field: "summary" })
    ]);
  });

  it("normalizes derivation responses", async () => {
    const registry = createProviderRegistry({ fake: fakeAdapter });

    const response = await registry.deriveModules("fake", {
      module: {
        id: "rule-storm-oath",
        type: "rule",
        title: "Storm Oath",
        summary: "",
        content: "Silence during lightning.",
        references: [],
        parent_id: null,
        status: "draft"
      }
    });

    expect(response.derivedDrafts).toEqual([
      expect.objectContaining({ type: "derived-faction" })
    ]);
  });

  it("routes project review calls through the selected provider", async () => {
    const reviewProject = vi.fn().mockResolvedValue({
      issues: [
        {
          severity: "warning",
          code: "semantic_gap",
          module_id: "rule-storm-oath",
          message: "No enforcement body is described."
        }
      ]
    });

    const registry = createProviderRegistry({
      fake: {
        ...fakeAdapter,
        reviewProject
      }
    });

    await registry.reviewProject("fake", {
      project: {
        id: "skyfall",
        title: "Skyfall",
        summary: "Storm-wrapped islands"
      },
      modules: []
    });

    expect(reviewProject).toHaveBeenCalledOnce();
  });
});
