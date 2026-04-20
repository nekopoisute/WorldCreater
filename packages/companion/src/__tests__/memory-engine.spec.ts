import { describe, expect, it } from "vitest";
import { PersistentMemoryEngine } from "../memory-engine";

const engine = new PersistentMemoryEngine();

describe("PersistentMemoryEngine", () => {
  it("keeps the old query interface while delegating to cognition retrieval", () => {
    const memories = [
      {
        id: "memory-1",
        character_id: "lin-warden",
        kind: "persona" as const,
        source: "character-sheet:history",
        title: "History",
        text: "Lin survived a purge and hid evidence in the shrine archive.",
        tags: ["purge", "shrine", "archive", "origin"],
        created_at: "2026-04-18T00:00:00.000Z",
        updated_at: "2026-04-18T00:00:00.000Z"
      },
      {
        id: "memory-2",
        character_id: "lin-warden",
        kind: "diary" as const,
        session_id: "session-1",
        source: "session-diary",
        title: "Dialogue Turn",
        text: "User said: the archive may reveal her origin.",
        tags: ["archive", "origin", "belonging"],
        created_at: "2026-04-18T00:00:00.000Z",
        updated_at: "2026-04-18T00:00:00.000Z"
      }
    ];

    const hits = engine.query({
      memories,
      query: {
        text: "去档案馆追查她的身世和归属",
        tags: ["origin"],
        session_id: "session-1",
        limit: 5
      }
    });
    const trace = engine.trace({
      memories,
      query: {
        text: "去档案馆追查她的身世和归属",
        tags: ["origin"],
        session_id: "session-1",
        limit: 5
      }
    });

    expect(hits.length).toBeGreaterThan(0);
    expect(hits[0]?.stage).toBe("rerank");
    expect(hits[0]?.reasons.some((reason) => reason.includes("association") || reason === "scope-match")).toBe(true);
    expect(trace.plan.expanded_tags).toContain("archive");
  });
});
