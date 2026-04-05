import { describe, expect, it } from "vitest";
import { moduleSchema, projectManifestSchema, type WorldModule } from "../index";

describe("projectManifestSchema", () => {
  it("parses a valid project manifest and exposes title", () => {
    const manifest = projectManifestSchema.parse({
      id: "proj-skyfall",
      title: "Skyfall",
      summary: "A windswept archipelago ruled by ritual law.",
      default_language: "zh-CN",
      schema_version: 1,
      created_at: "2026-04-05T00:00:00.000Z",
      updated_at: "2026-04-05T00:00:00.000Z"
    });

    expect(manifest.title).toBe("Skyfall");
  });

  it("parses a valid civilization module and keeps module type", () => {
    const module = moduleSchema.parse({
      id: "civ-cloudcourt",
      type: "civilization",
      title: "Cloud Court",
      summary: "A ritual monarchy living above permanent storms.",
      parent_id: null,
      tags: ["ritual", "storm"],
      references: ["rule-storm-oath"],
      constraints: ["Must obey the Storm Oath"],
      status: "draft",
      content: "The Cloud Court trades weather predictions for tribute.",
      source: { kind: "user", created_at: "2026-04-05T00:00:00.000Z" }
    } satisfies WorldModule);

    expect(module.type).toBe("civilization");
  });

  it("rejects unknown module type character with enum validation error", () => {
    const parsed = moduleSchema.safeParse({
      id: "m-1",
      type: "character",
      title: "Bad Type",
      summary: "Should fail.",
      parent_id: null,
      tags: [],
      references: [],
      constraints: [],
      status: "draft",
      content: "Invalid.",
      source: { kind: "user", created_at: "2026-04-05T00:00:00.000Z" }
    });

    expect(parsed.success).toBe(false);
    if (parsed.success) {
      return;
    }
    expect(parsed.error.issues[0]?.path).toEqual(["type"]);
    expect(parsed.error.issues[0]?.code).toBe("invalid_enum_value");
  });
});
