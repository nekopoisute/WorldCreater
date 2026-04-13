import { describe, expect, it } from "vitest";
import { buildProjectHomeSnapshot } from "../workspace-service";

describe("workspace service", () => {
  it("builds pinned, recent, and collection summaries for project home", () => {
    const snapshot = buildProjectHomeSnapshot(
      {
        id: "skyfall",
        title: "Skyfall",
        summary: "Storm-wrapped islands",
        default_language: "zh-CN",
        schema_version: 1,
        created_at: "2026-04-06T00:00:00.000Z",
        updated_at: "2026-04-06T00:00:00.000Z",
        workspace: {
          pinned_module_ids: ["geo-glass-harbor"]
        }
      },
      [
        {
          id: "geo-glass-harbor",
          type: "geography",
          title: "Glass Harbor",
          summary: "A floating port.",
          parent_id: null,
          tags: ["port"],
          references: [],
          constraints: [],
          status: "draft",
          content: "The harbor survives on mirrored docks.",
          updated_at: "2026-04-06T02:00:00.000Z",
          source: {
            kind: "user",
            created_at: "2026-04-06T00:00:00.000Z"
          }
        },
        {
          id: "rule-storm-oath",
          type: "rule",
          title: "Storm Oath",
          summary: "No ruler speaks during lightning.",
          parent_id: null,
          tags: [],
          references: [],
          constraints: [],
          status: "stable",
          content: "Silence marks legitimacy.",
          updated_at: "2026-04-06T03:00:00.000Z",
          source: {
            kind: "user",
            created_at: "2026-04-06T00:00:00.000Z"
          }
        }
      ],
      [
        {
          severity: "warning",
          code: "semantic_gap",
          module_id: "rule-storm-oath",
          message: "The oath has no enforcement body."
        }
      ]
    );

    expect(snapshot.pinned_modules.map((module) => module.id)).toEqual([
      "geo-glass-harbor"
    ]);
    expect(snapshot.recent_modules.map((module) => module.id)).toEqual([
      "rule-storm-oath",
      "geo-glass-harbor"
    ]);
    expect(snapshot.collections).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ id: "type-rule", count: 1 }),
        expect.objectContaining({ id: "type-geography", count: 1 })
      ])
    );
  });
});
