import { z } from "zod";
import {
  sharedDimensionEssaySectionIds,
  sharedDimensionEvidenceEntityKindIds,
  sharedDimensionEvidenceGroupIds,
  sharedDimensionStructureFieldIds,
  sharedDimensionStructureListFieldIds,
  sharedDimensionStructureTextFieldIds,
  sharedDimensionTemplateIds
} from "./dimensions";

export const moduleTypeSchema = z.enum([
  "character",
  "rule",
  "geography",
  "civilization",
  "derived-faction",
  "derived-character",
  "derived-event"
]);

export const moduleStatusSchema = z.enum(["draft", "stable", "conflicted"]);

export const cardTypeSchema = z.enum([
  "world",
  "region",
  "map-region",
  "faction",
  "character",
  "settlement",
  "resource-site",
  "event",
  "rule",
  "custom",
  "ability",
  "item",
  "flora"
]);

export const moduleSourceSchema = z.object({
  kind: z.enum(["user", "llm", "derived"]),
  provider: z.string().optional(),
  model: z.string().optional(),
  created_at: z.string().datetime()
});

export const projectWorkspaceSchema = z.object({
  pinned_module_ids: z.array(z.string()).default([])
});

export const appSettingsSchema = z.object({
  provider: z.enum(["fake", "openai-compatible"]),
  baseUrl: z.string().url(),
  model: z.string().min(1),
  apiKey: z.string().min(1),
  preset: z.enum(["custom", "crazyrouter"]).default("custom"),
  comfyui_url: z.string().default(""),
  image_model: z.string().default(""),
  image_base_url: z.string().optional(),
  image_api_key: z.string().optional(),
  updated_at: z.string().datetime()
});

export const projectManifestSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  summary: z.string().default(""),
  default_language: z.string().min(1),
  schema_version: z.number().int().positive(),
  created_at: z.string().datetime(),
  updated_at: z.string().datetime(),
  workspace: projectWorkspaceSchema.default({
    pinned_module_ids: []
  })
});

export const cardReferenceSchema = z.object({
  target_id: z.string().min(1),
  relation: z.string().min(1)
});

export const worldManifestSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  summary: z.string().default(""),
  default_language: z.string().min(1),
  schema_version: z.literal(2),
  created_at: z.string().datetime(),
  updated_at: z.string().datetime(),
  dashboard: z
    .object({
      featured_card_ids: z.array(z.string()).default([]),
      highlighted_dimension_ids: z.array(z.string()).default([])
    })
    .default({
      featured_card_ids: [],
      highlighted_dimension_ids: []
    })
});

export const moduleSchema = z.object({
  id: z.string().min(1),
  type: moduleTypeSchema,
  title: z.string().min(1),
  summary: z.string().default(""),
  parent_id: z.string().nullable(),
  tags: z.array(z.string()),
  references: z.array(z.string()),
  constraints: z.array(z.string()),
  timeline: z
    .object({
      start: z.string().optional(),
      end: z.string().optional(),
      label: z.string().optional()
    })
    .optional(),
  status: moduleStatusSchema,
  content: z.string(),
  updated_at: z.string().datetime(),
  source: moduleSourceSchema
});

export const worldCardSchema = z.object({
  id: z.string().min(1),
  type: cardTypeSchema,
  title: z.string().min(1),
  summary: z.string().default(""),
  image_url: z.string().optional(),
  tags: z.array(z.string()).default([]),
  status: moduleStatusSchema.default("draft"),
  fields: z.record(z.string(), z.unknown()).default({}),
  references: z.array(cardReferenceSchema).default([]),
  updated_at: z.string().datetime(),
  source: moduleSourceSchema
});

export const dimensionNoteSchema = z.object({
  dimension_id: z.string().min(1),
  title: z.string().min(1),
  summary: z.string().default(""),
  linked_card_ids: z.array(z.string()).default([]),
  unresolved_questions: z.array(z.string()).default([]),
  updated_at: z.string().datetime()
});

const dimensionStructureListValueSchema = z.array(z.string());
const dimensionStructureFieldIdSchema = z.enum(sharedDimensionStructureFieldIds);
const dimensionEssaySectionIdSchema = z.enum(sharedDimensionEssaySectionIds);
const dimensionEvidenceGroupIdSchema = z.enum(sharedDimensionEvidenceGroupIds);
const dimensionEvidenceEntityKindSchema = z.enum(
  sharedDimensionEvidenceEntityKindIds
);
const dimensionTemplateIdSchema = z.enum(sharedDimensionTemplateIds);
const dimensionStructureTextFieldIdSchema = z.enum(
  sharedDimensionStructureTextFieldIds
);
const dimensionStructureListFieldIdSchema = z.enum(
  sharedDimensionStructureListFieldIds
);

export const dimensionStructureSchema = z
  .object({
    thesis: z.string(),
    current_conclusion: z.string(),
    preconditions: dimensionStructureListValueSchema,
    carriers: dimensionStructureListValueSchema,
    main_tensions: dimensionStructureListValueSchema,
    failure_effects: dimensionStructureListValueSchema,
    affects: z.array(dimensionTemplateIdSchema),
    depends_on: z.array(dimensionTemplateIdSchema),
    open_points: dimensionStructureListValueSchema
  })
  .strict();

export const dimensionEssaySchema = z
  .object({
    definition: z.string(),
    operation: z.string(),
    exceptions: z.string(),
    typical_scenes: z.string(),
    misreading: z.string(),
    narrative_value: z.string()
  })
  .strict();

export const dimensionReviewSchema = z.object({
  status: z.enum(["draft", "needs-review", "conflicted", "stable"]),
  progress: z.number().int().min(0).max(100),
  last_reviewed_at: z.string().datetime().optional(),
  issue_count: z.number().int().min(0).default(0)
}).strict();

export const dimensionEvidenceRowSchema = z.object({
  id: z.string().min(1),
  group_id: dimensionEvidenceGroupIdSchema,
  entity_id: z.string().min(1),
  entity_kind: dimensionEvidenceEntityKindSchema,
  note: z.string().default("")
}).strict();

const dimensionStructureTextSuggestionRowSchema = z
  .object({
    field_id: dimensionStructureTextFieldIdSchema,
    value: z.string(),
    reason: z.string().min(1)
  })
  .strict();

const dimensionStructureListSuggestionRowSchema = z
  .object({
    field_id: dimensionStructureListFieldIdSchema,
    value: dimensionStructureListValueSchema,
    reason: z.string().min(1)
  })
  .strict();

export const dimensionStructureSuggestionRowSchema = z.union([
  dimensionStructureTextSuggestionRowSchema,
  dimensionStructureListSuggestionRowSchema
]);

export const dimensionEssaySuggestionRowSchema = z
  .object({
    section_id: dimensionEssaySectionIdSchema,
    content: z.string().min(1),
    reason: z.string().min(1)
  })
  .strict();

export const dimensionEvidenceSuggestionRowSchema = z
  .object({
    entity_id: z.string().min(1),
    entity_kind: dimensionEvidenceEntityKindSchema,
    group_id: dimensionEvidenceGroupIdSchema,
    reason: z.string().min(1)
  })
  .strict();

export const dimensionSectionSchema = z
  .object({
    id: z.string().min(1),
    title: z.string().min(1),
    body: z.string().default(""),
    order: z.number().int().min(0),
    pinned: z.boolean().default(false),
    created_at: z.string().datetime()
  })
  .strict();

export const dimensionSectionSuggestionRowSchema = z
  .object({
    section_id: z.string().min(1),
    content: z.string().min(1),
    reason: z.string().min(1)
  })
  .strict();

export const dimensionSuggestionWorkspaceSchema = z.object({
  structure_suggestions: z.array(dimensionStructureSuggestionRowSchema).default([]),
  essay_suggestions: z.array(dimensionEssaySuggestionRowSchema).default([]),
  evidence_suggestions: z.array(dimensionEvidenceSuggestionRowSchema).default([]),
  section_suggestions: z.array(dimensionSectionSuggestionRowSchema).default([])
}).strict();

export const dimensionRecordSchema = z.object({
  dimension_id: dimensionTemplateIdSchema,
  title: z.string().min(1),
  summary: z.string().default(""),
  structure: dimensionStructureSchema,
  essay: dimensionEssaySchema,
  sections: z.array(dimensionSectionSchema).default([]),
  evidence: z.array(dimensionEvidenceRowSchema).default([]),
  review: dimensionReviewSchema,
  llm_workspace: dimensionSuggestionWorkspaceSchema.default({
    structure_suggestions: [],
    essay_suggestions: [],
    evidence_suggestions: [],
    section_suggestions: []
  }),
  updated_at: z.string().datetime()
}).strict();

export const cardPackSchema = z.object({
  id: z.string().min(1),
  template_id: z.string().min(1),
  title: z.string().min(1),
  card_ids: z.array(z.string()).min(1),
  note: z.string().default(""),
  status: z.enum(["draft", "ready", "archived"]).default("draft"),
  updated_at: z.string().datetime()
});

export const timelineEntrySchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  summary: z.string().default(""),
  order: z.number().int().default(0),
  updated_at: z.string().datetime()
});

const packGraphNodeTypeSchema = z.enum([
  "dimension-root",
  "reference-node",
  "character-ref",
  "region-ref",
  "timeline-ref",
  "event-ref",
  "faction-ref",
  "pack-output",
  "ai-skill-ref"
]);

export const packGraphNodeSchema = z.object({
  id: z.string().min(1),
  type: packGraphNodeTypeSchema,
  position: z.object({
    x: z.number(),
    y: z.number()
  }),
  ref_id: z.string().nullable(),
  ui: z.record(z.string(), z.unknown()).default({})
});

export const packGraphEdgeSchema = z.object({
  id: z.string().min(1),
  from: z.string().min(1),
  to: z.string().min(1),
  kind: z.string().default("default"),
  validation_state: z.enum(["valid", "warning", "ignored"]).default("valid")
});

export const packGraphDocumentSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  status: z.enum(["draft", "ready", "archived"]).default("draft"),
  root_node_id: z.string().min(1),
  output_node_id: z.string().min(1),
  nodes: z.array(packGraphNodeSchema),
  edges: z.array(packGraphEdgeSchema),
  viewport: z.object({
    x: z.number(),
    y: z.number(),
    zoom: z.number().positive()
  }),
  updated_at: z.string().datetime()
});

export const skillSchema = z.object({
  id: z.string().min(1),
  scope: z.enum(["card", "pack"]),
  title: z.string().min(1),
  prompt: z.string().min(1),
  output_format: z.enum(["markdown", "json"]),
  updated_at: z.string().datetime()
});

export const generationTaskSchema = z.object({
  id: z.string().min(1),
  scope: z.enum(["card", "pack", "pack-graph"]),
  target_id: z.string().min(1),
  skill_id: z.string().min(1),
  status: z.enum(["queued", "running", "completed", "failed"]),
  input_snapshot: z.record(z.string(), z.unknown()),
  suggestion_draft: z.record(z.string(), z.unknown()),
  updated_at: z.string().datetime()
});

export const storyPackExecutionInputSchema = z.object({
  graph_id: z.string().min(1),
  output_node_id: z.string().min(1),
  dimensions: z.record(z.string(), z.string()),
  character_ids: z.array(z.string()).default([]),
  region_ids: z.array(z.string()).default([]),
  timeline_ids: z.array(z.string()).default([]),
  event_ids: z.array(z.string()).default([]),
  faction_ids: z.array(z.string()).default([]),
  ai_skill_id: z.string().min(1),
  resolved_entities: z.record(z.string(), z.unknown()),
  warnings: z.array(z.string()).default([])
});

const scoreSchema = z.number().int().min(0).max(100);

export const entityKindSchema = z.enum(sharedDimensionEvidenceEntityKindIds);

export const characterSkillSchema = z.object({
  id: z.string().min(1),
  kind: z.literal("character-skill"),
  name: z.string().min(1),
  category: z.string().min(1),
  description: z.string().default(""),
  prerequisites: z.string().default(""),
  source: z.string().default(""),
  restrictions: z.string().default(""),
  created_at: z.string().datetime(),
  updated_at: z.string().datetime()
});

const characterBasicsSchema = z.object({
  aliases: z.array(z.string()).default([]),
  gender: z.string().default(""),
  age: z.string().default(""),
  identity: z.string().default(""),
  faction_ids: z.array(z.string()).default([]),
  origin_region_id: z.string().nullable(),
  race_or_type: z.string().default("")
});

const characterAppearanceSchema = z.object({
  description: z.string().default(""),
  body_shape: z.string().default(""),
  outfit: z.string().default(""),
  signature_items: z.array(z.string()).default([]),
  habits: z.string().default("")
});

const characterPersonalitySchema = z.object({
  traits: z.array(z.string()).default([]),
  core_desire: z.string().default(""),
  core_fear: z.string().default(""),
  belief: z.string().default(""),
  weakness: z.string().default(""),
  core_conflict: z.string().default("")
});

const characterBackgroundSchema = z.object({
  history: z.string().default(""),
  key_events: z.array(z.string()).default([]),
  trauma_or_turning_points: z.array(z.string()).default([]),
  current_position_origin: z.string().default("")
});

export const characterKnowledgeBindingScopeSchema = z.enum([
  "identity",
  "worldview",
  "common-sense",
  "specialized"
]);

export const characterKnowledgeBindingSchema = z.object({
  card_id: z.string().min(1),
  scope: characterKnowledgeBindingScopeSchema.default("worldview"),
  label: z.string().default(""),
  note: z.string().default("")
});

export const characterGridProfileFieldSchema = z.enum([
  "basics.identity",
  "basics.race_or_type",
  "basics.origin_region_id",
  "background.history",
  "background.key_events",
  "background.trauma_or_turning_points",
  "background.current_position_origin",
  "personality.belief",
  "personality.core_desire",
  "personality.core_fear",
  "personality.weakness",
  "personality.core_conflict",
  "current_state.current_situation",
  "current_state.mental_state",
  "current_state.physical_state",
  "appearance.description",
  "appearance.outfit",
  "appearance.signature_items"
]);

export const characterGridContainerKindSchema = z.enum(["items", "knowledge", "mixed"]);

export const characterGridContainerSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  kind: characterGridContainerKindSchema.default("mixed"),
  columns: z.number().int().min(1).max(24).default(8),
  rows: z.number().int().min(1).max(200).default(8),
  note: z.string().default("")
});

export const characterGridEntryTypeSchema = z.enum(["item", "knowledge"]);

export const characterGridEntityKindSchema = z.enum([
  ...sharedDimensionEvidenceEntityKindIds,
  "dimension",
  "dimension-section"
]);

export const characterGridEntrySourceSchema = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("card"),
    card_id: z.string().min(1)
  }),
  z.object({
    kind: z.literal("entity"),
    entity_id: z.string().min(1),
    entity_kind: characterGridEntityKindSchema
  }),
  z.object({
    kind: z.literal("profile"),
    profile_field: characterGridProfileFieldSchema
  }),
  z.object({
    kind: z.literal("text")
  })
]);

export const characterGridEntrySchema = z.object({
  id: z.string().min(1),
  entry_type: characterGridEntryTypeSchema.default("knowledge"),
  container_id: z.string().min(1),
  x: z.number().int().min(0).default(0),
  y: z.number().int().min(0).default(0),
  width: z.number().int().min(1).max(4).default(1),
  height: z.number().int().min(1).max(4).default(1),
  title: z.string().default(""),
  summary: z.string().default(""),
  note: z.string().default(""),
  tags: z.array(z.string()).default([]),
  quantity: z.number().int().min(1).default(1),
  knowledge_scope: characterKnowledgeBindingScopeSchema.optional(),
  source: characterGridEntrySourceSchema
});

export const characterGridInventorySchema = z.object({
  version: z.literal(1).default(1),
  containers: z.array(characterGridContainerSchema).default([]),
  entries: z.array(characterGridEntrySchema).default([])
});

export const characterProfileSchema = z.object({
  id: z.string().min(1),
  kind: z.literal("character"),
  name: z.string(),
  summary: z.string().default(""),
  status: moduleStatusSchema,
  basics: characterBasicsSchema,
  appearance: characterAppearanceSchema,
  personality: characterPersonalitySchema,
  background: characterBackgroundSchema,
  relationships: z
    .array(
      z.object({
        target_entity_id: z.string().min(1),
        relation_type: z.string().min(1),
        attitude: z.string().default(""),
        description: z.string().default("")
      })
    )
    .default([]),
  attributes: z.object({
    strength: scoreSchema,
    constitution: scoreSchema.default(0),
    technique: scoreSchema,
    intelligence: scoreSchema,
    faith: scoreSchema,
    charisma: scoreSchema
  }),
  current_state: z.object({
    physical_state: z.string().default(""),
    mental_state: z.string().default(""),
    disability_or_abnormality: z.string().default(""),
    current_situation: z.string().default("")
  }),
  knowledge_bindings: z.array(characterKnowledgeBindingSchema).default([]),
  grid_inventory: characterGridInventorySchema.default({
    version: 1,
    containers: [],
    entries: []
  }),
  resources: z.object({
    wealth: z.string().default("")
  }),
  vitals: z.object({
    hp_current: z.number().int().min(0),
    hp_max: z.number().int().min(0),
    mp_current: z.number().int().min(0),
    mp_max: z.number().int().min(0)
  }),
  skills: z
    .array(
      z.object({
        skill_id: z.string().min(1),
        value: scoreSchema,
        description: z.string().default("")
      })
    )
    .default([]),
  image_url: z.string().optional(),
  inventory: z
    .array(
      z.object({
        item_id: z.string().min(1),
        quantity: z.number().int().min(1).default(1),
        note: z.string().default("")
      })
    )
    .default([]),
  created_at: z.string().datetime(),
  updated_at: z.string().datetime()
});

export const aiSkillEntitySchema = z.object({
  id: z.string().min(1),
  kind: z.literal("ai-skill"),
  title: z.string().min(1),
  prompt: z.string().min(1),
  output_format: z.enum(["markdown", "json"]),
  updated_at: z.string().datetime()
});

export const entityIndexEntrySchema = z.object({
  id: z.string().min(1),
  kind: entityKindSchema,
  name: z.string().min(1),
  summary: z.string().default(""),
  status: moduleStatusSchema.optional()
});

export type ProjectWorkspace = z.infer<typeof projectWorkspaceSchema>;
export type AppSettings = z.infer<typeof appSettingsSchema>;
export type ProjectManifest = z.infer<typeof projectManifestSchema>;
export type WorldModule = z.infer<typeof moduleSchema>;
export type CardType = z.infer<typeof cardTypeSchema>;
export type CardReference = z.infer<typeof cardReferenceSchema>;
export type WorldManifest = z.infer<typeof worldManifestSchema>;
export type WorldCard = z.infer<typeof worldCardSchema>;
export type DimensionNote = z.infer<typeof dimensionNoteSchema>;
export type DimensionReview = z.infer<typeof dimensionReviewSchema>;
export type DimensionEvidenceRow = z.infer<typeof dimensionEvidenceRowSchema>;
export type DimensionSection = z.infer<typeof dimensionSectionSchema>;
export type DimensionSuggestionWorkspace = z.infer<
  typeof dimensionSuggestionWorkspaceSchema
>;
export type DimensionRecord = z.infer<typeof dimensionRecordSchema>;
export type CardPack = z.infer<typeof cardPackSchema>;
export type TimelineEntry = z.infer<typeof timelineEntrySchema>;
export type PackGraphNode = z.infer<typeof packGraphNodeSchema>;
export type PackGraphEdge = z.infer<typeof packGraphEdgeSchema>;
export type PackGraphDocument = z.infer<typeof packGraphDocumentSchema>;
export type Skill = z.infer<typeof skillSchema>;
export type GenerationTask = z.infer<typeof generationTaskSchema>;
export type StoryPackExecutionInput = z.infer<typeof storyPackExecutionInputSchema>;
export type EntityKind = z.infer<typeof entityKindSchema>;
export type CharacterSkill = z.infer<typeof characterSkillSchema>;
export type CharacterKnowledgeBindingScope = z.infer<
  typeof characterKnowledgeBindingScopeSchema
>;
export type CharacterKnowledgeBinding = z.infer<typeof characterKnowledgeBindingSchema>;
export type CharacterGridProfileField = z.infer<typeof characterGridProfileFieldSchema>;
export type CharacterGridContainerKind = z.infer<typeof characterGridContainerKindSchema>;
export type CharacterGridContainer = z.infer<typeof characterGridContainerSchema>;
export type CharacterGridEntryType = z.infer<typeof characterGridEntryTypeSchema>;
export type CharacterGridEntityKind = z.infer<typeof characterGridEntityKindSchema>;
export type CharacterGridEntrySource = z.infer<typeof characterGridEntrySourceSchema>;
export type CharacterGridEntry = z.infer<typeof characterGridEntrySchema>;
export type CharacterGridInventory = z.infer<typeof characterGridInventorySchema>;
export type CharacterProfile = z.infer<typeof characterProfileSchema>;
export type AiSkillEntity = z.infer<typeof aiSkillEntitySchema>;
export type EntityIndexEntry = z.infer<typeof entityIndexEntrySchema>;
