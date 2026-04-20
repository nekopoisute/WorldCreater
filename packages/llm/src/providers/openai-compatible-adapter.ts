import {
  createEmptyDimensionSuggestionResult,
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
    },
    async coWriteDimension({ record, mode, target_id, prompt }) {
      const parsed = await runJsonPrompt([
        {
          role: "system",
          content:
            "你是一个世界观维度共写助手。根据用户提供的维度记录和目标字段，返回 JSON 格式的建议。" +
            "返回的 JSON 必须严格使用以下四个顶层 key：" +
            "structure_suggestions（结构建议数组）、essay_suggestions（论述建议数组）、" +
            "evidence_suggestions（证据建议数组）、section_suggestions（章节建议数组）。" +
            "每个建议对象包含 field（目标字段名）和 value（建议内容字符串）。" +
            "只填充与 mode 对应的数组，其余保持空数组。不要修改原始记录内容。"
        },
        {
          role: "user",
          content: JSON.stringify({ record, mode, target_id, prompt })
        }
      ]);

      const result = createEmptyDimensionSuggestionResult();

      if (mode === "structure-field") {
        result.structure_suggestions = normalizeStructureSuggestions(parsed, target_id);
      } else if (mode === "essay-section") {
        result.essay_suggestions = normalizeEssaySuggestions(parsed, target_id);
      } else if (mode === "evidence") {
        result.evidence_suggestions = normalizeEvidenceSuggestions(parsed);
      } else if (mode === "custom-section") {
        const raw = extractSuggestions(parsed, "section_suggestions", target_id ?? "");
        result.section_suggestions = raw.map((s) => ({
          section_id: s.field,
          content: s.value,
          reason: "AI 生成"
        }));
      }

      return result;
    },
    async generateDimensionSection(input) {
      const parsed = await runJsonPrompt([
        {
          role: "system",
          content:
            "你是世界观维度写作助手。当前任务是只为一个子版面生成可直接采纳的修订稿。" +
            "若正文为空，则根据标题、维度摘要、同级版面、证据与引用起草首稿。" +
            "若正文非空，则允许大幅重写，但必须保留用户原文中的核心信息、立场和事实关系。" +
            "避免和兄弟版面重复，优先吸收证据与引用中的具体信息。" +
            "不要生成其他版面的内容。输出必须是严格 JSON，顶层只能有 section_suggestions。" +
            "section_suggestions 必须是长度为 1 的数组，元素包含 section_id、content、reason。"
        },
        {
          role: "user",
          content: JSON.stringify(input)
        }
      ]);

      return {
        ...createEmptyDimensionSuggestionResult(),
        section_suggestions: normalizeSectionSuggestions(parsed, input.target_section.id)
      };
    }
  };
}

/** Extract {field, value} suggestion items from LLM response, regardless of key naming. */
function extractSuggestions(
  parsed: Record<string, unknown>,
  expectedKey: string,
  targetId: string
): Array<{ field: string; value: string }> {
  // Try the expected key first
  const direct = parsed[expectedKey];
  if (Array.isArray(direct) && direct.length > 0) {
    return normalizeSuggestionArray(direct, targetId);
  }

  // Scan all keys for arrays or objects that look like suggestions
  for (const [, val] of Object.entries(parsed)) {
    if (Array.isArray(val) && val.length > 0 && typeof val[0] === "object") {
      return normalizeSuggestionArray(val, targetId);
    }
    if (typeof val === "object" && val !== null && !Array.isArray(val)) {
      const obj = val as Record<string, unknown>;
      // Check for nested stages/suggestions arrays
      if (Array.isArray(obj.stages)) {
        return obj.stages.map((s: Record<string, unknown>) => ({
          field: targetId,
          value: String(s.suggestion ?? s.value ?? s.content ?? "")
        })).filter((s: { value: string }) => s.value.length > 0);
      }
      if (Array.isArray(obj.suggestions)) {
        return normalizeSuggestionArray(obj.suggestions, targetId);
      }
    }
  }

  return [];
}

function normalizeStructureSuggestions(
  parsed: Record<string, unknown>,
  targetId?: string
): any[] {
  const raw = extractSuggestions(parsed, "structure_suggestions", targetId ?? "");
  return raw.map((item) => ({
    field_id: item.field as
      | "thesis"
      | "current_conclusion"
      | "preconditions"
      | "carriers"
      | "main_tensions"
      | "failure_effects"
      | "affects"
      | "depends_on"
      | "open_points",
    value: item.value,
    reason: "AI 生成"
  }));
}

function normalizeEssaySuggestions(
  parsed: Record<string, unknown>,
  targetId?: string
): any[] {
  const raw = extractSuggestions(parsed, "essay_suggestions", targetId ?? "");
  return raw.map((item) => ({
    section_id: item.field as
      | "definition"
      | "operation"
      | "exceptions"
      | "typical_scenes"
      | "misreading"
      | "narrative_value",
    content: item.value,
    reason: "AI 生成"
  }));
}

function normalizeEvidenceSuggestions(parsed: Record<string, unknown>): any[] {
  const suggestions = parsed.evidence_suggestions;
  if (!Array.isArray(suggestions)) {
    return [];
  }

  return suggestions
    .map((item) => {
      if (typeof item !== "object" || item === null) {
        return null;
      }
      const obj = item as Record<string, unknown>;
      if (
        typeof obj.entity_id !== "string" ||
        typeof obj.entity_kind !== "string" ||
        typeof obj.group_id !== "string"
      ) {
        return null;
      }
      return {
        entity_id: obj.entity_id,
        entity_kind: obj.entity_kind as
          | "character"
          | "region"
          | "faction"
          | "event"
          | "rule"
          | "character-skill"
          | "ai-skill",
        group_id: obj.group_id as "direct" | "indirect" | "exception",
        reason: typeof obj.reason === "string" && obj.reason.trim().length > 0 ? obj.reason : "AI 生成"
      };
    })
    .filter(
      (
        item
      ): item is {
        entity_id: string;
        entity_kind:
          | "character"
          | "region"
          | "faction"
          | "event"
          | "rule"
          | "character-skill"
          | "ai-skill";
        group_id: "direct" | "indirect" | "exception";
        reason: string;
      } => item !== null
    );
}

function normalizeSectionSuggestions(
  parsed: Record<string, unknown>,
  targetSectionId: string
): Array<{ section_id: string; content: string; reason: string }> {
  const suggestions = parsed.section_suggestions;
  if (!Array.isArray(suggestions)) {
    return [];
  }

  return suggestions
    .map((item) => {
      if (typeof item !== "object" || item === null) {
        return null;
      }
      const obj = item as Record<string, unknown>;
      const content = typeof obj.content === "string" ? obj.content.trim() : "";
      if (!content) {
        return null;
      }
      return {
        section_id:
          typeof obj.section_id === "string" && obj.section_id.length > 0
            ? obj.section_id
            : targetSectionId,
        content,
        reason:
          typeof obj.reason === "string" && obj.reason.trim().length > 0
            ? obj.reason
            : "AI 生成"
      };
    })
    .filter(
      (
        item
      ): item is { section_id: string; content: string; reason: string } => item !== null
    );
}

function normalizeSuggestionArray(
  arr: unknown[],
  targetId: string
): Array<{ field: string; value: string }> {
  return arr
    .map((item) => {
      if (typeof item === "string") return { field: targetId, value: item };
      if (typeof item === "object" && item !== null) {
        const obj = item as Record<string, unknown>;
        const value = String(obj.value ?? obj.suggestion ?? obj.content ?? obj.text ?? "");
        const field = String(obj.field ?? obj.target_field ?? targetId);
        return { field, value };
      }
      return null;
    })
    .filter((s): s is { field: string; value: string } => s !== null && s.value.length > 0);
}
