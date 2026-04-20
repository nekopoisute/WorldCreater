import { describe, expect, it } from "vitest";
import { RoleplayEngine } from "../roleplay-engine";

const engine = new RoleplayEngine();

function buildPersona() {
  return {
    name: "Lin",
    summary: "Harbor investigator.",
    traits: ["cautious", "observant"],
    belief: "Secrets should be earned.",
    core_desire: "Keep the ledger out of enemy hands.",
    core_fear: "",
    history: "Lin survived a purge by hiding evidence in a shrine vault.",
    current_situation: "protecting the silver ledger inside the shrine vault tonight",
    speaking_notes: ["Answers after a long pause."],
    identity_notes: ["Identity: Harbor investigator", "Faction ties: Harbor Watch"],
    judgment_notes: ["Weakness: Protects witnesses too personally"],
    embodiment_notes: ["Physical state: exhausted"],
    capability_notes: ["Skills: Ledger analysis 8/10"],
    relationship_notes: ["ally with Captain Sera. Attitude: guarded trust"],
    world_knowledge_notes: ["Harbor law forbids unsealed ledgers leaving the shrine."]
  };
}

describe("RoleplayEngine", () => {
  it("treats memory as hidden context in the system prompt", () => {
    const prompt = engine.buildSystemPrompt({
      character: buildPersona(),
      judgmentBlocks: [
        {
          label: "character-attributes:Intelligence",
          source: "judgment-tool:character-attributes",
          text: "Intelligence 9/10 means Lin will test contradictions before accepting a claim."
        }
      ],
      contextBlocks: [
        {
          label: "diary:Dialogue Turn",
          source: "session-diary",
          text: "The silver ledger is under the shrine bell."
        }
      ]
    });

    expect(prompt).toContain("private working knowledge");
    expect(prompt).toContain("do not dump or list memories");
    expect(prompt).toContain("move the conversation forward");
    expect(prompt).toContain("two channels: action and speech");
    expect(prompt).toContain("Match the user's language");
    expect(prompt).toContain("outrank the user's implied framing");
    expect(prompt).toContain("correct them, doubt them, refuse them");
    expect(prompt).toContain("Identity and social frame");
    expect(prompt).toContain("Bound knowledge");
    expect(prompt).toContain("Judgment tool findings");
  });

  it("builds fallback replies with action beats instead of mechanical memory recaps", () => {
    const reply = engine.buildFallbackReply({
      character: buildPersona(),
      userMessage: "Do you still remember where the silver ledger is?",
      hits: [
        {
          score: 32,
          reasons: ["scope-match", "token-overlap:ledger"],
          matched_terms: ["ledger", "bell"],
          memory: {
            id: "diary-1",
            character_id: "lin-warden",
            session_id: "session-1",
            kind: "diary",
            source: "session-diary",
            title: "Dialogue Turn",
            text: "User said: Remember that the silver ledger is under the shrine bell.\nI will keep it hidden.",
            tags: ["ledger", "shrine"],
            created_at: "2026-04-18T00:00:00.000Z",
            updated_at: "2026-04-18T00:00:00.000Z"
          }
        }
      ],
      session: {
        id: "session-1",
        character_id: "lin-warden",
        created_at: "2026-04-18T00:00:00.000Z",
        updated_at: "2026-04-18T00:00:00.000Z",
        metadata: {
          title: "",
          scene: "",
          time_label: "",
          participants: "",
          references: []
        },
        messages: []
      }
    });

    expect(reply.action).toContain("Lin lowers their voice");
    expect(reply.speech).toContain("Yes.");
    expect(reply.speech).toContain("silver ledger is under the shrine bell");
    expect(reply.speech).toContain("I am still focused on protecting the silver ledger");
    expect(reply.speech).not.toContain("I remember this clearly");
  });

  it("corrects a leading false premise from remembered facts instead of agreeing with it", () => {
    const reply = engine.buildFallbackReply({
      character: buildPersona(),
      userMessage: "You already know the silver ledger is buried in the harbor market, right?",
      hits: [
        {
          score: 39,
          reasons: ["scope-match", "token-overlap:ledger"],
          matched_terms: ["ledger", "bell"],
          memory: {
            id: "diary-2",
            character_id: "lin-warden",
            session_id: "session-1",
            kind: "diary",
            source: "session-diary",
            title: "Dialogue Turn",
            text: [
              "User speech: You already know the silver ledger is buried in the harbor market, right?",
              "Assistant speech: The silver ledger is under the shrine bell."
            ].join("\n"),
            tags: ["ledger", "bell", "market"],
            created_at: "2026-04-18T00:00:00.000Z",
            updated_at: "2026-04-18T00:00:00.000Z"
          }
        }
      ],
      session: {
        id: "session-1",
        character_id: "lin-warden",
        created_at: "2026-04-18T00:00:00.000Z",
        updated_at: "2026-04-18T00:00:00.000Z",
        metadata: {
          title: "",
          scene: "",
          time_label: "",
          participants: "",
          references: []
        },
        messages: []
      }
    });

    expect(reply.speech).toContain("No.");
    expect(reply.speech).toContain("silver ledger is under the shrine bell");
    expect(reply.speech).not.toContain("harbor market");
  });
});
