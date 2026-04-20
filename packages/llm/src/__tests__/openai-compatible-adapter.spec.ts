import { describe, expect, it, vi } from "vitest";
import { createOpenAiCompatibleAdapter } from "../providers/openai-compatible-adapter";

describe("openai-compatible adapter", () => {
  it("posts a dedicated section-generation request and returns normalized section suggestions", async () => {
    const fetchImpl = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        choices: [
          {
            message: {
              content: JSON.stringify({
                section_suggestions: [
                  {
                    section_id: "pinned-origin-myth-0",
                    content: "The public legend says the drowned oracle called the harbor out of the tide.",
                    reason: "Uses dimension summary, sibling sections, and evidence."
                  }
                ]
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

    const result = await adapter.generateDimensionSection({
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
      sibling_sections: [
        {
          id: "pinned-origin-myth-1",
          title: "起源真相",
          body_excerpt: "The council hides the real bargain."
        }
      ],
      evidence: [
        {
          entity_id: "rule-tide-oath",
          entity_kind: "rule",
          group_id: "direct",
          title: "潮誓",
          summary: "Ships recite the oracle's oath.",
          reason: "Matches harbor ritual."
        }
      ],
      user_prompt: ""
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
    expect(result.section_suggestions).toEqual([
      expect.objectContaining({ section_id: "pinned-origin-myth-0" })
    ]);
  });

  it("returns an empty section suggestion list when the provider omits section_suggestions", async () => {
    const fetchImpl = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        choices: [{ message: { content: JSON.stringify({ wrong_key: [] }) } }]
      })
    });

    const adapter = createOpenAiCompatibleAdapter({
      baseUrl: "https://gateway.example/v1",
      apiKey: "secret",
      model: "deepseek-chat",
      fetchImpl
    });

    const result = await adapter.generateDimensionSection({
      world: { id: "glass-harbor", title: "Glass Harbor" },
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

    expect(result.section_suggestions).toEqual([]);
  });
});
