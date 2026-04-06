import { describe, expect, it } from "vitest";
import {
  appSettingsSchema,
  moduleSchema,
  projectManifestSchema
} from "../schemas";

describe("domain schemas", () => {
  it("parses project manifests with workspace metadata", () => {
    const parsed = projectManifestSchema.parse({
      id: "skyfall",
      title: "Skyfall",
      summary: "Storm-wrapped islands",
      default_language: "zh-CN",
      schema_version: 1,
      created_at: "2026-04-06T00:00:00.000Z",
      updated_at: "2026-04-06T00:00:00.000Z",
      workspace: {
        pinned_module_ids: ["rule-storm-oath"]
      }
    });

    expect(parsed.workspace.pinned_module_ids).toEqual(["rule-storm-oath"]);
  });

  it("requires module updated_at timestamps", () => {
    expect(() =>
      moduleSchema.parse({
        id: "rule-storm-oath",
        type: "rule",
        title: "Storm Oath",
        summary: "",
        parent_id: null,
        tags: [],
        references: [],
        constraints: [],
        status: "draft",
        content: "Silence during lightning.",
        source: {
          kind: "user",
          created_at: "2026-04-06T00:00:00.000Z"
        }
      })
    ).toThrow();
  });

  it("parses app settings for the OpenAI-compatible provider", () => {
    const parsed = appSettingsSchema.parse({
      provider: "openai-compatible",
      baseUrl: "https://gateway.example/v1",
      model: "deepseek-chat",
      apiKey: "secret",
      preset: "crazyrouter",
      updated_at: "2026-04-06T00:00:00.000Z"
    });

    expect(parsed.provider).toBe("openai-compatible");
  });
});
