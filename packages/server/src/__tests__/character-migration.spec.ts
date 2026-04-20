import { describe, expect, it } from "vitest";
import { migrateCharacterCard } from "../character-migration";

describe("character migration", () => {
  it("converts legacy character cards and keeps the character name", () => {
    const migrated = migrateCharacterCard({
      id: "legacy-lin",
      type: "character",
      title: "Legacy Lin",
      summary: "Old card",
      tags: [],
      status: "draft",
      fields: {
        basics: {
          name: "Lin Warden"
        }
      },
      references: [],
      updated_at: "2026-04-07T00:00:00.000Z",
      source: {
        kind: "user",
        created_at: "2026-04-07T00:00:00.000Z"
      }
    });

    expect(migrated.name).toBe("Lin Warden");
    expect(migrated.summary).toBe("Old card");
  });
});
