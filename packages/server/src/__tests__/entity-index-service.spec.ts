import { describe, expect, it } from "vitest";
import { buildEntityIndex } from "../index";

describe("entity index service", () => {
  it("builds a cross-entity index for relationship and skill selectors", () => {
    const entries = buildEntityIndex([
      { id: "lin", kind: "character", name: "Lin", summary: "Investigator", status: "draft" },
      { id: "forensics", kind: "character-skill", name: "Forensics", summary: "Evidence reading" },
      { id: "expand-card", kind: "ai-skill", name: "Expand Character", summary: "Prompt" }
    ]);

    expect(entries).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ id: "lin", kind: "character" }),
        expect.objectContaining({ id: "forensics", kind: "character-skill" }),
        expect.objectContaining({ id: "expand-card", kind: "ai-skill" })
      ])
    );
  });
});
