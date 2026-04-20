import {
  createEmptyDimensionSuggestionResult,
  createEmptyAiSuggestionResult,
  type ProviderAdapter
} from "../contracts";

export const fakeAdapter: ProviderAdapter = {
  async completeModule({ module }) {
    return {
      ...createEmptyAiSuggestionResult(),
      fieldSuggestions: [
        {
          field: "summary",
          value: `A silence law that preserves the authority of storms around ${module.title}.`,
          reason: "The module lacks a concise summary."
        }
      ]
    };
  },
  async deriveModules({ module }) {
    return {
      ...createEmptyAiSuggestionResult(),
      derivedDrafts: [
        {
          type: "derived-faction",
          title: `Wardens of ${module.title}`,
          summary: "Ceremonial enforcers who preserve the ritual order."
        }
      ]
    };
  },
  async reviewProject() {
    return {
      issues: []
    };
  },
  async coWriteDimension({ mode, target_id, record }) {
    if (mode === "structure-field") {
      return {
        ...createEmptyDimensionSuggestionResult(),
        structure_suggestions: [
          {
            field_id: target_id === "thesis" ? "thesis" : "current_conclusion",
            value: `围绕 ${record.title} 的制度叙事仍在被少数人解释与维护。`,
            reason: "当前结构字段为空，需要一个可继续打磨的起点。"
          }
        ]
      };
    }

    if (mode === "essay-section") {
      return {
        ...createEmptyDimensionSuggestionResult(),
        essay_suggestions: [
          {
            section_id: target_id === "definition" ? "definition" : "operation",
            content: `${record.title} 的定义需要落到可观察的制度、仪式与场景行为中。`,
            reason: "为空白章节提供一段可编辑的首稿。"
          }
        ]
      };
    }

    if (mode === "evidence") {
      return {
        ...createEmptyDimensionSuggestionResult(),
        evidence_suggestions: [
          {
            entity_id: `${record.dimension_id}-anchor`,
            entity_kind: "rule",
            group_id: "direct",
            reason: "Adds one concrete anchor the workbench can adopt."
          }
        ]
      };
    }

    if (mode === "custom-section") {
      return {
        ...createEmptyDimensionSuggestionResult(),
        section_suggestions: [
          {
            section_id: target_id ?? "unknown",
            content: `${record.title} 的自定义章节内容起草。此处可展开描述该维度的某一具体方面。`,
            reason: "为空白自定义章节提供起草建议。"
          }
        ]
      };
    }

    return createEmptyDimensionSuggestionResult();
  },
  async generateDimensionSection(input) {
    return {
      ...createEmptyDimensionSuggestionResult(),
      section_suggestions: [
        {
          section_id: input.target_section.id,
          content:
            input.target_section.body.trim().length > 0
              ? `${input.target_section.body}\n\n补充说明：这段内容已结合维度摘要、兄弟版面与证据进行了整理。`
              : `${input.target_section.title}：根据当前维度摘要、兄弟版面与证据整理出的首稿。`,
          reason: "Fake adapter section generation"
        }
      ]
    };
  }
};
