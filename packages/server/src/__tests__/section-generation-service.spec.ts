import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { afterEach, describe, expect, it, vi } from "vitest";
import { generateDimensionSectionSuggestion } from "../section-generation-service";

const tempDirs: string[] = [];

afterEach(async () => {
  await Promise.all(tempDirs.map((dir) => rm(dir, { recursive: true, force: true })));
  tempDirs.length = 0;
});

describe("section generation service", () => {
  it("builds section context with target section, siblings, and evidence summaries", async () => {
    const root = await mkdtemp(join(tmpdir(), "section-gen-"));
    tempDirs.push(root);

    await writeFile(
      join(root, "world.json"),
      JSON.stringify(
        {
          id: "glass-harbor",
          title: "Glass Harbor",
          summary: "Tidebound intrigue",
          default_language: "zh-CN",
          schema_version: 2,
          created_at: "2026-04-14T00:00:00.000Z",
          updated_at: "2026-04-14T00:00:00.000Z"
        },
        null,
        2
      )
    );
    await mkdir(join(root, "dimensions"), { recursive: true });
    await writeFile(
      join(root, "dimensions", "origin-myth.json"),
      JSON.stringify(
        {
          dimension_id: "origin-myth",
          title: "起源母题",
          summary: "A drowned oracle founded the port.",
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
          sections: [
            {
              id: "pinned-origin-myth-0",
              title: "起源传说",
              body: "",
              order: 0,
              pinned: true,
              created_at: "2026-04-14T00:00:00.000Z"
            },
            {
              id: "pinned-origin-myth-1",
              title: "起源真相",
              body: "The council hides the real bargain.",
              order: 1,
              pinned: true,
              created_at: "2026-04-14T00:00:00.000Z"
            }
          ],
          evidence: [
            {
              id: "origin-myth-direct-0",
              entity_id: "rule-tide-oath",
              entity_kind: "rule",
              group_id: "direct",
              note: "Matches harbor ritual."
            }
          ],
          review: { status: "draft", progress: 0, issue_count: 0 },
          llm_workspace: {
            structure_suggestions: [],
            essay_suggestions: [],
            evidence_suggestions: [],
            section_suggestions: []
          },
          updated_at: "2026-04-14T00:00:00.000Z"
        },
        null,
        2
      )
    );
    await mkdir(join(root, "cards", "rules"), { recursive: true });
    await writeFile(
      join(root, "cards", "rules", "rule-tide-oath.json"),
      JSON.stringify(
        {
          id: "rule-tide-oath",
          type: "rule",
          title: "潮誓",
          summary: "Ships recite the oracle's oath.",
          fields: {},
          tags: [],
          status: "draft",
          references: [],
          source: { kind: "user", created_at: "2026-04-14T00:00:00.000Z" },
          created_at: "2026-04-14T00:00:00.000Z",
          updated_at: "2026-04-14T00:00:00.000Z"
        },
        null,
        2
      )
    );

    const generateDimensionSection = vi.fn().mockResolvedValue({
      structure_suggestions: [],
      essay_suggestions: [],
      evidence_suggestions: [],
      section_suggestions: [
        {
          section_id: "pinned-origin-myth-0",
          content: "The public legend says the drowned oracle opened the first tide gate.",
          reason: "Uses summary and evidence."
        }
      ]
    });

    const result = await generateDimensionSectionSuggestion({
      worldRoot: root,
      dimensionId: "origin-myth",
      sectionId: "pinned-origin-myth-0",
      prompt: "",
      generateDimensionSection
    });

    expect(generateDimensionSection).toHaveBeenCalledWith(
      expect.objectContaining({
        target_section: expect.objectContaining({ id: "pinned-origin-myth-0", title: "起源传说" }),
        sibling_sections: [expect.objectContaining({ id: "pinned-origin-myth-1" })],
        evidence: [expect.objectContaining({ entity_id: "rule-tide-oath", title: "潮誓" })]
      })
    );
    expect(result.section_suggestions[0]?.section_id).toBe("pinned-origin-myth-0");
  });

  it("passes through an existing body so providers can revise instead of drafting from scratch", async () => {
    const root = await mkdtemp(join(tmpdir(), "section-gen-"));
    tempDirs.push(root);

    await writeFile(
      join(root, "world.json"),
      JSON.stringify(
        {
          id: "glass-harbor",
          title: "Glass Harbor",
          summary: "Tidebound intrigue",
          default_language: "zh-CN",
          schema_version: 2,
          created_at: "2026-04-14T00:00:00.000Z",
          updated_at: "2026-04-14T00:00:00.000Z"
        },
        null,
        2
      )
    );
    await mkdir(join(root, "dimensions"), { recursive: true });
    await writeFile(
      join(root, "dimensions", "origin-myth.json"),
      JSON.stringify(
        {
          dimension_id: "origin-myth",
          title: "起源母题",
          summary: "A drowned oracle founded the port.",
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
          sections: [
            {
              id: "pinned-origin-myth-0",
              title: "起源传说",
              body: "The old founding version says the sea itself chose the harbor.",
              order: 0,
              pinned: true,
              created_at: "2026-04-14T00:00:00.000Z"
            }
          ],
          evidence: [],
          review: { status: "draft", progress: 0, issue_count: 0 },
          llm_workspace: {
            structure_suggestions: [],
            essay_suggestions: [],
            evidence_suggestions: [],
            section_suggestions: []
          },
          updated_at: "2026-04-14T00:00:00.000Z"
        },
        null,
        2
      )
    );

    const generateDimensionSection = vi.fn().mockResolvedValue({
      structure_suggestions: [],
      essay_suggestions: [],
      evidence_suggestions: [],
      section_suggestions: []
    });

    await generateDimensionSectionSuggestion({
      worldRoot: root,
      dimensionId: "origin-myth",
      sectionId: "pinned-origin-myth-0",
      prompt: "",
      generateDimensionSection
    });

    expect(generateDimensionSection).toHaveBeenCalledWith(
      expect.objectContaining({
        target_section: expect.objectContaining({
          body: "The old founding version says the sea itself chose the harbor."
        })
      })
    );
  });
});
