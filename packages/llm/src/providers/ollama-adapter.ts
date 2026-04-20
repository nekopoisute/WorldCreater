import type { ProviderAdapter } from "../contracts";

export const ollamaAdapter: ProviderAdapter = {
  async completeModule() {
    throw new Error("Ollama adapter not configured yet.");
  },
  async deriveModules() {
    throw new Error("Ollama adapter not configured yet.");
  },
  async reviewProject() {
    throw new Error("Ollama adapter not configured yet.");
  },
  async coWriteDimension() {
    throw new Error("Ollama adapter not configured yet.");
  },
  async generateDimensionSection() {
    throw new Error("Ollama adapter not configured yet.");
  }
};
