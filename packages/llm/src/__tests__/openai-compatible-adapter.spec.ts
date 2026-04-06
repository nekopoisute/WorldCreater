import { describe, expect, it, vi } from "vitest";
import { createOpenAiCompatibleAdapter } from "../providers/openai-compatible-adapter";

describe("openai-compatible adapter", () => {
  it("posts a normalized completion request and returns parsed suggestions", async () => {
    const fetchImpl = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        choices: [
          {
            message: {
              content: JSON.stringify({
                fieldSuggestions: [
                  {
                    field: "summary",
                    value: "A sacred silence law.",
                    reason: "The page lacks a concise summary."
                  }
                ],
                contentSuggestions: [],
                referenceSuggestions: [],
                derivedDrafts: []
              })
            }
          }
        ]
      })
    });

    const adapter = createOpenAiCompatibleAdapter({
      baseUrl: "https://gateway.example/v1",
      apiKey: "secret",
      model: "deepseek-chat",
      fetchImpl
    });

    const result = await adapter.completeModule({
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

    expect(fetchImpl).toHaveBeenCalledWith(
      "https://gateway.example/v1/chat/completions",
      expect.objectContaining({
        method: "POST",
        headers: expect.objectContaining({
          Authorization: "Bearer secret"
        })
      })
    );
    expect(result.fieldSuggestions[0].field).toBe("summary");
  });
});
