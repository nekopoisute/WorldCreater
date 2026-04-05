import { describe, expect, it } from "vitest";
import { createProviderRegistry } from "../provider-registry";
import { fakeAdapter } from "../providers/fake-adapter";

describe("provider registry", () => {
  it("normalizes completion responses", async () => {
    const registry = createProviderRegistry({ fake: fakeAdapter });

    const response = await registry.completeModule("fake", {
      module: {
        id: "rule-storm-oath",
        type: "rule",
        title: "Storm Oath"
      }
    });

    expect(response.fieldSuggestions).toEqual([
      expect.objectContaining({ field: "summary" })
    ]);
  });

  it("normalizes derivation responses", async () => {
    const registry = createProviderRegistry({ fake: fakeAdapter });

    const response = await registry.deriveModules("fake", {
      module: {
        id: "rule-storm-oath",
        type: "rule",
        title: "Storm Oath"
      }
    });

    expect(response.derivedDrafts).toEqual([
      expect.objectContaining({ type: "derived-faction" })
    ]);
  });
});
