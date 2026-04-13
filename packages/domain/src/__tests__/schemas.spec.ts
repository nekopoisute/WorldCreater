import { describe, expect, it } from "vitest";
import {
  dimensionRecordSchema,
  dimensionSuggestionWorkspaceSchema,
  dimensionTemplateCatalog,
  getDimensionTemplate,
  sharedDimensionEvidenceEntityKindIds
} from "../index";
import {
  dimensionEssaySectionCatalog,
  dimensionEvidenceGroupCatalog,
  dimensionFieldCatalog,
  sharedDimensionEssaySectionIds,
  sharedDimensionEvidenceGroupIds,
  sharedDimensionStructureFieldIds
} from "../dimensions";
import {
  aiSkillEntitySchema,
  appSettingsSchema,
  cardPackSchema,
  characterProfileSchema,
  characterSkillSchema,
  dimensionNoteSchema,
  entityIndexEntrySchema,
  entityKindSchema,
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

  it("parses app settings with optional image credentials", () => {
    const withImage = appSettingsSchema.parse({
      provider: "openai-compatible",
      baseUrl: "https://llm.example/v1",
      model: "deepseek-chat",
      apiKey: "llm-key",
      preset: "custom",
      image_base_url: "https://img.example/v1",
      image_api_key: "img-key",
      updated_at: "2026-04-13T00:00:00.000Z"
    });

    expect(withImage.image_base_url).toBe("https://img.example/v1");
    expect(withImage.image_api_key).toBe("img-key");

    const withoutImage = appSettingsSchema.parse({
      provider: "openai-compatible",
      baseUrl: "https://llm.example/v1",
      model: "deepseek-chat",
      apiKey: "llm-key",
      preset: "custom",
      updated_at: "2026-04-13T00:00:00.000Z"
    });

    expect(withoutImage.image_base_url).toBeUndefined();
    expect(withoutImage.image_api_key).toBeUndefined();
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

  it("defines corrected identity friction and wonder system templates", () => {
    expect(dimensionTemplateCatalog["identity-friction"].title).toBe("身份摩擦");
    expect(dimensionTemplateCatalog["wonder-system"].essaySections).toContain(
      "operation"
    );
  });

  it("defines explicit shared structure, essay, and evidence ids", () => {
    expect(sharedDimensionStructureFieldIds).toEqual([
      "thesis",
      "current_conclusion",
      "preconditions",
      "carriers",
      "main_tensions",
      "failure_effects",
      "affects",
      "depends_on",
      "open_points"
    ]);
    expect(sharedDimensionEssaySectionIds).toEqual([
      "definition",
      "operation",
      "exceptions",
      "typical_scenes",
      "misreading",
      "narrative_value"
    ]);
    expect(sharedDimensionEvidenceGroupIds).toEqual([
      "direct",
      "indirect",
      "exception"
    ]);
  });

  it("defines shared catalog metadata for structure fields, essay sections, and evidence groups", () => {
    expect(dimensionFieldCatalog.every((field) => field.hint.trim().length > 0)).toBe(
      true
    );
    expect(
      dimensionFieldCatalog.every(
        (field) =>
          field.control === "textarea" ||
          field.control === "string-list"
      )
    ).toBe(true);
    expect(
      dimensionEssaySectionCatalog.every(
        (section) => section.promptHint.trim().length > 0
      )
    ).toBe(true);
    expect(
      dimensionEvidenceGroupCatalog.every(
        (group) => group.allowedEntityKinds.length > 0
      )
    ).toBe(true);
    expect(
      dimensionEvidenceGroupCatalog.every(
        (group) => group.allowedEntityKinds.join("|") === sharedDimensionEvidenceEntityKindIds.join("|")
      )
    ).toBe(true);
    expect(dimensionEvidenceGroupCatalog.find((group) => group.id === "direct"))
      .toBeDefined();
  });

  it("parses a layered dimension record", () => {
    const parsed = dimensionRecordSchema.parse({
      dimension_id: "origin-myth",
      title: "起源母题",
      summary: "港口将自身解释为被允许的复苏。",
      structure: {
        thesis: "复苏神话为当前统治提供合法性。",
        current_conclusion: "神话仍在被祭司垄断解释。",
        preconditions: ["必须保留潮汐圣所"],
        carriers: ["祭司团", "港务议会"],
        main_tensions: ["旧口述与新编年史冲突"],
        failure_effects: ["统治失去神授来源"],
        affects: ["belief-ritual", "power-structure"],
        depends_on: ["era-pressure"],
        open_points: ["第一版叙事是谁删改的"]
      },
      essay: {
        definition: "这套神话解释了港口为何被允许存在。",
        operation: "祭典通过潮汐重演神话并分配解释权。",
        exceptions: "",
        typical_scenes: "新船入港时必须诵读残篇。",
        misreading: "外地人误以为这是纯宗教庆典。",
        narrative_value: "它能把所有权力斗争重新包装成神意争夺。"
      },
      evidence: [
        {
          id: "evidence-1",
          group_id: "direct",
          entity_id: "tide-oracle",
          entity_kind: "character",
          note: "她是神话唯一活体见证。"
        }
      ],
      review: {
        status: "draft",
        progress: 42,
        issue_count: 3
      },
      llm_workspace: {
        structure_suggestions: [],
        essay_suggestions: [],
        evidence_suggestions: []
      },
      updated_at: "2026-04-09T00:00:00.000Z"
    });

    expect(parsed.evidence[0].group_id).toBe("direct");
  });

  it("parses staged suggestion workspace rows", () => {
    const parsed = dimensionSuggestionWorkspaceSchema.parse({
      structure_suggestions: [
        {
          field_id: "thesis",
          value: "神话先于制度，制度靠神话续命。",
          reason: "当前 thesis 为空。"
        }
      ],
      essay_suggestions: [],
      evidence_suggestions: []
    });

    expect(parsed.structure_suggestions).toHaveLength(1);
  });

  it("rejects layered dimension records with non-shared structure or essay keys", () => {
    expect(() =>
      dimensionRecordSchema.parse({
        dimension_id: "origin-myth",
        title: "起源母题",
        summary: "",
        structure: {
          thesis: "A",
          current_conclusion: "B",
          preconditions: [],
          carriers: [],
          main_tensions: [],
          failure_effects: [],
          affects: [],
          depends_on: [],
          open_points: [],
          unknown_field: "not allowed"
        },
        essay: {
          definition: "",
          operation: "",
          exceptions: "",
          typical_scenes: "",
          misreading: "",
          narrative_value: "",
          extra_section: "not allowed"
        },
        evidence: [],
        review: {
          status: "draft",
          progress: 0,
          issue_count: 0
        },
        llm_workspace: {
          structure_suggestions: [],
          essay_suggestions: [],
          evidence_suggestions: []
        },
        updated_at: "2026-04-09T00:00:00.000Z"
      })
    ).toThrow();
  });

  it("rejects suggestion workspace rows with invalid shared field ids", () => {
    expect(() =>
      dimensionSuggestionWorkspaceSchema.parse({
        structure_suggestions: [
          {
            field_id: "random-field",
            value: "x",
            reason: "invalid shared field id"
          }
        ],
        essay_suggestions: [
          {
            section_id: "random-section",
            content: "x",
            reason: "invalid shared section id"
          }
        ],
        evidence_suggestions: []
      })
    ).toThrow();
  });

  it("rejects invalid structure suggestion field/value combinations", () => {
    expect(() =>
      dimensionSuggestionWorkspaceSchema.parse({
        structure_suggestions: [
          {
            field_id: "thesis",
            value: ["should-be-string"],
            reason: "wrong value type for text field"
          }
        ],
        essay_suggestions: [],
        evidence_suggestions: []
      })
    ).toThrow();

    expect(() =>
      dimensionSuggestionWorkspaceSchema.parse({
        structure_suggestions: [
          {
            field_id: "preconditions",
            value: "should-be-list",
            reason: "wrong value type for list field"
          }
        ],
        essay_suggestions: [],
        evidence_suggestions: []
      })
    ).toThrow();
  });

  it("rejects unknown keys on layered record, review, evidence rows, and workspace", () => {
    expect(() =>
      dimensionRecordSchema.parse({
        dimension_id: "origin-myth",
        title: "起源母题",
        summary: "",
        structure: {
          thesis: "",
          current_conclusion: "",
          preconditions: [],
          carriers: [],
          main_tensions: [],
          failure_effects: [],
          affects: [],
          depends_on: [],
          open_points: []
        },
        essay: {
          definition: "",
          operation: "",
          exceptions: "",
          typical_scenes: "",
          misreading: "",
          narrative_value: ""
        },
        evidence: [
          {
            id: "e1",
            group_id: "direct",
            entity_id: "tide-oracle",
            entity_kind: "character",
            note: "",
            extra_evidence_key: true
          }
        ],
        review: {
          status: "draft",
          progress: 0,
          issue_count: 0,
          extra_review_key: true
        },
        llm_workspace: {
          structure_suggestions: [],
          essay_suggestions: [],
          evidence_suggestions: [],
          extra_workspace_key: true
        },
        updated_at: "2026-04-09T00:00:00.000Z",
        extra_top_level_key: true
      })
    ).toThrow();
  });

  it("rejects legacy or unknown dimension ids in the active layered contract", () => {
    expect(() =>
      dimensionRecordSchema.parse({
        dimension_id: "myth",
        title: "起源母题",
        summary: "",
        structure: {
          thesis: "",
          current_conclusion: "",
          preconditions: [],
          carriers: [],
          main_tensions: [],
          failure_effects: [],
          affects: [],
          depends_on: [],
          open_points: []
        },
        essay: {
          definition: "",
          operation: "",
          exceptions: "",
          typical_scenes: "",
          misreading: "",
          narrative_value: ""
        },
        evidence: [],
        review: {
          status: "draft",
          progress: 0,
          issue_count: 0
        },
        llm_workspace: {
          structure_suggestions: [],
          essay_suggestions: [],
          evidence_suggestions: []
        },
        updated_at: "2026-04-09T00:00:00.000Z"
      })
    ).toThrow();

    expect(() =>
      dimensionRecordSchema.parse({
        dimension_id: "origin-myth",
        title: "起源母题",
        summary: "",
        structure: {
          thesis: "",
          current_conclusion: "",
          preconditions: [],
          carriers: [],
          main_tensions: [],
          failure_effects: [],
          affects: ["unknown-dimension"],
          depends_on: ["myth"],
          open_points: []
        },
        essay: {
          definition: "",
          operation: "",
          exceptions: "",
          typical_scenes: "",
          misreading: "",
          narrative_value: ""
        },
        evidence: [],
        review: {
          status: "draft",
          progress: 0,
          issue_count: 0
        },
        llm_workspace: {
          structure_suggestions: [],
          essay_suggestions: [],
          evidence_suggestions: []
        },
        updated_at: "2026-04-09T00:00:00.000Z"
      })
    ).toThrow();
  });

  it("resolves dimension templates by canonical id, legacy id, and unknown id", () => {
    expect(getDimensionTemplate("identity-friction")?.id).toBe("identity-friction");
    expect(getDimensionTemplate("class-friction")?.id).toBe("identity-friction");
    expect(getDimensionTemplate("not-a-dimension")).toBeUndefined();
    expect(getDimensionTemplate("toString")).toBeUndefined();
  });

  it("rejects non-shared evidence entity kinds in layered evidence rows", () => {
    expect(() =>
      dimensionRecordSchema.parse({
        dimension_id: "origin-myth",
        title: "起源母题",
        summary: "",
        structure: {
          thesis: "",
          current_conclusion: "",
          preconditions: [],
          carriers: [],
          main_tensions: [],
          failure_effects: [],
          affects: [],
          depends_on: [],
          open_points: []
        },
        essay: {
          definition: "",
          operation: "",
          exceptions: "",
          typical_scenes: "",
          misreading: "",
          narrative_value: ""
        },
        evidence: [
          {
            id: "e1",
            group_id: "direct",
            entity_id: "x",
            entity_kind: "unknown-kind",
            note: ""
          }
        ],
        review: {
          status: "draft",
          progress: 0,
          issue_count: 0
        },
        llm_workspace: {
          structure_suggestions: [],
          essay_suggestions: [],
          evidence_suggestions: []
        },
        updated_at: "2026-04-09T00:00:00.000Z"
      })
    ).toThrow();
  });

  it("rejects non-shared evidence entity kinds in suggestion workspace rows", () => {
    expect(() =>
      dimensionRecordSchema.parse({
        dimension_id: "origin-myth",
        title: "璧锋簮姣嶉",
        summary: "",
        structure: {
          thesis: "",
          current_conclusion: "",
          preconditions: [],
          carriers: [],
          main_tensions: [],
          failure_effects: [],
          affects: [],
          depends_on: [],
          open_points: []
        },
        essay: {
          definition: "",
          operation: "",
          exceptions: "",
          typical_scenes: "",
          misreading: "",
          narrative_value: ""
        },
        evidence: [],
        review: {
          status: "draft",
          progress: 0,
          issue_count: 0
        },
        llm_workspace: {
          structure_suggestions: [],
          essay_suggestions: [],
          evidence_suggestions: [
            {
              entity_id: "x",
              entity_kind: "unknown-kind",
              group_id: "direct",
              reason: "bad kind"
            }
          ]
        },
        updated_at: "2026-04-09T00:00:00.000Z"
      })
    ).toThrow();
  });

  it("derives entity kind schema from shared evidence entity kind ids", () => {
    expect(entityKindSchema.options).toBe(sharedDimensionEvidenceEntityKindIds);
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

  it("parses a pack graph document with normalized reference nodes", () => {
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
              myth: "active"
            }
          }
        },
        {
          id: "character-1",
          type: "reference-node",
          position: { x: 260, y: 120 },
          ref_id: "lin-warden",
          ui: {
            reference_kind: "character"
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

    expect(parsed.nodes[1]).toEqual(
      expect.objectContaining({
        type: "reference-node",
        ui: expect.objectContaining({
          reference_kind: "character"
        })
      })
    );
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
