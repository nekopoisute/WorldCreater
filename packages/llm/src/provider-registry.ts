import type {
  AiSuggestionResult,
  DimensionCoWritingInput,
  DimensionSectionGenerationInput,
  DimensionSuggestionResult,
  ProviderAdapter,
  ProjectReviewInput,
  ProviderInput,
  ReviewResult
} from "./contracts";

export type ProviderRegistry = {
  completeModule(
    provider: string,
    input: ProviderInput
  ): Promise<AiSuggestionResult>;
  deriveModules(
    provider: string,
    input: ProviderInput
  ): Promise<AiSuggestionResult>;
  reviewProject(
    provider: string,
    input: ProjectReviewInput
  ): Promise<ReviewResult>;
  coWriteDimension(
    provider: string,
    input: DimensionCoWritingInput
  ): Promise<DimensionSuggestionResult>;
  generateDimensionSection(
    provider: string,
    input: DimensionSectionGenerationInput
  ): Promise<DimensionSuggestionResult>;
};

export function createProviderRegistry(
  providers: Record<string, ProviderAdapter>
): ProviderRegistry {
  function getProvider(name: string): ProviderAdapter {
    const provider = providers[name];

    if (!provider) {
      throw new Error(`Unknown provider: ${name}`);
    }

    return provider;
  }

  return {
    completeModule(provider, input) {
      return getProvider(provider).completeModule(input);
    },
    deriveModules(provider, input) {
      return getProvider(provider).deriveModules(input);
    },
    reviewProject(provider, input) {
      return getProvider(provider).reviewProject(input);
    },
    coWriteDimension(provider, input) {
      return getProvider(provider).coWriteDimension(input);
    },
    generateDimensionSection(provider, input) {
      return getProvider(provider).generateDimensionSection(input);
    }
  };
}
