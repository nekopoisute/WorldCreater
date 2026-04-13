import type { WorldModule } from "@world/domain";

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

export type ProviderAdapter = {
  completeModule(input: ProviderInput): Promise<AiSuggestionResult>;
  deriveModules(input: ProviderInput): Promise<AiSuggestionResult>;
  reviewProject(input: ProjectReviewInput): Promise<ReviewResult>;
};

export function createEmptyAiSuggestionResult(): AiSuggestionResult {
  return {
    fieldSuggestions: [],
    contentSuggestions: [],
    referenceSuggestions: [],
    derivedDrafts: []
  };
}
