import { z } from "zod";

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
  "faction",
  "character",
  "event",
  "rule",
  "custom",
  "ability"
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

export const entityKindSchema = z.enum([
  "character",
  "region",
  "faction",
  "event",
  "rule",
  "character-skill",
  "ai-skill"
]);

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
export type CharacterProfile = z.infer<typeof characterProfileSchema>;
export type AiSkillEntity = z.infer<typeof aiSkillEntitySchema>;
export type EntityIndexEntry = z.infer<typeof entityIndexEntrySchema>;
