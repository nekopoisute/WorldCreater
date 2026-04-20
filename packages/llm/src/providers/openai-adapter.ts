import type { ProviderAdapter } from "../contracts";

export const openaiAdapter: ProviderAdapter = {
  async completeModule() {
    throw new Error("OpenAI adapter not configured yet.");
  },
  async deriveModules() {
    throw new Error("OpenAI adapter not configured yet.");
  },
  async reviewProject() {
    throw new Error("OpenAI adapter not configured yet.");
  },
  async coWriteDimension() {
    throw new Error("OpenAI adapter not configured yet.");
  },
  async generateDimensionSection() {
    throw new Error("OpenAI adapter not configured yet.");
  }
};
