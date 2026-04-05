export type ProjectSummary = {
  id: string;
  title: string;
  summary: string;
  updated_at: string;
};

export type ApiClient = {
  listProjects(): Promise<ProjectSummary[]>;
  createProject(input: {
    title: string;
    summary: string;
    default_language: string;
  }): Promise<ProjectSummary>;
  listModules(projectId: string): Promise<WorldModuleRecord[]>;
  saveModule(projectId: string, module: WorldModuleRecord): Promise<void>;
  reviewProject(projectId: string): Promise<ValidationIssue[]>;
  completeModule(projectId: string, moduleId: string): Promise<AiSuggestionResult>;
  deriveModule(projectId: string, moduleId: string): Promise<AiSuggestionResult>;
};

export type WorldModuleRecord = {
  id: string;
  type: string;
  title: string;
  summary: string;
  parent_id: string | null;
  tags: string[];
  references: string[];
  constraints: string[];
  status: "draft" | "stable" | "conflicted";
  content: string;
  source: {
    kind: string;
    created_at: string;
  };
};

export type ValidationIssue = {
  severity: "error" | "warning" | "suggestion";
  code: string;
  module_id: string;
  field?: string;
  message: string;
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
  type: string;
  title: string;
  summary: string;
};

export type AiSuggestionResult = {
  fieldSuggestions: FieldSuggestion[];
  contentSuggestions: ContentSuggestion[];
  referenceSuggestions: ReferenceSuggestion[];
  derivedDrafts: DerivedDraft[];
};

export function createApiClient(baseUrl = "http://127.0.0.1:3001"): ApiClient {
  return {
    async listProjects() {
      const response = await fetch(`${baseUrl}/api/projects`);
      return response.json();
    },
    async createProject(input) {
      const response = await fetch(`${baseUrl}/api/projects`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify(input)
      });

      return response.json();
    },
    async listModules(projectId) {
      const response = await fetch(`${baseUrl}/api/projects/${projectId}/modules`);
      return response.json();
    },
    async saveModule(projectId, module) {
      await fetch(`${baseUrl}/api/projects/${projectId}/modules`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify(module)
      });
    },
    async reviewProject(projectId) {
      const response = await fetch(`${baseUrl}/api/projects/${projectId}/review`, {
        method: "POST"
      });
      return response.json();
    },
    async completeModule(projectId, moduleId) {
      const response = await fetch(
        `${baseUrl}/api/projects/${projectId}/ai/complete/${moduleId}`,
        {
          method: "POST"
        }
      );
      return response.json();
    },
    async deriveModule(projectId, moduleId) {
      const response = await fetch(
        `${baseUrl}/api/projects/${projectId}/ai/derive/${moduleId}`,
        {
          method: "POST"
        }
      );
      return response.json();
    }
  };
}
