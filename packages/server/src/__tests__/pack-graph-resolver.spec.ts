import { describe, expect, it } from "vitest";
import type {
  AiSkillEntity,
  CharacterProfile,
  PackGraphDocument,
  TimelineEntry,
  WorldCard
} from "@world/domain";
import { resolvePackGraph } from "../pack-graph-resolver";

function createCharacter(id: string): CharacterProfile {
  return {
    id,
    kind: "character",
    name: "Lin",
    summary: "",
    status: "draft",
    basics: {
      aliases: [],
      gender: "",
      age: "",
      identity: "",
      faction_ids: [],
      origin_region_id: null,
      race_or_type: ""
    },
    appearance: {
      description: "",
      body_shape: "",
      outfit: "",
      signature_items: [],
      habits: ""
    },
    personality: {
      traits: [],
      core_desire: "",
      core_fear: "",
      belief: "",
      weakness: "",
      core_conflict: ""
    },
    background: {
      history: "",
      key_events: [],
      trauma_or_turning_points: [],
      current_position_origin: ""
    },
    relationships: [],
    attributes: {
      strength: 1,
      constitution: 1,
      technique: 1,
      intelligence: 1,
      faith: 1,
      charisma: 1
    },
    current_state: {
      physical_state: "",
      mental_state: "",
      disability_or_abnormality: "",
      current_situation: ""
    },
    resources: {
      wealth: ""
    },
    vitals: {
      hp_current: 1,
      hp_max: 1,
      mp_current: 0,
      mp_max: 0
    },
    skills: [],
    created_at: "2026-04-09T00:00:00.000Z",
    updated_at: "2026-04-09T00:00:00.000Z"
  };
}

function createCard(id: string, type: WorldCard["type"], title: string): WorldCard {
  return {
    id,
    type,
    title,
    summary: "",
    tags: [],
    status: "draft",
    fields: {},
    references: [],
    updated_at: "2026-04-09T00:00:00.000Z",
    source: {
      kind: "user",
      created_at: "2026-04-09T00:00:00.000Z"
    }
  };
}

describe("pack graph resolver", () => {
  it("resolves one output node into a normalized story input", () => {
    const graph: PackGraphDocument = {
      id: "glass-harbor-act-one",
      title: "Glass Harbor Act One",
      status: "draft",
      root_node_id: "root-1",
      output_node_id: "output-1",
      nodes: [
        { id: "root-1", type: "dimension-root", position: { x: 0, y: 0 }, ref_id: null, ui: { dimensions: { myth: "active" } } },
        { id: "character-1", type: "character-ref", position: { x: 120, y: 0 }, ref_id: "lin-warden", ui: {} },
        { id: "region-1", type: "region-ref", position: { x: 120, y: 120 }, ref_id: "glass-harbor", ui: {} },
        { id: "timeline-1", type: "timeline-ref", position: { x: 120, y: 240 }, ref_id: "harbor-crackdown", ui: {} },
        { id: "output-1", type: "pack-output", position: { x: 320, y: 120 }, ref_id: null, ui: {} },
        { id: "skill-1", type: "ai-skill-ref", position: { x: 520, y: 120 }, ref_id: "three-act-outline", ui: {} }
      ],
      edges: [
        { id: "edge-1", from: "root-1", to: "character-1", kind: "default", validation_state: "valid" },
        { id: "edge-2", from: "root-1", to: "region-1", kind: "default", validation_state: "valid" },
        { id: "edge-3", from: "root-1", to: "timeline-1", kind: "default", validation_state: "valid" },
        { id: "edge-4", from: "character-1", to: "output-1", kind: "default", validation_state: "valid" },
        { id: "edge-5", from: "region-1", to: "output-1", kind: "default", validation_state: "valid" },
        { id: "edge-6", from: "timeline-1", to: "output-1", kind: "default", validation_state: "valid" },
        { id: "edge-7", from: "output-1", to: "skill-1", kind: "default", validation_state: "valid" }
      ],
      viewport: { x: 0, y: 0, zoom: 1 },
      updated_at: "2026-04-09T00:00:00.000Z"
    };
    const timelines: TimelineEntry[] = [
      {
        id: "harbor-crackdown",
        title: "Harbor Crackdown",
        summary: "",
        order: 10,
        updated_at: "2026-04-09T00:00:00.000Z"
      }
    ];
    const aiSkills: AiSkillEntity[] = [
      {
        id: "three-act-outline",
        kind: "ai-skill",
        title: "Generate Three-Act Outline",
        prompt: "Outline this pack.",
        output_format: "markdown",
        updated_at: "2026-04-09T00:00:00.000Z"
      }
    ];

    const input = resolvePackGraph({
      graph,
      outputNodeId: "output-1",
      aiSkillId: "three-act-outline",
      characters: [createCharacter("lin-warden")],
      cards: [createCard("glass-harbor", "region", "Glass Harbor")],
      timelines,
      aiSkills
    });

    expect(input.character_ids).toEqual(["lin-warden"]);
    expect(input.region_ids).toEqual(["glass-harbor"]);
    expect(input.timeline_ids).toEqual(["harbor-crackdown"]);
    expect(input.ai_skill_id).toBe("three-act-outline");
  });

  it("resolves a character reference-node by reference kind", () => {
    const graph: PackGraphDocument = {
      id: "glass-harbor-act-one",
      title: "Glass Harbor Act One",
      status: "draft",
      root_node_id: "root-1",
      output_node_id: "output-1",
      nodes: [
        {
          id: "root-1",
          type: "dimension-root",
          position: { x: 0, y: 0 },
          ref_id: null,
          ui: { dimensions: { myth: "active" } }
        },
        {
          id: "character-1",
          type: "reference-node",
          position: { x: 120, y: 0 },
          ref_id: "lin-warden",
          ui: { reference_kind: "character" }
        },
        {
          id: "region-1",
          type: "reference-node",
          position: { x: 120, y: 120 },
          ref_id: "glass-harbor",
          ui: { reference_kind: "region" }
        },
        {
          id: "timeline-1",
          type: "reference-node",
          position: { x: 120, y: 240 },
          ref_id: "harbor-crackdown",
          ui: { reference_kind: "timeline" }
        },
        {
          id: "output-1",
          type: "pack-output",
          position: { x: 320, y: 120 },
          ref_id: null,
          ui: {}
        },
        {
          id: "skill-1",
          type: "reference-node",
          position: { x: 520, y: 120 },
          ref_id: "three-act-outline",
          ui: { reference_kind: "ai-skill" }
        }
      ],
      edges: [
        { id: "edge-1", from: "root-1", to: "character-1", kind: "default", validation_state: "valid" },
        { id: "edge-2", from: "root-1", to: "region-1", kind: "default", validation_state: "valid" },
        { id: "edge-3", from: "root-1", to: "timeline-1", kind: "default", validation_state: "valid" },
        { id: "edge-4", from: "character-1", to: "output-1", kind: "default", validation_state: "valid" },
        { id: "edge-5", from: "region-1", to: "output-1", kind: "default", validation_state: "valid" },
        { id: "edge-6", from: "timeline-1", to: "output-1", kind: "default", validation_state: "valid" },
        { id: "edge-7", from: "output-1", to: "skill-1", kind: "default", validation_state: "valid" }
      ],
      viewport: { x: 0, y: 0, zoom: 1 },
      updated_at: "2026-04-09T00:00:00.000Z"
    };
    const timelines: TimelineEntry[] = [
      {
        id: "harbor-crackdown",
        title: "Harbor Crackdown",
        summary: "",
        order: 10,
        updated_at: "2026-04-09T00:00:00.000Z"
      }
    ];
    const aiSkills: AiSkillEntity[] = [
      {
        id: "three-act-outline",
        kind: "ai-skill",
        title: "Generate Three-Act Outline",
        prompt: "Outline this pack.",
        output_format: "markdown",
        updated_at: "2026-04-09T00:00:00.000Z"
      }
    ];

    const input = resolvePackGraph({
      graph,
      outputNodeId: "output-1",
      aiSkillId: "three-act-outline",
      characters: [createCharacter("lin-warden")],
      cards: [createCard("glass-harbor", "region", "Glass Harbor")],
      timelines,
      aiSkills
    });

    expect(input.character_ids).toEqual(["lin-warden"]);
    expect(input.region_ids).toEqual(["glass-harbor"]);
    expect(input.timeline_ids).toEqual(["harbor-crackdown"]);
    expect(input.ai_skill_id).toBe("three-act-outline");
  });

  it("ignores empty reference-node bindings until execution validation", () => {
    const graph: PackGraphDocument = {
      id: "glass-harbor-act-one",
      title: "Glass Harbor Act One",
      status: "draft",
      root_node_id: "root-1",
      output_node_id: "output-1",
      nodes: [
        {
          id: "root-1",
          type: "dimension-root",
          position: { x: 0, y: 0 },
          ref_id: null,
          ui: { dimensions: { myth: "active" } }
        },
        {
          id: "character-1",
          type: "reference-node",
          position: { x: 120, y: 0 },
          ref_id: null,
          ui: { reference_kind: "character" }
        },
        {
          id: "region-1",
          type: "reference-node",
          position: { x: 120, y: 120 },
          ref_id: "glass-harbor",
          ui: { reference_kind: "region" }
        },
        {
          id: "timeline-1",
          type: "reference-node",
          position: { x: 120, y: 240 },
          ref_id: "harbor-crackdown",
          ui: { reference_kind: "timeline" }
        },
        {
          id: "output-1",
          type: "pack-output",
          position: { x: 320, y: 120 },
          ref_id: null,
          ui: {}
        },
        {
          id: "skill-1",
          type: "reference-node",
          position: { x: 520, y: 120 },
          ref_id: "three-act-outline",
          ui: { reference_kind: "ai-skill" }
        }
      ],
      edges: [
        { id: "edge-1", from: "root-1", to: "character-1", kind: "default", validation_state: "valid" },
        { id: "edge-2", from: "root-1", to: "region-1", kind: "default", validation_state: "valid" },
        { id: "edge-3", from: "root-1", to: "timeline-1", kind: "default", validation_state: "valid" },
        { id: "edge-4", from: "character-1", to: "output-1", kind: "default", validation_state: "valid" },
        { id: "edge-5", from: "region-1", to: "output-1", kind: "default", validation_state: "valid" },
        { id: "edge-6", from: "timeline-1", to: "output-1", kind: "default", validation_state: "valid" },
        { id: "edge-7", from: "output-1", to: "skill-1", kind: "default", validation_state: "valid" }
      ],
      viewport: { x: 0, y: 0, zoom: 1 },
      updated_at: "2026-04-09T00:00:00.000Z"
    };
    const timelines: TimelineEntry[] = [
      {
        id: "harbor-crackdown",
        title: "Harbor Crackdown",
        summary: "",
        order: 10,
        updated_at: "2026-04-09T00:00:00.000Z"
      }
    ];
    const aiSkills: AiSkillEntity[] = [
      {
        id: "three-act-outline",
        kind: "ai-skill",
        title: "Generate Three-Act Outline",
        prompt: "Outline this pack.",
        output_format: "markdown",
        updated_at: "2026-04-09T00:00:00.000Z"
      }
    ];

    expect(() =>
      resolvePackGraph({
        graph,
        outputNodeId: "output-1",
        aiSkillId: "three-act-outline",
        characters: [createCharacter("lin-warden")],
        cards: [createCard("glass-harbor", "region", "Glass Harbor")],
        timelines,
        aiSkills
      })
    ).toThrow("Pack output requires at least one character.");
  });

  it("keeps legacy node types readable through resolver compatibility", () => {
    const graph: PackGraphDocument = {
      id: "glass-harbor-act-one",
      title: "Glass Harbor Act One",
      status: "draft",
      root_node_id: "root-1",
      output_node_id: "output-1",
      nodes: [
        { id: "root-1", type: "dimension-root", position: { x: 0, y: 0 }, ref_id: null, ui: { dimensions: { myth: "active" } } },
        { id: "character-1", type: "character-ref", position: { x: 120, y: 0 }, ref_id: "lin-warden", ui: {} },
        { id: "region-1", type: "region-ref", position: { x: 120, y: 120 }, ref_id: "glass-harbor", ui: {} },
        { id: "timeline-1", type: "timeline-ref", position: { x: 120, y: 240 }, ref_id: "harbor-crackdown", ui: {} },
        { id: "output-1", type: "pack-output", position: { x: 320, y: 120 }, ref_id: null, ui: {} },
        { id: "skill-1", type: "ai-skill-ref", position: { x: 520, y: 120 }, ref_id: "three-act-outline", ui: {} }
      ],
      edges: [
        { id: "edge-1", from: "root-1", to: "character-1", kind: "default", validation_state: "valid" },
        { id: "edge-2", from: "root-1", to: "region-1", kind: "default", validation_state: "valid" },
        { id: "edge-3", from: "root-1", to: "timeline-1", kind: "default", validation_state: "valid" },
        { id: "edge-4", from: "character-1", to: "output-1", kind: "default", validation_state: "valid" },
        { id: "edge-5", from: "region-1", to: "output-1", kind: "default", validation_state: "valid" },
        { id: "edge-6", from: "timeline-1", to: "output-1", kind: "default", validation_state: "valid" },
        { id: "edge-7", from: "output-1", to: "skill-1", kind: "default", validation_state: "valid" }
      ],
      viewport: { x: 0, y: 0, zoom: 1 },
      updated_at: "2026-04-09T00:00:00.000Z"
    };
    const timelines: TimelineEntry[] = [
      {
        id: "harbor-crackdown",
        title: "Harbor Crackdown",
        summary: "",
        order: 10,
        updated_at: "2026-04-09T00:00:00.000Z"
      }
    ];
    const aiSkills: AiSkillEntity[] = [
      {
        id: "three-act-outline",
        kind: "ai-skill",
        title: "Generate Three-Act Outline",
        prompt: "Outline this pack.",
        output_format: "markdown",
        updated_at: "2026-04-09T00:00:00.000Z"
      }
    ];

    const input = resolvePackGraph({
      graph,
      outputNodeId: "output-1",
      aiSkillId: "three-act-outline",
      characters: [createCharacter("lin-warden")],
      cards: [createCard("glass-harbor", "region", "Glass Harbor")],
      timelines,
      aiSkills
    });

    expect(input.character_ids).toEqual(["lin-warden"]);
  });
});
