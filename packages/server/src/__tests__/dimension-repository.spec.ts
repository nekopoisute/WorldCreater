import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { dimensionRecordSchema } from "@world/domain";
import { afterEach, describe, expect, it } from "vitest";
import {
  createWorld,
  getDimensionRecord,
  listDimensionRecords,
  saveDimensionRecord
} from "../index";

describe("dimension repository", () => {
  const tempDirs: string[] = [];

  afterEach(async () => {
    await Promise.all(tempDirs.map((dir) => rm(dir, { recursive: true, force: true })));
    tempDirs.length = 0;
  });

  it("returns an empty list when the dimensions directory is missing", async () => {
    const dataRoot = await mkdtemp(join(tmpdir(), "world-dimensions-v2-"));
    tempDirs.push(dataRoot);

    const world = await createWorld(dataRoot, {
      title: "Glass Harbor",
      summary: "A tide-locked port",
      default_language: "zh-CN"
    });

    await rm(join(world.root_dir, "dimensions"), { recursive: true, force: true });

    await expect(listDimensionRecords(world.root_dir)).resolves.toEqual([]);
  });

  it("migrates a manually written legacy note file into a layered record", async () => {
    const dataRoot = await mkdtemp(join(tmpdir(), "world-dimensions-v2-"));
    tempDirs.push(dataRoot);

    const world = await createWorld(dataRoot, {
      title: "Glass Harbor",
      summary: "A tide-locked port",
      default_language: "zh-CN"
    });

    await writeFile(
      join(world.root_dir, "dimensions", "myth.json"),
      JSON.stringify(
        {
          dimension_id: "myth",
          title: "Origin Myth",
          summary: "A drowned oracle founded the port.",
          linked_card_ids: ["harbor-myth", "tide-oracle"],
          unresolved_questions: ["Who hid the first telling?"],
          updated_at: "2026-04-09T00:00:00.000Z"
        },
        null,
        2
      )
    );

    const [record] = await listDimensionRecords(world.root_dir);

    expect(record).toMatchObject({
      dimension_id: "origin-myth",
      title: "Origin Myth",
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
        open_points: ["Who hid the first telling?"]
      },
      essay: {
        definition: "",
        operation: "",
        exceptions: "",
        typical_scenes: "",
        misreading: "",
        narrative_value: ""
      },
      evidence: [
        {
          id: "origin-myth-direct-0",
          group_id: "direct",
          entity_id: "harbor-myth",
          entity_kind: "rule",
          note: ""
        },
        {
          id: "origin-myth-direct-1",
          group_id: "direct",
          entity_id: "tide-oracle",
          entity_kind: "rule",
          note: ""
        }
      ],
      llm_workspace: {
        structure_suggestions: [],
        essay_suggestions: [],
        evidence_suggestions: []
      },
      updated_at: "2026-04-09T00:00:00.000Z"
    });
    expect(record.review.progress).toBeGreaterThan(0);
    expect(() => dimensionRecordSchema.parse(record)).not.toThrow();
  });

  it("saves a layered record and lists it back", async () => {
    const dataRoot = await mkdtemp(join(tmpdir(), "world-dimensions-v2-"));
    tempDirs.push(dataRoot);

    const world = await createWorld(dataRoot, {
      title: "Glass Harbor",
      summary: "A tide-locked port",
      default_language: "zh-CN"
    });

    const originalManifest = JSON.parse(
      await readFile(join(world.root_dir, "world.json"), "utf-8")
    );
    const manifestWithExtra = {
      ...originalManifest,
      dashboard: {
        ...originalManifest.dashboard,
        nested_unknown: {
          keep: ["this", "value"]
        }
      },
      custom_metadata: {
        owner: "qa-check",
        flags: ["preserve-unknown-fields"]
      }
    };
    await writeFile(
      join(world.root_dir, "world.json"),
      JSON.stringify(manifestWithExtra, null, 2)
    );

    const saved = await saveDimensionRecord(world.root_dir, {
      dimension_id: "myth",
      title: "Origin Myth",
      summary: "A drowned oracle founded the port.",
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
          id: "origin-myth-direct-0",
          group_id: "direct",
          entity_id: "harbor-myth",
          entity_kind: "rule",
          note: "Defines the official version."
        },
        {
          id: "origin-myth-exception-0",
          group_id: "exception",
          entity_id: "tide-oracle",
          entity_kind: "character",
          note: "Remembers another version."
        }
      ],
      review: {
        status: "draft",
        progress: 0,
        issue_count: 99
      },
      llm_workspace: {
        structure_suggestions: [
          {
            field_id: "thesis",
            value: "Ignore me during save",
            reason: "Existing suggestions are preserved as staged work."
          }
        ],
        essay_suggestions: [],
        evidence_suggestions: []
      }
    });

    expect(saved.dimension_id).toBe("origin-myth");
    expect(saved.review).toEqual({
      status: "stable",
      progress: 100,
      issue_count: 0
    });

    const rawSaved = JSON.parse(
      await readFile(
        join(world.root_dir, "dimensions", "origin-myth.json"),
        "utf-8"
      )
    );
    expect(rawSaved).not.toHaveProperty("linked_card_ids");
    expect(rawSaved).not.toHaveProperty("unresolved_questions");
    expect(() => dimensionRecordSchema.parse(rawSaved)).not.toThrow();

    const updatedManifest = JSON.parse(
      await readFile(join(world.root_dir, "world.json"), "utf-8")
    );
    expect(updatedManifest.updated_at).toBe(saved.updated_at);
    expect(updatedManifest.custom_metadata).toEqual({
      owner: "qa-check",
      flags: ["preserve-unknown-fields"]
    });
    expect(updatedManifest.dashboard.nested_unknown).toEqual({
      keep: ["this", "value"]
    });

    await writeFile(
      join(world.root_dir, "dimensions", "invalid.json"),
      JSON.stringify({ dimension_id: "not-a-dimension" })
    );

    await expect(listDimensionRecords(world.root_dir)).resolves.toEqual([
      expect.objectContaining({
        dimension_id: "origin-myth",
        title: "Origin Myth"
      })
    ]);
  });

  it("ignores malformed layered records instead of migrating them as legacy notes", async () => {
    const dataRoot = await mkdtemp(join(tmpdir(), "world-dimensions-v2-"));
    tempDirs.push(dataRoot);

    const world = await createWorld(dataRoot, {
      title: "Glass Harbor",
      summary: "A tide-locked port",
      default_language: "zh-CN"
    });

    await writeFile(
      join(world.root_dir, "dimensions", "origin-myth.json"),
      JSON.stringify(
        {
          dimension_id: "origin-myth",
          title: "Malformed Layered Record",
          summary: "Has layered keys but invalid layered payload.",
          structure: {
            thesis: "missing other required structure fields"
          },
          essay: {
            definition: "missing required essay sections"
          },
          evidence: [],
          updated_at: "2026-04-09T00:00:00.000Z"
        },
        null,
        2
      )
    );

    await expect(listDimensionRecords(world.root_dir)).resolves.toEqual([]);
  });

  it("dedupes legacy and canonical files by normalized id and prefers canonical content", async () => {
    const dataRoot = await mkdtemp(join(tmpdir(), "world-dimensions-v2-"));
    tempDirs.push(dataRoot);

    const world = await createWorld(dataRoot, {
      title: "Glass Harbor",
      summary: "A tide-locked port",
      default_language: "zh-CN"
    });

    await writeFile(
      join(world.root_dir, "dimensions", "myth.json"),
      JSON.stringify(
        {
          dimension_id: "myth",
          title: "Legacy Myth",
          summary: "Legacy summary that should lose to canonical.",
          linked_card_ids: ["legacy-card"],
          unresolved_questions: ["Legacy unresolved question"],
          updated_at: "2026-04-09T00:00:01.000Z"
        },
        null,
        2
      )
    );

    await writeFile(
      join(world.root_dir, "dimensions", "origin-myth.json"),
      JSON.stringify(
        {
          dimension_id: "origin-myth",
          title: "Canonical Myth",
          summary: "Canonical summary should win.",
          structure: {
            thesis: "Canonical thesis",
            current_conclusion: "Canonical conclusion",
            preconditions: ["Canonical precondition"],
            carriers: ["Canonical carrier"],
            main_tensions: ["Canonical tension"],
            failure_effects: ["Canonical failure"],
            affects: ["belief-ritual"],
            depends_on: ["era-pressure"],
            open_points: []
          },
          essay: {
            definition: "Canonical definition",
            operation: "Canonical operation",
            exceptions: "Canonical exceptions",
            typical_scenes: "Canonical scenes",
            misreading: "Canonical misreading",
            narrative_value: "Canonical value"
          },
          evidence: [
            {
              id: "origin-myth-direct-0",
              group_id: "direct",
              entity_id: "canonical-card",
              entity_kind: "rule",
              note: ""
            },
            {
              id: "origin-myth-exception-0",
              group_id: "exception",
              entity_id: "canonical-exception",
              entity_kind: "event",
              note: ""
            }
          ],
          review: {
            status: "stable",
            progress: 100,
            issue_count: 0
          },
          llm_workspace: {
            structure_suggestions: [],
            essay_suggestions: [],
            evidence_suggestions: []
          },
          updated_at: "2026-04-08T00:00:00.000Z"
        },
        null,
        2
      )
    );

    const records = await listDimensionRecords(world.root_dir);
    const mythRecords = records.filter(
      (record) => record.dimension_id === "origin-myth"
    );

    expect(mythRecords).toHaveLength(1);
    expect(mythRecords[0]).toMatchObject({
      dimension_id: "origin-myth",
      title: "Canonical Myth",
      summary: "Canonical summary should win.",
      structure: {
        open_points: []
      }
    });
    expect(mythRecords[0].evidence).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          entity_id: "canonical-card"
        })
      ])
    );
  });

  it("gets null for missing dimensions and migrated records for legacy ids", async () => {
    const dataRoot = await mkdtemp(join(tmpdir(), "world-dimensions-v2-"));
    tempDirs.push(dataRoot);

    const world = await createWorld(dataRoot, {
      title: "Glass Harbor",
      summary: "A tide-locked port",
      default_language: "zh-CN"
    });

    await writeFile(
      join(world.root_dir, "dimensions", "class-friction.json"),
      JSON.stringify(
        {
          dimension_id: "class-friction",
          title: "Class Friction",
          summary: "Dock guild badges decide who can speak.",
          linked_card_ids: ["dock-guild"],
          unresolved_questions: ["Who profits from the badge system?"],
          updated_at: "2026-04-08T00:00:00.000Z"
        },
        null,
        2
      )
    );

    await expect(
      getDimensionRecord(world.root_dir, "not-a-dimension")
    ).resolves.toBeNull();

    await expect(
      getDimensionRecord(world.root_dir, "class-friction")
    ).resolves.toMatchObject({
      dimension_id: "identity-friction",
      title: "Class Friction",
      structure: {
        open_points: ["Who profits from the badge system?"]
      },
      evidence: [
        {
          id: "identity-friction-direct-0",
          group_id: "direct",
          entity_id: "dock-guild",
          entity_kind: "rule"
        }
      ]
    });

    await expect(
      getDimensionRecord(world.root_dir, "identity-friction")
    ).resolves.toMatchObject({
      dimension_id: "identity-friction",
      title: "Class Friction"
    });
  });
});
