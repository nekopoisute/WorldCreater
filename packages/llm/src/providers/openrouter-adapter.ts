import type { ProviderAdapter } from "../contracts";

export const openrouterAdapter: ProviderAdapter = {
  async completeModule() {
    throw new Error("OpenRouter adapter not configured yet.");
  },
  async deriveModules() {
    throw new Error("OpenRouter adapter not configured yet.");
  },
  async reviewProject() {
    throw new Error("OpenRouter adapter not configured yet.");
  },
  async coWriteDimension() {
    throw new Error("OpenRouter adapter not configured yet.");
  },
  async generateDimensionSection() {
    throw new Error("OpenRouter adapter not configured yet.");
  }
};
