import { describe, expect, it } from "vitest";
import {
  aiSkillEntitySchema,
  appSettingsSchema,
  cardPackSchema,
  characterProfileSchema,
  characterSkillSchema,
  dimensionNoteSchema,
  entityIndexEntrySchema,
  generationTaskSchema,
  moduleSchema,
  packGraphDocumentSchema,
  projectManifestSchema,
  skillSchema,
  storyPackExecutionInputSchema,
  timelineEntrySchema,
  worldCardSchema,
  worldManifestSchema
} from "../schemas";
import { worldMapSchema } from "../maps";

describe("domain schemas", () => {
  it("parses project manifests with workspace metadata", () => {
    const parsed = projectManifestSchema.parse({
      id: "skyfall",
      title: "Skyfall",
      summary: "Storm-wrapped islands",
      default_language: "zh-CN",
      schema_version: 1,
      created_at: "2026-04-06T00:00:00.000Z",
      updated_at: "2026-04-06T00:00:00.000Z",
      workspace: {
        pinned_module_ids: ["rule-storm-oath"]
      }
    });

    expect(parsed.workspace.pinned_module_ids).toEqual(["rule-storm-oath"]);
  });

  it("requires module updated_at timestamps", () => {
    expect(() =>
      moduleSchema.parse({
        id: "rule-storm-oath",
        type: "rule",
        title: "Storm Oath",
        summary: "",
        parent_id: null,
        tags: [],
        references: [],
        constraints: [],
        status: "draft",
        content: "Silence during lightning.",
        source: {
          kind: "user",
          created_at: "2026-04-06T00:00:00.000Z"
        }
      })
    ).toThrow();
  });

  it("parses app settings for the OpenAI-compatible provider", () => {
    const parsed = appSettingsSchema.parse({
      provider: "openai-compatible",
      baseUrl: "https://gateway.example/v1",
      model: "deepseek-chat",
      apiKey: "secret",
      preset: "crazyrouter",
      updated_at: "2026-04-06T00:00:00.000Z"
    });

    expect(parsed.provider).toBe("openai-compatible");
  });

  it("parses a world manifest with dashboard metadata", () => {
    const parsed = worldManifestSchema.parse({
      id: "glass-harbor",
      title: "Glass Harbor",
      summary: "Tidebound trade city",
      default_language: "zh-CN",
      schema_version: 2,
      created_at: "2026-04-06T00:00:00.000Z",
      updated_at: "2026-04-06T00:00:00.000Z",
      dashboard: {
        featured_card_ids: ["warden-lin", "harbor-watch"],
        highlighted_dimension_ids: ["myth", "hierarchy"]
      }
    });

    expect(parsed.dashboard.featured_card_ids).toContain("warden-lin");
  });

  it("parses a world card with relationship references and source metadata", () => {
    const parsed = worldCardSchema.parse({
      id: "warden-lin",
      type: "character",
      title: "Lin Warden",
      summary: "Harbor investigator.",
      tags: ["lead"],
      status: "draft",
      fields: {
        basics: { name: "Lin Warden", role: "Inspector" },
        story_role: { function: "protagonist", pressure: "owes the city a truth" }
      },
      references: [{ target_id: "glass-harbor-region", relation: "located_in" }],
      updated_at: "2026-04-06T00:00:00.000Z",
      source: {
        kind: "user",
        created_at: "2026-04-06T00:00:00.000Z"
      }
    });

    expect(parsed.references[0].relation).toBe("located_in");
  });

  it("parses character knowledge bindings with defaults", () => {
    const parsed = characterProfileSchema.parse({
      id: "lin-warden",
      kind: "character",
      name: "Lin",
      summary: "Harbor investigator.",
      status: "draft",
      basics: {
        aliases: [],
        gender: "",
        age: "",
        identity: "Harbor investigator",
        faction_ids: ["harbor-watch"],
        origin_region_id: "glass-harbor",
        race_or_type: "Human"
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
        strength: 4,
        constitution: 5,
        technique: 6,
        intelligence: 8,
        faith: 2,
        charisma: 5
      },
      current_state: {
        physical_state: "",
        mental_state: "",
        disability_or_abnormality: "",
        current_situation: ""
      },
      knowledge_bindings: [
        {
          card_id: "harbor-law",
          scope: "common-sense",
          label: "Port law",
          note: "Uses this when judging contraband."
        }
      ],
      grid_inventory: {
        version: 1,
        containers: [
          {
            id: "knowledge-archive",
            title: "Knowledge Archive",
            kind: "knowledge",
            columns: 10,
            rows: 10,
            note: ""
          }
        ],
        entries: [
          {
            id: "knowledge-origin",
            entry_type: "knowledge",
            container_id: "knowledge-archive",
            x: 0,
            y: 0,
            width: 1,
            height: 1,
            title: "Origin",
            summary: "",
            note: "This should affect worldview and belonging.",
            tags: ["origin", "harbor"],
            quantity: 1,
            knowledge_scope: "identity",
            source: {
              kind: "profile",
              profile_field: "basics.origin_region_id"
            }
          }
        ]
      },
      resources: {
        wealth: ""
      },
      vitals: {
        hp_current: 10,
        hp_max: 10,
        mp_current: 2,
        mp_max: 2
      },
      skills: [],
      inventory: [],
      created_at: "2026-04-06T00:00:00.000Z",
      updated_at: "2026-04-06T00:00:00.000Z"
    });

    expect(parsed.knowledge_bindings[0]).toEqual(
      expect.objectContaining({
        card_id: "harbor-law",
        scope: "common-sense"
      })
    );
    expect(parsed.grid_inventory.entries[0]).toEqual(
      expect.objectContaining({
        entry_type: "knowledge",
        knowledge_scope: "identity",
        source: expect.objectContaining({
          kind: "profile",
          profile_field: "basics.origin_region_id"
        })
      })
    );
  });

  it("parses dimension notes, packs, skills, and generation tasks", () => {
    const dimension = dimensionNoteSchema.parse({
      dimension_id: "myth",
      title: "Myth",
      summary: "A drowned oracle founded the port.",
      linked_card_ids: ["harbor-myth"],
      unresolved_questions: ["Who hid the first telling?"],
      updated_at: "2026-04-06T00:00:00.000Z"
    });

    const pack = cardPackSchema.parse({
      id: "harbor-intrigue-pack",
      template_id: "story-starter",
      title: "Harbor Intrigue",
      card_ids: ["warden-lin", "glass-harbor-region"],
      note: "Opening act setup",
      status: "ready",
      updated_at: "2026-04-06T00:00:00.000Z"
    });

    const skill = skillSchema.parse({
      id: "three-act-outline",
      scope: "pack",
      title: "Generate Three-Act Outline",
      prompt: "Create a three-act outline from the selected card pack.",
      output_format: "markdown",
      updated_at: "2026-04-06T00:00:00.000Z"
    });

    const task = generationTaskSchema.parse({
      id: "task-001",
      scope: "pack",
      target_id: "harbor-intrigue-pack",
      skill_id: "three-act-outline",
      status: "completed",
      input_snapshot: { packId: "harbor-intrigue-pack" },
      suggestion_draft: { sections: [{ title: "Act I", content: "Arrival." }] },
      updated_at: "2026-04-06T00:00:00.000Z"
    });

    expect(dimension.unresolved_questions).toHaveLength(1);
    expect(pack.card_ids).toHaveLength(2);
    expect(skill.scope).toBe("pack");
    expect(task.status).toBe("completed");
  });

  it("parses a world map with a unified river layer", () => {
    const parsed = worldMapSchema.parse({
      id: "glass-harbor-atlas",
      world_id: "glass-harbor",
      title: "Glass Harbor Atlas",
      seed: 42,
      style: "parchment",
      viewport: {
        width: 1600,
        height: 900
      },
      landmasses: [],
      river_layer: {
        stamps: [
          {
            x: 200,
            y: 240,
            radius: 18,
            flow: 1,
            jitterSeed: 7
          }
        ]
      },
      regions: [],
      markers: [],
      settlements: [],
      resources: [],
      labels: [],
      assets: [],
      updated_at: "2026-04-17T00:00:00.000Z"
    });

    expect(parsed.river_layer.stamps).toEqual([
      {
        x: 200,
        y: 240,
        radius: 18,
        flow: 1,
        jitterSeed: 7
      }
    ]);
  });

  it("hydrates a legacy rivers array into the unified river layer", () => {
    const parsed = worldMapSchema.parse({
      id: "glass-harbor-atlas",
      world_id: "glass-harbor",
      title: "Glass Harbor Atlas",
      seed: 42,
      style: "ink",
      viewport: {
        width: 1600,
        height: 900
      },
      landmasses: [],
      rivers: [
        {
          id: "river-1",
          points: [
            [200, 180],
            [260, 300]
          ],
          brush_radius: 18
        }
      ],
      regions: [],
      markers: [],
      settlements: [],
      resources: [],
      labels: [],
      assets: [],
      updated_at: "2026-04-17T00:00:00.000Z"
    });

    expect(parsed.river_layer.stamps.length).toBeGreaterThan(1);
    expect(parsed.river_layer.stamps[0]).toEqual(
      expect.objectContaining({
        radius: 18,
        flow: 1
      })
    );
  });

  it("parses a first-class timeline entry", () => {
    const parsed = timelineEntrySchema.parse({
      id: "harbor-crackdown",
      title: "Harbor Crackdown",
      summary: "The port enters a week of inspections.",
      order: 10,
      updated_at: "2026-04-09T00:00:00.000Z"
    });

    expect(parsed.order).toBe(10);
  });

  it("parses a pack graph document with root and output nodes", () => {
    const parsed = packGraphDocumentSchema.parse({
      id: "glass-harbor-act-one",
      title: "Glass Harbor Act One",
      status: "draft",
      root_node_id: "root-1",
      output_node_id: "output-1",
      nodes: [
        {
          id: "root-1",
          type: "dimension-root",
          position: { x: 80, y: 120 },
          ref_id: null,
          ui: {
            dimensions: {
              myth: "active",
              order: "emphasized"
            }
          }
        },
        {
          id: "output-1",
          type: "pack-output",
          position: { x: 860, y: 180 },
          ref_id: null,
          ui: {}
        }
      ],
      edges: [],
      viewport: { x: 0, y: 0, zoom: 1 },
      updated_at: "2026-04-09T00:00:00.000Z"
    });

    expect(parsed.nodes).toHaveLength(2);
  });

  it("parses a normalized story pack execution input", () => {
    const parsed = storyPackExecutionInputSchema.parse({
      graph_id: "glass-harbor-act-one",
      output_node_id: "output-1",
      dimensions: {
        myth: "active",
        order: "emphasized"
      },
      character_ids: ["lin-warden"],
      region_ids: ["glass-harbor"],
      timeline_ids: ["harbor-crackdown"],
      event_ids: [],
      faction_ids: [],
      ai_skill_id: "three-act-outline",
      resolved_entities: {
        edge_count: 3
      },
      warnings: []
    });

    expect(parsed.ai_skill_id).toBe("three-act-outline");
  });

  it("allows generation tasks to target a pack graph", () => {
    const parsed = generationTaskSchema.parse({
      id: "task-pack-graph-1",
      scope: "pack-graph",
      target_id: "glass-harbor-act-one",
      skill_id: "three-act-outline",
      status: "completed",
      input_snapshot: { output_node_id: "output-1" },
      suggestion_draft: { sections: [] },
      updated_at: "2026-04-09T00:00:00.000Z"
    });

    expect(parsed.scope).toBe("pack-graph");
  });

  it("parses a structured character profile", () => {
    const parsed = characterProfileSchema.parse({
      id: "lin-warden",
      kind: "character",
      name: "Lin",
      summary: "Harbor investigator.",
      status: "draft",
      basics: {
        aliases: ["Warden Lin"],
        gender: "female",
        age: "31",
        identity: "port inspector",
        faction_ids: ["harbor-watch"],
        origin_region_id: "glass-harbor",
        race_or_type: "human"
      },
      appearance: {
        description: "Lean and watchful.",
        body_shape: "slender",
        outfit: "stormcoat",
        signature_items: ["glass badge"],
        habits: "always counts exits"
      },
      personality: {
        traits: ["disciplined", "suspicious"],
        core_desire: "Expose the ledger conspiracy.",
        core_fear: "Becoming complicit.",
        belief: "Truth is owed to the dead.",
        weakness: "Cannot trust allies easily.",
        core_conflict: "Duty to the port versus duty to justice."
      },
      background: {
        history: "Raised in the customs quarter.",
        key_events: ["survived the dock fire"],
        trauma_or_turning_points: ["mentor vanished"],
        current_position_origin: "Inherited the post after the inquiry."
      },
      relationships: [
        {
          target_entity_id: "harbor-watch",
          relation_type: "serves",
          attitude: "loyal but wary",
          description: "Still reports to them while doubting their leadership."
        }
      ],
      attributes: {
        strength: 38,
        constitution: 63,
        technique: 72,
        intelligence: 84,
        faith: 41,
        charisma: 57
      },
      current_state: {
        physical_state: "sleep deprived",
        mental_state: "hypervigilant",
        disability_or_abnormality: "left knee injury",
        current_situation: "tracking missing manifests"
      },
      resources: {
        wealth: "comfortable"
      },
      vitals: {
        hp_current: 11,
        hp_max: 14,
        mp_current: 3,
        mp_max: 5
      },
      skills: [
        {
          skill_id: "forensics",
          value: 78,
          description: "Fast pattern recognition at crime scenes."
        }
      ],
      created_at: "2026-04-07T00:00:00.000Z",
      updated_at: "2026-04-07T00:00:00.000Z"
    });

    expect(parsed.attributes.technique).toBe(72);
  });

  it("parses entity-backed grid inventory entries", () => {
    const parsed = characterProfileSchema.parse({
      id: "lin-warden",
      kind: "character",
      name: "Lin",
      summary: "Harbor investigator.",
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
        strength: 38,
        constitution: 63,
        technique: 72,
        intelligence: 84,
        faith: 41,
        charisma: 57
      },
      current_state: {
        physical_state: "",
        mental_state: "",
        disability_or_abnormality: "",
        current_situation: ""
      },
      knowledge_bindings: [],
      grid_inventory: {
        version: 1,
        containers: [
          {
            id: "knowledge-archive",
            title: "Knowledge Archive",
            kind: "knowledge",
            columns: 10,
            rows: 10,
            note: ""
          }
        ],
        entries: [
          {
            id: "origin-myth-definition",
            entry_type: "knowledge",
            container_id: "knowledge-archive",
            x: 0,
            y: 0,
            width: 1,
            height: 1,
            title: "Origin Myth / Definition",
            summary: "The port believes it was founded by a drowned oracle.",
            note: "",
            tags: ["dimension", "origin-myth"],
            quantity: 1,
            knowledge_scope: "worldview",
            source: {
              kind: "entity",
              entity_id: "origin-myth:definition",
              entity_kind: "dimension-section"
            }
          }
        ]
      },
      resources: {
        wealth: ""
      },
      vitals: {
        hp_current: 11,
        hp_max: 14,
        mp_current: 3,
        mp_max: 5
      },
      skills: [],
      inventory: [],
      created_at: "2026-04-07T00:00:00.000Z",
      updated_at: "2026-04-07T00:00:00.000Z"
    });

    expect(parsed.grid_inventory.entries[0]).toEqual(
      expect.objectContaining({
        source: expect.objectContaining({
          kind: "entity",
          entity_id: "origin-myth:definition",
          entity_kind: "dimension-section"
        })
      })
    );
  });

  it("rejects character attributes outside the 0-100 range", () => {
    expect(() =>
      characterProfileSchema.parse({
        id: "bad-range",
        kind: "character",
        name: "Bad Range",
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
          strength: 101,
          constitution: 0,
          technique: 0,
          intelligence: 0,
          faith: 0,
          charisma: 0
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
        created_at: "2026-04-07T00:00:00.000Z",
        updated_at: "2026-04-07T00:00:00.000Z"
      })
    ).toThrow();
  });

  it("allows a structured character profile to keep name blank during migration", () => {
    const parsed = characterProfileSchema.parse({
      id: "legacy-character",
      kind: "character",
      name: "",
      summary: "Legacy card pending rename.",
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
        strength: 0,
        constitution: 0,
        technique: 0,
        intelligence: 0,
        faith: 0,
        charisma: 0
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
        hp_current: 0,
        hp_max: 0,
        mp_current: 0,
        mp_max: 0
      },
      skills: [],
      created_at: "2026-04-07T00:00:00.000Z",
      updated_at: "2026-04-07T00:00:00.000Z"
    });

    expect(parsed.name).toBe("");
  });

  it("parses dedicated character and ai skill entities", () => {
    const characterSkill = characterSkillSchema.parse({
      id: "forensics",
      kind: "character-skill",
      name: "Forensics",
      category: "investigation",
      description: "Read traces left at a scene.",
      prerequisites: "",
      source: "harbor academy",
      restrictions: "",
      created_at: "2026-04-07T00:00:00.000Z",
      updated_at: "2026-04-07T00:00:00.000Z"
    });

    const aiSkill = aiSkillEntitySchema.parse({
      id: "three-act-outline",
      kind: "ai-skill",
      title: "Generate Three-Act Outline",
      prompt: "Create a three-act outline from the selected material.",
      output_format: "markdown",
      updated_at: "2026-04-07T00:00:00.000Z"
    });

    expect(characterSkill.category).toBe("investigation");
    expect(aiSkill.output_format).toBe("markdown");
  });

  it("parses entity index entries for structured entities", () => {
    const parsed = entityIndexEntrySchema.parse({
      id: "lin-warden",
      kind: "character",
      name: "Lin",
      summary: "Harbor investigator.",
      status: "draft"
    });

    expect(parsed.name).toBe("Lin");
  });
});
