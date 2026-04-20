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

  it("routes dimension section generation calls through the selected provider", async () => {
    const generateDimensionSection = vi.fn().mockResolvedValue({
      structure_suggestions: [],
      essay_suggestions: [],
      evidence_suggestions: [],
      section_suggestions: [
        {
          section_id: "pinned-origin-myth-0",
          content: "The harbor's official founding myth says the drowned oracle opened the first tide gate.",
          reason: "Uses summary and evidence context."
        }
      ]
    });

    const registry = createProviderRegistry({
      fake: {
        ...fakeAdapter,
        generateDimensionSection
      }
    });

    const input = {
      world: {
        id: "glass-harbor",
        title: "Glass Harbor",
        summary: "Tidebound intrigue"
      },
      dimension: {
        id: "origin-myth" as const,
        title: "起源母题",
        summary: "A drowned oracle founded the port."
      },
      target_section: {
        id: "pinned-origin-myth-0",
        title: "起源传说",
        body: "",
        pinned: true
      },
      sibling_sections: [],
      evidence: [],
      user_prompt: ""
    };

    const result = await registry.generateDimensionSection("fake", input);

    expect(generateDimensionSection).toHaveBeenCalledWith(input);
    expect(result.section_suggestions[0]?.section_id).toBe("pinned-origin-myth-0");
  });
});
