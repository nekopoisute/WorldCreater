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
    }
  };
}
