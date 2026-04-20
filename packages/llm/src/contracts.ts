import type {
  DimensionRecord,
  DimensionSuggestionWorkspace,
  WorldModule
} from "@world/domain";

export type ModuleDescriptor = Pick<
  WorldModule,
  "id" | "type" | "title" | "summary" | "content" | "references" | "parent_id" | "status"
>;

export type ProjectDescriptor = {
  id: string;
  title: string;
  summary: string;
};

export type FieldSuggestion = {
  field: string;
  value: string;
  reason: string;
};

export type ContentSuggestion = {
  content: string;
  reason: string;
};

export type ReferenceSuggestion = {
  target_id: string;
  reason: string;
};

export type DerivedDraft = {
  type: WorldModule["type"];
  title: string;
  summary: string;
};

export type AiSuggestionResult = {
  fieldSuggestions: FieldSuggestion[];
  contentSuggestions: ContentSuggestion[];
  referenceSuggestions: ReferenceSuggestion[];
  derivedDrafts: DerivedDraft[];
};

export type ProviderInput = {
  module: ModuleDescriptor;
};

export type ProjectReviewInput = {
  project: ProjectDescriptor;
  modules: ModuleDescriptor[];
};

export type ReviewIssue = {
  severity: "warning" | "suggestion";
  code: string;
  module_id: string;
  message: string;
};

export type ReviewResult = {
  issues: ReviewIssue[];
};

export type DimensionCoWritingMode =
  | "structure-field"
  | "essay-section"
  | "evidence"
  | "review"
  | "custom-section";

export type DimensionCoWritingInput = {
  record: DimensionRecord;
  mode: DimensionCoWritingMode;
  target_id?: string;
  prompt: string;
};

export type DimensionSuggestionResult = Pick<
  DimensionSuggestionWorkspace,
  "structure_suggestions" | "essay_suggestions" | "evidence_suggestions" | "section_suggestions"
>;

export type DimensionSectionGenerationInput = {
  world: {
    id: string;
    title: string;
    summary?: string;
  };
  dimension: {
    id: DimensionRecord["dimension_id"];
    title: string;
    summary: string;
  };
  target_section: {
    id: string;
    title: string;
    body: string;
    pinned: boolean;
  };
  sibling_sections: Array<{
    id: string;
    title: string;
    body_excerpt: string;
  }>;
  evidence: Array<{
    entity_id: string;
    entity_kind: string;
    group_id: "direct" | "indirect" | "exception";
    title?: string;
    summary?: string;
    reason: string;
  }>;
  user_prompt: string;
};

export type ProviderAdapter = {
  completeModule(input: ProviderInput): Promise<AiSuggestionResult>;
  deriveModules(input: ProviderInput): Promise<AiSuggestionResult>;
  reviewProject(input: ProjectReviewInput): Promise<ReviewResult>;
  coWriteDimension(
    input: DimensionCoWritingInput
  ): Promise<DimensionSuggestionResult>;
  generateDimensionSection(
    input: DimensionSectionGenerationInput
  ): Promise<DimensionSuggestionResult>;
};

export function createEmptyAiSuggestionResult(): AiSuggestionResult {
  return {
    fieldSuggestions: [],
    contentSuggestions: [],
    referenceSuggestions: [],
    derivedDrafts: []
  };
}

export function createEmptyDimensionSuggestionResult(): DimensionSuggestionResult {
  return {
    structure_suggestions: [],
    essay_suggestions: [],
    evidence_suggestions: [],
    section_suggestions: []
  };
}
