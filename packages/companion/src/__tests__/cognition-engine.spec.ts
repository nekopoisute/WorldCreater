import { describe, expect, it } from "vitest";
import { CognitionEngine } from "../cognition-engine";

const engine = new CognitionEngine();

function buildMemory(overrides: Partial<{
  id: string;
  session_id: string;
  kind: "persona" | "dialogue" | "diary";
  source: string;
  title: string;
  text: string;
  tags: string[];
}> = {}) {
  return {
    id: overrides.id ?? "memory-1",
    character_id: "lin-warden",
    ...(overrides.session_id ? { session_id: overrides.session_id } : {}),
    kind: overrides.kind ?? "persona",
    source: overrides.source ?? "character-sheet:summary",
    title: overrides.title ?? "Summary",
    text: overrides.text ?? "Lin protects the silver ledger in a shrine vault.",
    tags: overrides.tags ?? ["ledger", "shrine", "vault"],
    created_at: "2026-04-18T00:00:00.000Z",
    updated_at: "2026-04-18T00:00:00.000Z"
  };
}

describe("CognitionEngine", () => {
  it("builds a layered recall trace with segments and expanded tags", () => {
    const result = engine.retrieve({
      memories: [
        buildMemory(),
        buildMemory({
          id: "memory-2",
          title: "Bloodline Secret",
          text: "Lin hides clues about her bloodline and lost clan in the harbor archive.",
          tags: ["bloodline", "clan", "archive", "origin"]
        }),
        buildMemory({
          id: "memory-3",
          title: "Belonging",
          text: "The archive may reveal where Lin truly belongs.",
          tags: ["origin", "belonging", "archive"]
        })
      ],
      query: {
        text: "我想追查种族身世的谜团，找到自己的归属",
        tags: ["origin"],
        limit: 5
      }
    });

    expect(result.trace.plan.segments.length).toBeGreaterThan(0);
    expect(result.trace.plan.core_tags).toContain("origin");
    expect(result.trace.plan.expanded_tags).toEqual(
      expect.arrayContaining(["archive", "belonging"])
    );
    expect(result.trace.stages.find((stage) => stage.stage === "association")?.hits).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          memory: expect.objectContaining({ id: "memory-3" }),
          reasons: expect.arrayContaining([expect.stringContaining("association-tag")])
        })
      ])
    );
  });

  it("applies rerank priors like scope-match and persona-anchor", () => {
    const result = engine.retrieve({
      memories: [
        buildMemory({
          id: "persona-1",
          kind: "persona",
          title: "Current Situation",
          text: "Lin is guarding the ledger under the shrine bell.",
          tags: ["ledger", "shrine"]
        }),
        buildMemory({
          id: "diary-1",
          session_id: "session-1",
          kind: "diary",
          source: "session-diary",
          title: "Dialogue Turn",
          text: "User said: the ledger is under the shrine bell.",
          tags: ["ledger", "bell"]
        })
      ],
      query: {
        text: "还记得账本在钟下面吗",
        tags: ["ledger"],
        session_id: "session-1",
        limit: 5
      }
    });

    expect(result.hits[0]?.reasons).toEqual(
      expect.arrayContaining(["scope-match", "diary-recall"])
    );
    expect(result.hits.some((hit) => hit.reasons.includes("persona-anchor"))).toBe(true);
    expect(result.hits[0]?.stage).toBe("rerank");
  });
});
