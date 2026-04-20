import type { DimensionRecord } from "@world/domain";
import { describe, expect, it, vi } from "vitest";
import { createProviderRegistry } from "../provider-registry";
import { fakeAdapter } from "../providers/fake-adapter";

function createRecord(): DimensionRecord {
  return {
    dimension_id: "origin-myth",
    title: "璧锋簮姣嶉",
    summary: "",
    structure: {
      thesis: "",
      current_conclusion: "",
      preconditions: [],
      carriers: [],
      main_tensions: [],
      failure_effects: [],
      affects: [],
      depends_on: [],
      open_points: []
    },
    essay: {
      definition: "",
      operation: "",
      exceptions: "",
      typical_scenes: "",
      misreading: "",
      narrative_value: ""
    },
    evidence: [],
    sections: [],
    review: {
      status: "draft",
      progress: 0,
      issue_count: 0
    },
    llm_workspace: {
      structure_suggestions: [],
      essay_suggestions: [],
      evidence_suggestions: [],
      section_suggestions: []
    },
    updated_at: "2026-04-10T00:00:00.000Z"
  };
}

describe("dimension co-writing", () => {
  it("returns deterministic fake suggestions for a structure field", async () => {
    const result = await fakeAdapter.coWriteDimension({
      record: createRecord(),
      mode: "structure-field",
      target_id: "thesis",
      prompt: "琛ヨ冻璧锋簮姣嶉鐨勬牳蹇冭棰? "
    });

    expect(result.structure_suggestions).toEqual([
      expect.objectContaining({
        field_id: "thesis",
        reason: expect.any(String)
      })
    ]);
    expect(result.essay_suggestions).toEqual([]);
    expect(result.evidence_suggestions).toEqual([]);
  });

  it("returns deterministic fake suggestions for evidence mode", async () => {
    const result = await fakeAdapter.coWriteDimension({
      record: createRecord(),
      mode: "evidence",
      prompt: "suggest one anchor"
    });

    expect(result.structure_suggestions).toEqual([]);
    expect(result.essay_suggestions).toEqual([]);
    expect(result.evidence_suggestions).toEqual([
      expect.objectContaining({
        entity_id: "origin-myth-anchor",
        entity_kind: "rule",
        group_id: "direct",
        reason: expect.any(String)
      })
    ]);
  });

  it("returns deterministic fake suggestions for dedicated section generation", async () => {
    const result = await fakeAdapter.generateDimensionSection({
      world: { id: "glass-harbor", title: "Glass Harbor", summary: "Tidebound intrigue" },
      dimension: {
        id: "origin-myth",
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
    });

    expect(result.section_suggestions).toEqual([
      expect.objectContaining({
        section_id: "pinned-origin-myth-0",
        reason: expect.any(String)
      })
    ]);
  });
});
