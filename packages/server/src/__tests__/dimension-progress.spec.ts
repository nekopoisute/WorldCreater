import { describe, expect, it } from "vitest";
import { calculateDimensionReview } from "../dimension-progress";

const blankStructure = {
  thesis: "",
  current_conclusion: "",
  preconditions: [],
  carriers: [],
  main_tensions: [],
  failure_effects: [],
  affects: [],
  depends_on: [],
  open_points: []
};

const blankEssay = {
  definition: "",
  operation: "",
  exceptions: "",
  typical_scenes: "",
  misreading: "",
  narrative_value: ""
};

describe("dimension progress", () => {
  it("marks sparse blank input as low-progress draft with issues", () => {
    const review = calculateDimensionReview({
      structure: blankStructure,
      essay: blankEssay,
      evidence: []
    });

    expect(review.status).toBe("draft");
    expect(review.progress).toBeLessThanOrEqual(20);
    expect(review.progress).toBeGreaterThanOrEqual(0);
    expect(review.issue_count).toBeGreaterThan(0);
  });

  it("marks partial input as needs-review with progress above 50", () => {
    const review = calculateDimensionReview({
      structure: {
        thesis: "The harbor claims divine permission to survive.",
        current_conclusion: "Priests still control the approved version.",
        preconditions: ["A preserved shrine"],
        carriers: ["Priest circle"],
        main_tensions: ["Oral history conflicts with civic records"],
        failure_effects: [],
        affects: ["belief-ritual"],
        depends_on: [],
        open_points: ["Who hid the first telling?"]
      },
      essay: {
        ...blankEssay,
        definition: "The myth explains why the harbor is allowed to exist.",
        operation: "Tide rites repeat the founding story."
      },
      evidence: [
        {
          group_id: "direct"
        }
      ]
    });

    expect(review.status).toBe("needs-review");
    expect(review.progress).toBeGreaterThan(50);
    expect(review.progress).toBeLessThan(85);
    expect(review.issue_count).toBeGreaterThan(0);
  });

  it("marks complete input with direct and exception evidence as stable", () => {
    const review = calculateDimensionReview({
      structure: {
        thesis: "The harbor claims divine permission to survive.",
        current_conclusion: "Priests still control the approved version.",
        preconditions: ["A preserved shrine"],
        carriers: ["Priest circle"],
        main_tensions: ["Oral history conflicts with civic records"],
        failure_effects: ["The ruling council loses legitimacy"],
        affects: ["belief-ritual"],
        depends_on: ["era-pressure"],
        open_points: []
      },
      essay: {
        definition: "The myth explains why the harbor is allowed to exist.",
        operation: "Tide rites repeat the founding story.",
        exceptions: "Dock families keep variants.",
        typical_scenes: "New ships recite the fragment before docking.",
        misreading: "Outsiders mistake it for simple religion.",
        narrative_value: "It turns power disputes into holy succession disputes."
      },
      evidence: [
        {
          group_id: "direct"
        },
        {
          group_id: "exception"
        }
      ]
    });

    expect(review.status).toBe("stable");
    expect(review.progress).toBeGreaterThanOrEqual(85);
    expect(review.progress).toBeLessThanOrEqual(100);
    expect(review.issue_count).toBe(0);
  });

  it("does not treat unresolved open points as completed structure", () => {
    const review = calculateDimensionReview({
      structure: {
        thesis: "The harbor claims divine permission to survive.",
        current_conclusion: "Priests still control the approved version.",
        preconditions: ["A preserved shrine"],
        carriers: ["Priest circle"],
        main_tensions: ["Oral history conflicts with civic records"],
        failure_effects: ["The ruling council loses legitimacy"],
        affects: ["belief-ritual"],
        depends_on: ["era-pressure"],
        open_points: ["Who hid the first telling?"]
      },
      essay: {
        definition: "The myth explains why the harbor is allowed to exist.",
        operation: "Tide rites repeat the founding story.",
        exceptions: "Dock families keep variants.",
        typical_scenes: "New ships recite the fragment before docking.",
        misreading: "Outsiders mistake it for simple religion.",
        narrative_value: "It turns power disputes into holy succession disputes."
      },
      evidence: [
        {
          group_id: "direct"
        },
        {
          group_id: "exception"
        }
      ]
    });

    expect(review.status).toBe("needs-review");
    expect(review.progress).toBeLessThan(100);
    expect(review.issue_count).toBeGreaterThan(0);
  });

  it("does not mark complete input stable without direct evidence", () => {
    const review = calculateDimensionReview({
      structure: {
        thesis: "The harbor claims divine permission to survive.",
        current_conclusion: "Priests still control the approved version.",
        preconditions: ["A preserved shrine"],
        carriers: ["Priest circle"],
        main_tensions: ["Oral history conflicts with civic records"],
        failure_effects: ["The ruling council loses legitimacy"],
        affects: ["belief-ritual"],
        depends_on: ["era-pressure"],
        open_points: []
      },
      essay: {
        definition: "The myth explains why the harbor is allowed to exist.",
        operation: "Tide rites repeat the founding story.",
        exceptions: "Dock families keep variants.",
        typical_scenes: "New ships recite the fragment before docking.",
        misreading: "Outsiders mistake it for simple religion.",
        narrative_value: "It turns power disputes into holy succession disputes."
      },
      evidence: [
        {
          group_id: "exception"
        }
      ]
    });

    expect(review.status).toBe("needs-review");
    expect(review.issue_count).toBeGreaterThan(0);
  });
});
