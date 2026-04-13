import {
  createEmptyAiSuggestionResult,
  type ProviderAdapter
} from "../contracts";

type AdapterConfig = {
  baseUrl: string;
  apiKey: string;
  model: string;
  fetchImpl?: typeof fetch;
};

export function createOpenAiCompatibleAdapter({
  baseUrl,
  apiKey,
  model,
  fetchImpl = fetch
}: AdapterConfig): ProviderAdapter {
  async function runJsonPrompt(messages: Array<{ role: string; content: string }>) {
    const response = await fetchImpl(`${baseUrl.replace(/\/$/, "")}/chat/completions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`
      },
      body: JSON.stringify({
        model,
        response_format: { type: "json_object" },
        messages
      })
    });

    if (!response.ok) {
      throw new Error(`Provider request failed with status ${response.status}`);
    }

    const payload = await response.json();
    const content = payload.choices?.[0]?.message?.content ?? "{}";
    return JSON.parse(content) as Record<string, unknown>;
  }

  return {
    async completeModule({ module }) {
      const parsed = await runJsonPrompt([
        {
          role: "system",
          content: "Return JSON suggestions for worldbuilding page completion."
        },
        {
          role: "user",
          content: JSON.stringify(module)
        }
      ]);

      return {
        ...createEmptyAiSuggestionResult(),
        ...parsed
      };
    },
    async deriveModules({ module }) {
      const parsed = await runJsonPrompt([
        {
          role: "system",
          content: "Return JSON derived draft modules for the provided page."
        },
        {
          role: "user",
          content: JSON.stringify(module)
        }
      ]);

      return {
        ...createEmptyAiSuggestionResult(),
        ...parsed
      };
    },
    async reviewProject({ project, modules }) {
      const parsed = await runJsonPrompt([
        {
          role: "system",
          content: "Return JSON review issues for worldbuilding consistency."
        },
        {
          role: "user",
          content: JSON.stringify({ project, modules })
        }
      ]);

      return {
        issues: Array.isArray(parsed.issues) ? parsed.issues : []
      };
    }
  };
}
