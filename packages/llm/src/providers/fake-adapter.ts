import {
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
  }
};
