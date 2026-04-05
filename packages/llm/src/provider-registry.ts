import type {
  AiSuggestionResult,
  ProviderAdapter,
  ProviderInput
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
    }
  };
}
