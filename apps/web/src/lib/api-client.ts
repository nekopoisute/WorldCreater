export type ProjectSummary = {
  id: string;
  title: string;
  summary: string;
  updated_at: string;
};

export type AppSettingsInput = {
  provider: "fake" | "openai-compatible";
  baseUrl: string;
  model: string;
  apiKey: string;
  preset: "custom" | "crazyrouter";
};

export type AppSettingsRecord = AppSettingsInput & {
  updated_at: string;
};

export type ProjectHomePayload = {
  project: ProjectSummary & { default_language?: string };
  recent_modules: WorldModuleRecord[];
  pinned_modules: WorldModuleRecord[];
  collections: Array<{ id: string; label: string; count: number }>;
  issues: ValidationIssue[];
};

export type ApiClient = {
  listProjects(): Promise<ProjectSummary[]>;
  createProject(input: {
    title: string;
    summary: string;
    default_language: string;
  }): Promise<ProjectSummary>;
  getProjectHome(projectId: string): Promise<ProjectHomePayload>;
  listModules(projectId: string): Promise<WorldModuleRecord[]>;
  getModule(projectId: string, moduleId: string): Promise<WorldModuleRecord>;
  saveModule(projectId: string, module: WorldModuleRecord): Promise<void>;
  getSettings(): Promise<AppSettingsRecord | null>;
  saveSettings(input: AppSettingsInput): Promise<AppSettingsRecord>;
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
  updated_at?: string;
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

async function readJson<T>(response: Response): Promise<T> {
  const payload = await response.json();

  if (!response.ok) {
    const message =
      typeof payload === "object" &&
      payload !== null &&
      "message" in payload &&
      typeof payload.message === "string"
        ? payload.message
        : `Request failed with status ${response.status}`;
    throw new Error(message);
  }

  return payload as T;
}

export function createApiClient(baseUrl = "http://127.0.0.1:3001"): ApiClient {
  return {
    async listProjects() {
      const response = await fetch(`${baseUrl}/api/projects`);
      return readJson<ProjectSummary[]>(response);
    },
    async createProject(input) {
      const response = await fetch(`${baseUrl}/api/projects`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify(input)
      });

      return readJson<ProjectSummary>(response);
    },
    async getProjectHome(projectId) {
      const response = await fetch(`${baseUrl}/api/projects/${projectId}/home`);
      return readJson<ProjectHomePayload>(response);
    },
    async listModules(projectId) {
      const response = await fetch(`${baseUrl}/api/projects/${projectId}/modules`);
      return readJson<WorldModuleRecord[]>(response);
    },
    async getModule(projectId, moduleId) {
      const modules = await this.listModules(projectId);
      const module = modules.find((entry) => entry.id === moduleId);

      if (!module) {
        throw new Error(`Module not found: ${moduleId}`);
      }

      return module;
    },
    async saveModule(projectId, module) {
      const response = await fetch(`${baseUrl}/api/projects/${projectId}/modules`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify(module)
      });
      await readJson<WorldModuleRecord>(response);
    },
    async getSettings() {
      const response = await fetch(`${baseUrl}/api/settings`);
      return readJson<AppSettingsRecord | null>(response);
    },
    async saveSettings(input) {
      const response = await fetch(`${baseUrl}/api/settings`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify(input)
      });
      return readJson<AppSettingsRecord>(response);
    },
    async reviewProject(projectId) {
      const response = await fetch(`${baseUrl}/api/projects/${projectId}/review`, {
        method: "POST"
      });
      return readJson<ValidationIssue[]>(response);
    },
    async completeModule(projectId, moduleId) {
      const response = await fetch(
        `${baseUrl}/api/projects/${projectId}/ai/complete/${moduleId}`,
        {
          method: "POST"
        }
      );
      return readJson<AiSuggestionResult>(response);
    },
    async deriveModule(projectId, moduleId) {
      const response = await fetch(
        `${baseUrl}/api/projects/${projectId}/ai/derive/${moduleId}`,
        {
          method: "POST"
        }
      );
      return readJson<AiSuggestionResult>(response);
    }
  };
}
