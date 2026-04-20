import { describe, expect, it } from "vitest";
import { ReactiveNarrativeEngine } from "../reactive-narrative-engine";

describe("ReactiveNarrativeEngine", () => {
  it("builds retrieval, chain, audit, director, and momentum traces from atoms and edges", () => {
    const engine = new ReactiveNarrativeEngine();
    const trace = engine.analyze({
      query_text: "I offer one coin to hunt the dragon in the mountain range.",
      query_tags: ["dragon", "coin", "mountain"],
      atoms: [
        {
          id: "character",
          world_id: "world-1",
          scope: "objective",
          kind: "entity",
          entity_type: "character",
          title: "Rook",
          canonical_text: "Rook is a dragon-blood mercenary.",
          surface_text: "Dragon-blood mercenary.",
          affordance_text: "Rook can negotiate or threaten over dangerous work.",
          tags: ["rook", "mercenary"],
          semantic_tags: ["dragon", "mercenary"],
          affordance_tags: ["negotiate", "threaten"],
          source_refs: ["character:rook"],
          confidence: 1
        },
        {
          id: "desire",
          world_id: "world-1",
          scope: "subjective",
          kind: "goal",
          title: "Rook wants gold",
          canonical_text: "Rook values rich contracts and dangerous glory.",
          surface_text: "Wants rich contracts.",
          affordance_text: "Low offers should trigger contempt or a counteroffer.",
          tags: ["gold", "contract"],
          semantic_tags: ["desire", "wealth"],
          affordance_tags: ["counteroffer", "refuse"],
          source_refs: ["character:rook:desire"],
          confidence: 0.9
        },
        {
          id: "mountain",
          world_id: "world-1",
          scope: "objective",
          kind: "fact",
          entity_type: "location",
          title: "Dragonspine Range",
          canonical_text: "The Dragonspine Range is where adult dragons lair.",
          surface_text: "Dragon mountain range.",
          affordance_text: "This place can launch an expedition or treasure hunt.",
          tags: ["mountain", "dragon"],
          semantic_tags: ["range", "lair"],
          affordance_tags: ["expedition", "travel"],
          source_refs: ["card:dragonspine"],
          confidence: 0.88
        },
        {
          id: "law",
          world_id: "world-1",
          scope: "objective",
          kind: "rule",
          entity_type: "rule",
          title: "Hunter custom",
          canonical_text: "Dragon hunts are deadly and never taken for a single coin.",
          surface_text: "Deadly hunt custom.",
          affordance_text: "Bad offers should trigger refusal or renegotiation.",
          tags: ["dragon", "coin"],
          semantic_tags: ["deadly", "custom"],
          affordance_tags: ["refuse", "counteroffer"],
          source_refs: ["rule:dragon-hunt"],
          confidence: 0.92
        },
        {
          id: "lead",
          world_id: "world-1",
          scope: "narrative",
          kind: "affordance",
          title: "Expedition lead",
          canonical_text: "A dragon mention can branch into routes, treasure, and preparations.",
          surface_text: "Dragon expedition lead.",
          affordance_text: "Push toward a route, treasure rumor, or expedition plan.",
          tags: ["dragon", "treasure"],
          semantic_tags: ["lead", "expedition"],
          affordance_tags: ["route", "treasure", "plan"],
          source_refs: ["lead:dragon"],
          confidence: 0.82
        }
      ],
      edges: [
        {
          id: "desire-to-lead",
          from_atom_id: "desire",
          to_atom_id: "lead",
          relation: "can_lead_to",
          weight: 0.8,
          directional: true
        },
        {
          id: "mountain-to-lead",
          from_atom_id: "mountain",
          to_atom_id: "lead",
          relation: "can_lead_to",
          weight: 0.75,
          directional: true
        },
        {
          id: "law-to-desire",
          from_atom_id: "law",
          to_atom_id: "desire",
          relation: "suggests",
          weight: 0.72,
          directional: true
        }
      ],
      scene_state: {
        scene_id: "scene-1",
        world_id: "world-1",
        location_atom_ids: ["mountain"],
        participant_ids: ["character"],
        visible_atom_ids: ["mountain", "law"],
        active_goal_ids: ["desire"],
        active_tension_ids: [],
        recent_event_ids: [],
        turn_index: 3,
        pressure: {
          danger: 0.4,
          urgency: 0.1,
          hostility: 0.2,
          uncertainty: 0.1
        }
      },
      character_state: {
        character_id: "rook",
        known_atom_ids: ["character", "desire", "mountain", "law"],
        belief_atom_ids: [],
        active_goal_ids: ["desire"],
        active_fear_ids: [],
        relationship_bias: {},
        curiosity: 0.5,
        aggression: 0.55,
        greed: 0.7,
        caution: 0.35
      }
    });

    expect(trace.graph_summary.atom_count).toBe(5);
    expect(trace.retrieval.objective_hits.length).toBeGreaterThan(0);
    expect(trace.chains.active_chains.length).toBeGreaterThan(0);
    expect(trace.audit.judgment_vector.willingness).toBeGreaterThan(0);
    expect(["pass", "mixed", "fail"]).toContain(trace.audit.outcome_gate);
    expect(trace.director.candidate_beats.length).toBeGreaterThan(0);
    expect(trace.director.scene_thesis.length).toBeGreaterThan(0);
    expect(["ongoing", "closing", "ended"]).toContain(trace.director.story_status);
    expect(Array.isArray(trace.director.termination_signals)).toBe(true);
    expect(trace.momentum.candidates.length).toBeGreaterThan(0);
    expect(engine.buildPromptBlocks(trace)).toHaveLength(4);
  });
});
