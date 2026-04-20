import { z } from "zod";

export const companionRoleSchema = z.enum(["user", "assistant"]);
export const companionMemoryKindSchema = z.enum(["persona", "dialogue", "diary"]);
export const companionDialogueReferenceFieldSchema = z.enum([
  "title",
  "scene",
  "time_label",
  "participants"
]);

export const companionDialogueReferenceSchema = z.object({
  entity_id: z.string().min(1),
  kind: z.string().min(1),
  name: z.string().min(1),
  field: companionDialogueReferenceFieldSchema
});

export const companionDialogueMetadataSchema = z.object({
  title: z.string().default(""),
  scene: z.string().default(""),
  time_label: z.string().default(""),
  participants: z.string().default(""),
  story_direction: z.string().default(""),
  auto_turn_limit: z.number().int().min(1).max(100).default(8),
  references: z.array(companionDialogueReferenceSchema).default([])
});

export const companionTurnPartSchema = z
  .object({
    action: z.string().default(""),
    speech: z.string().default("")
  })
  .refine(
    (value) => value.action.trim().length > 0 || value.speech.trim().length > 0,
    {
      message: "At least one of action or speech is required."
    }
  );

export const companionMessageSchema = z
  .object({
    id: z.string().min(1),
    role: companionRoleSchema,
    action: z.string().optional(),
    speech: z.string().optional(),
    content: z.string().optional(),
    created_at: z.string().datetime()
  })
  .transform((value) => ({
    id: value.id,
    role: value.role,
    action: typeof value.action === "string" ? value.action : "",
    speech:
      typeof value.speech === "string"
        ? value.speech
        : typeof value.content === "string"
          ? value.content
          : "",
    created_at: value.created_at
  }))
  .pipe(
    z.object({
      id: z.string().min(1),
      role: companionRoleSchema,
      action: z.string(),
      speech: z.string(),
      created_at: z.string().datetime()
    })
  )
  .refine(
    (value) => value.action.trim().length > 0 || value.speech.trim().length > 0,
    {
      message: "At least one of action or speech is required."
    }
  );

export const companionReactiveCarryoverKindSchema = z.enum([
  "goal",
  "tension",
  "hook",
  "force",
  "note"
]);

export const companionReactiveCarryoverSchema = z.object({
  id: z.string().min(1),
  kind: companionReactiveCarryoverKindSchema,
  summary: z.string().min(1),
  source: z.enum(["audit", "director", "momentum", "scene", "carry-forward"]),
  prominence: z.number().min(0).max(1).default(0.5),
  related_atom_ids: z.array(z.string()).default([])
});

export const companionReactiveSessionMoveSchema = z.object({
  id: z.string().min(1),
  type: z.string().min(1),
  summary: z.string().min(1)
});

export const companionReactiveStoryStatusSchema = z.enum(["ongoing", "closing", "ended"]);
export const companionReactiveTerminationKindSchema = z.enum([
  "none",
  "budget",
  "resolution",
  "catastrophe",
  "dead-end"
]);

export const companionReactiveAutoTurnBudgetSchema = z.object({
  max_turns: z.number().int().min(1).default(8),
  remaining_turns: z.number().int().min(0).default(8),
  exhausted: z.boolean().default(false)
});

export const companionReactiveTerminationSchema = z.object({
  should_stop: z.boolean().default(false),
  kind: companionReactiveTerminationKindSchema.default("none"),
  reason: z.string().default(""),
  signals: z.array(z.string()).default([])
});

export const companionReactiveSessionStateSchema = z.object({
  version: z.literal(1).default(1),
  updated_at: z.string().datetime(),
  turn_count: z.number().int().min(0).default(0),
  last_outcome_gate: z.enum(["pass", "mixed", "fail"]).default("mixed"),
  story_status: companionReactiveStoryStatusSchema.default("ongoing"),
  auto_turn_budget: companionReactiveAutoTurnBudgetSchema.default({
    max_turns: 8,
    remaining_turns: 8,
    exhausted: false
  }),
  termination: companionReactiveTerminationSchema.default({
    should_stop: false,
    kind: "none",
    reason: "",
    signals: []
  }),
  pressure_memory: z
    .object({
      danger: z.number().min(0).max(1).default(0),
      urgency: z.number().min(0).max(1).default(0),
      hostility: z.number().min(0).max(1).default(0),
      uncertainty: z.number().min(0).max(1).default(0)
    })
    .default({
      danger: 0,
      urgency: 0,
      hostility: 0,
      uncertainty: 0
    }),
  scene_theses: z.array(z.string().min(1)).default([]),
  carryovers: z.array(companionReactiveCarryoverSchema).default([]),
  chosen_director_beat: companionReactiveSessionMoveSchema.optional(),
  chosen_momentum: companionReactiveSessionMoveSchema.optional()
});

export const companionSessionSchema = z.object({
  id: z.string().min(1),
  character_id: z.string().min(1),
  created_at: z.string().datetime(),
  updated_at: z.string().datetime(),
  metadata: companionDialogueMetadataSchema.default({
    title: "",
    scene: "",
    time_label: "",
    participants: "",
    story_direction: "",
    auto_turn_limit: 8,
    references: []
  }),
  messages: z.array(companionMessageSchema).default([]),
  reactive_state: companionReactiveSessionStateSchema.optional()
});

export const companionDialogueSummarySchema = z.object({
  id: z.string().min(1),
  character_id: z.string().min(1),
  title: z.string().min(1),
  scene: z.string().default(""),
  time_label: z.string().default(""),
  participants: z.string().default(""),
  references: z.array(companionDialogueReferenceSchema).default([]),
  message_count: z.number().int().min(0),
  last_preview: z.string().default(""),
  created_at: z.string().datetime(),
  updated_at: z.string().datetime()
});

export const companionMemorySchema = z.object({
  id: z.string().min(1),
  character_id: z.string().min(1),
  session_id: z.string().optional(),
  kind: companionMemoryKindSchema,
  source: z.string().min(1),
  title: z.string().min(1),
  text: z.string().min(1),
  tags: z.array(z.string()).default([]),
  created_at: z.string().datetime(),
  updated_at: z.string().datetime()
});

export const companionMemoryQuerySchema = z.object({
  text: z.string().min(1),
  tags: z.array(z.string()).default([]),
  session_id: z.string().optional(),
  limit: z.number().int().min(1).max(12).default(6)
});

export const companionMemoryHitSchema = z.object({
  memory: companionMemorySchema,
  score: z.number(),
  reasons: z.array(z.string()).default([]),
  stage: z.enum(["surface", "residual", "association", "rerank"]).optional(),
  matched_terms: z.array(z.string()).default([])
});

export const companionContextBlockSchema = z.object({
  label: z.string().min(1),
  source: z.string().min(1),
  text: z.string().min(1)
});

export const companionJudgmentToolNameSchema = z.enum([
  "character-attributes",
  "character-skills",
  "location-knowledge",
  "faction-knowledge",
  "world-rules",
  "identity-knowledge",
  "common-sense-knowledge",
  "relationship-judgment",
  "reaction-evaluation"
]);

export const companionJudgmentToolGroupSchema = z.enum([
  "capability",
  "environment",
  "social",
  "normative",
  "identity",
  "adjudication"
]);

export const companionJudgmentToolOutputSchema = z.object({
  label: z.string().min(1),
  source: z.string().min(1),
  text: z.string().min(1),
  score: z.number().default(0),
  tags: z.array(z.string()).default([]),
  aggregate_score: z.number().min(0).max(1).optional(),
  outcome: z.enum(["pass", "mixed", "fail"]).optional(),
  aspect_scores: z.record(z.number().min(0).max(1)).default({})
});

export const companionJudgmentToolCallSchema = z.object({
  tool_name: companionJudgmentToolNameSchema,
  status: z.enum(["executed", "skipped"]).default("executed"),
  reason: z.string().default(""),
  query: z.string().default(""),
  inputs: z
    .object({
      tags: z.array(z.string()).default([]),
      entity_ids: z.array(z.string()).default([]),
      attribute_ids: z.array(z.string()).default([]),
      skill_ids: z.array(z.string()).default([])
    })
    .default({
      tags: [],
      entity_ids: [],
      attribute_ids: [],
      skill_ids: []
    }),
  outputs: z.array(companionJudgmentToolOutputSchema).default([])
});

export const companionJudgmentToolPolicyDecisionSchema = z.object({
  tool_name: companionJudgmentToolNameSchema,
  group: companionJudgmentToolGroupSchema,
  priority: z.number().int().min(0),
  allowed: z.boolean(),
  score: z.number().min(0).default(0),
  reasons: z.array(z.string()).default([])
});

export const companionJudgmentToolPolicySchema = z.object({
  query: z.string().default(""),
  focus_tags: z.array(z.string()).default([]),
  active_groups: z.array(companionJudgmentToolGroupSchema).default([]),
  decisions: z.array(companionJudgmentToolPolicyDecisionSchema).default([])
});

export const companionQuerySegmentSchema = z.object({
  id: z.string().min(1),
  text: z.string().min(1),
  tokens: z.array(z.string()).default([]),
  layer: z.enum(["core", "residual"])
});

export const companionCognitionSignalSchema = z.object({
  logic_depth: z.number().min(0).max(1),
  resonance: z.number().min(0).max(1),
  ambiguity: z.number().min(0).max(1),
  worldview: z.enum(["factual", "emotional", "social", "action", "mixed"])
});

export const companionRecallPlanSchema = z.object({
  core_tags: z.array(z.string()).default([]),
  expanded_tags: z.array(z.string()).default([]),
  segments: z.array(companionQuerySegmentSchema).default([]),
  stages: z
    .array(z.enum(["surface", "residual", "association", "rerank"]))
    .default(["surface", "residual", "association", "rerank"])
});

export const companionRecallStageSchema = z.object({
  stage: z.enum(["surface", "residual", "association", "rerank"]),
  hits: z.array(companionMemoryHitSchema).default([])
});

export const companionRecallTraceSchema = z.object({
  signal: companionCognitionSignalSchema,
  plan: companionRecallPlanSchema,
  stages: z.array(companionRecallStageSchema).default([])
});

export const companionKnowledgeAtomSchema = z.object({
  id: z.string().min(1),
  world_id: z.string().min(1),
  scope: z.enum(["objective", "subjective", "scene", "narrative"]),
  kind: z.enum([
    "entity",
    "fact",
    "event",
    "rule",
    "affordance",
    "belief",
    "goal",
    "tension",
    "state"
  ]),
  entity_type: z
    .enum(["character", "location", "faction", "item", "creature", "rule", "event"])
    .optional(),
  title: z.string().min(1),
  canonical_text: z.string().min(1),
  surface_text: z.string().min(1),
  affordance_text: z.string().default(""),
  tags: z.array(z.string()).default([]),
  semantic_tags: z.array(z.string()).default([]),
  affordance_tags: z.array(z.string()).default([]),
  source_refs: z.array(z.string()).default([]),
  confidence: z.number().min(0).max(1).default(0.7),
  time_validity: z
    .object({
      from: z.string().optional(),
      to: z.string().optional()
    })
    .optional()
});

export const companionAtomEdgeSchema = z.object({
  id: z.string().min(1),
  from_atom_id: z.string().min(1),
  to_atom_id: z.string().min(1),
  relation: z.enum([
    "is_a",
    "part_of",
    "located_in",
    "inhabits",
    "guards",
    "owns",
    "causes",
    "requires",
    "suggests",
    "rumored_with",
    "opposes",
    "desires",
    "fears",
    "knows",
    "misunderstands",
    "can_lead_to"
  ]),
  weight: z.number().min(0).max(1).default(0.5),
  directional: z.boolean().default(true)
});

export const companionScenePressureSchema = z.object({
  danger: z.number().min(0).max(1).default(0),
  urgency: z.number().min(0).max(1).default(0),
  hostility: z.number().min(0).max(1).default(0),
  uncertainty: z.number().min(0).max(1).default(0)
});

export const companionSceneStateSchema = z.object({
  scene_id: z.string().min(1),
  world_id: z.string().min(1),
  location_atom_ids: z.array(z.string()).default([]),
  participant_ids: z.array(z.string()).default([]),
  visible_atom_ids: z.array(z.string()).default([]),
  active_goal_ids: z.array(z.string()).default([]),
  active_tension_ids: z.array(z.string()).default([]),
  recent_event_ids: z.array(z.string()).default([]),
  turn_index: z.number().int().min(0).default(0),
  pressure: companionScenePressureSchema.default({
    danger: 0,
    urgency: 0,
    hostility: 0,
    uncertainty: 0
  })
});

export const companionCharacterCognitiveStateSchema = z.object({
  character_id: z.string().min(1),
  known_atom_ids: z.array(z.string()).default([]),
  belief_atom_ids: z.array(z.string()).default([]),
  active_goal_ids: z.array(z.string()).default([]),
  active_fear_ids: z.array(z.string()).default([]),
  relationship_bias: z.record(z.number().min(-1).max(1)).default({}),
  curiosity: z.number().min(0).max(1).default(0.5),
  aggression: z.number().min(0).max(1).default(0.5),
  greed: z.number().min(0).max(1).default(0.5),
  caution: z.number().min(0).max(1).default(0.5)
});

export const companionReactiveGraphSummarySchema = z.object({
  atom_count: z.number().int().min(0).default(0),
  edge_count: z.number().int().min(0).default(0),
  atoms_by_scope: z.record(z.number().int().min(0)).default({}),
  atoms_by_kind: z.record(z.number().int().min(0)).default({})
});

export const companionReactiveRetrievalHitSchema = z.object({
  atom_id: z.string().min(1),
  title: z.string().min(1),
  scope: companionKnowledgeAtomSchema.shape.scope,
  kind: companionKnowledgeAtomSchema.shape.kind,
  score: z.number().min(0),
  reasons: z.array(z.string()).default([])
});

export const companionReactiveRetrievalDebugSchema = z.object({
  query_text: z.string().min(1),
  seed_hits: z.array(companionReactiveRetrievalHitSchema).default([]),
  objective_hits: z.array(companionReactiveRetrievalHitSchema).default([]),
  subjective_hits: z.array(companionReactiveRetrievalHitSchema).default([]),
  scene_hits: z.array(companionReactiveRetrievalHitSchema).default([]),
  affordance_hits: z.array(companionReactiveRetrievalHitSchema).default([])
});

export const companionAssociativeChainNodeSchema = z.object({
  atom_id: z.string().min(1),
  title: z.string().min(1),
  scope: companionKnowledgeAtomSchema.shape.scope,
  kind: companionKnowledgeAtomSchema.shape.kind,
  source: z.enum(["seed", "dense", "graph", "affordance", "narrative"]),
  local_score: z.number(),
  cumulative_score: z.number(),
  novelty: z.number().min(0).max(1),
  scene_fit: z.number().min(0).max(1),
  character_fit: z.number().min(0).max(1),
  dramatic_value: z.number().min(0).max(1)
});

export const companionAssociativeChainSchema = z.object({
  id: z.string().min(1),
  mode: z.enum(["objective", "narrative", "subjective", "hybrid"]),
  nodes: z.array(companionAssociativeChainNodeSchema).default([]),
  alive: z.boolean().default(true),
  cumulative_score: z.number().default(0)
});

export const companionReactiveChainDebugSchema = z.object({
  active_chains: z.array(companionAssociativeChainSchema).default([]),
  pruned_chain_ids: z.array(z.string()).default([]),
  selected_chain_ids: z.array(z.string()).default([])
});

export const companionJudgmentVectorSchema = z.object({
  feasibility: z.number().min(0).max(1),
  willingness: z.number().min(0).max(1),
  knowledge_confidence: z.number().min(0).max(1),
  risk: z.number().min(0).max(1),
  social_pressure: z.number().min(0).max(1),
  continuity_fit: z.number().min(0).max(1),
  narrative_push: z.number().min(0).max(1)
});

export const companionReactiveAuditDebugSchema = z.object({
  candidate: z.string().min(1),
  judgment_vector: companionJudgmentVectorSchema,
  hard_constraints: z.array(z.string()).default([]),
  soft_pressures: z.array(z.string()).default([]),
  consequence_preview: z.array(z.string()).default([]),
  opposed_checks: z
    .array(
      z.object({
        actor: z.string().min(1),
        target: z.string().min(1),
        axis: z.string().min(1),
        actor_score_hint: z.number().min(0).max(1),
        target_score_hint: z.number().min(0).max(1)
      })
    )
    .default([]),
  outcome_gate: z.enum(["pass", "mixed", "fail"])
});

export const companionMomentumCandidateSchema = z.object({
  id: z.string().min(1),
  type: z.enum([
    "question",
    "counteroffer",
    "threat",
    "probe",
    "withdraw",
    "conflict",
    "recruitment",
    "expedition",
    "reveal",
    "treasure-hook"
  ]),
  summary: z.string().min(1),
  based_on_atoms: z.array(z.string()).default([]),
  based_on_chains: z.array(z.string()).default([]),
  narrative_push: z.number().min(0).max(1),
  plausibility: z.number().min(0).max(1),
  risk: z.number().min(0).max(1)
});

export const companionReactiveMomentumDebugSchema = z.object({
  candidates: z.array(companionMomentumCandidateSchema).default([]),
  chosen_candidate_id: z.string().optional(),
  chosen_reason: z.string().default("")
});

export const companionReactiveDirectorBeatSchema = z.object({
  id: z.string().min(1),
  type: z.enum([
    "probe",
    "countermove",
    "expedition",
    "reveal",
    "social-shift",
    "cooldown",
    "pressure",
    "resolution",
    "catastrophe"
  ]),
  summary: z.string().min(1),
  grounded_in_atoms: z.array(z.string()).default([]),
  groundedness: z.number().min(0).max(1),
  novelty: z.number().min(0).max(1),
  tension_delta: z.number().min(-1).max(1),
  terminal: z.boolean().default(false)
});

export const companionReactiveDirectorDebugSchema = z.object({
  scene_thesis: z.string().min(1),
  active_forces: z.array(z.string()).default([]),
  latent_hooks: z.array(z.string()).default([]),
  candidate_beats: z.array(companionReactiveDirectorBeatSchema).default([]),
  chosen_beat_id: z.string().optional(),
  chosen_reason: z.string().default(""),
  story_status: companionReactiveStoryStatusSchema.default("ongoing"),
  should_auto_continue: z.boolean().default(true),
  termination_signals: z.array(z.string()).default([])
});

export const companionReactiveTraceSchema = z.object({
  graph_summary: companionReactiveGraphSummarySchema,
  scene_state: companionSceneStateSchema,
  character_state: companionCharacterCognitiveStateSchema.optional(),
  retrieval: companionReactiveRetrievalDebugSchema,
  chains: companionReactiveChainDebugSchema,
  audit: companionReactiveAuditDebugSchema,
  director: companionReactiveDirectorDebugSchema,
  momentum: companionReactiveMomentumDebugSchema,
  session_state_before: companionReactiveSessionStateSchema.optional(),
  session_state_after: companionReactiveSessionStateSchema.optional()
});

export const companionDebugTraceSchema = z.object({
  provider: z.string().min(1),
  model: z.string().min(1),
  memory_query: companionMemoryQuerySchema,
  tool_policy: companionJudgmentToolPolicySchema,
  judgment_calls: z.array(companionJudgmentToolCallSchema).default([]),
  memory_hits: z.array(companionMemoryHitSchema),
  context_blocks: z.array(companionContextBlockSchema),
  system_prompt: z.string().min(1),
  recall_trace: companionRecallTraceSchema.optional(),
  reactive_trace: companionReactiveTraceSchema.optional()
});

export type CompanionRole = z.infer<typeof companionRoleSchema>;
export type CompanionMemoryKind = z.infer<typeof companionMemoryKindSchema>;
export type CompanionDialogueReferenceField = z.infer<
  typeof companionDialogueReferenceFieldSchema
>;
export type CompanionDialogueReference = z.infer<typeof companionDialogueReferenceSchema>;
export type CompanionDialogueMetadata = z.infer<typeof companionDialogueMetadataSchema>;
export type CompanionTurnPart = z.infer<typeof companionTurnPartSchema>;
export type CompanionMessage = z.infer<typeof companionMessageSchema>;
export type CompanionReactiveCarryoverKind = z.infer<typeof companionReactiveCarryoverKindSchema>;
export type CompanionReactiveCarryover = z.infer<typeof companionReactiveCarryoverSchema>;
export type CompanionReactiveSessionMove = z.infer<typeof companionReactiveSessionMoveSchema>;
export type CompanionReactiveStoryStatus = z.infer<typeof companionReactiveStoryStatusSchema>;
export type CompanionReactiveTerminationKind = z.infer<
  typeof companionReactiveTerminationKindSchema
>;
export type CompanionReactiveAutoTurnBudget = z.infer<
  typeof companionReactiveAutoTurnBudgetSchema
>;
export type CompanionReactiveTermination = z.infer<typeof companionReactiveTerminationSchema>;
export type CompanionReactiveSessionState = z.infer<typeof companionReactiveSessionStateSchema>;
export type CompanionSession = z.infer<typeof companionSessionSchema>;
export type CompanionDialogueSummary = z.infer<typeof companionDialogueSummarySchema>;
export type CompanionMemory = z.infer<typeof companionMemorySchema>;
export type CompanionMemoryQuery = z.infer<typeof companionMemoryQuerySchema>;
export type CompanionMemoryHit = z.infer<typeof companionMemoryHitSchema>;
export type CompanionContextBlock = z.infer<typeof companionContextBlockSchema>;
export type CompanionJudgmentToolName = z.infer<typeof companionJudgmentToolNameSchema>;
export type CompanionJudgmentToolGroup = z.infer<typeof companionJudgmentToolGroupSchema>;
export type CompanionJudgmentToolOutput = z.infer<typeof companionJudgmentToolOutputSchema>;
export type CompanionJudgmentToolCall = z.infer<typeof companionJudgmentToolCallSchema>;
export type CompanionJudgmentToolPolicyDecision = z.infer<
  typeof companionJudgmentToolPolicyDecisionSchema
>;
export type CompanionJudgmentToolPolicy = z.infer<typeof companionJudgmentToolPolicySchema>;
export type CompanionQuerySegment = z.infer<typeof companionQuerySegmentSchema>;
export type CompanionCognitionSignal = z.infer<typeof companionCognitionSignalSchema>;
export type CompanionRecallPlan = z.infer<typeof companionRecallPlanSchema>;
export type CompanionRecallStage = z.infer<typeof companionRecallStageSchema>;
export type CompanionRecallTrace = z.infer<typeof companionRecallTraceSchema>;
export type CompanionKnowledgeAtom = z.infer<typeof companionKnowledgeAtomSchema>;
export type CompanionAtomEdge = z.infer<typeof companionAtomEdgeSchema>;
export type CompanionScenePressure = z.infer<typeof companionScenePressureSchema>;
export type CompanionSceneState = z.infer<typeof companionSceneStateSchema>;
export type CompanionCharacterCognitiveState = z.infer<
  typeof companionCharacterCognitiveStateSchema
>;
export type CompanionReactiveGraphSummary = z.infer<
  typeof companionReactiveGraphSummarySchema
>;
export type CompanionReactiveRetrievalHit = z.infer<
  typeof companionReactiveRetrievalHitSchema
>;
export type CompanionReactiveRetrievalDebug = z.infer<
  typeof companionReactiveRetrievalDebugSchema
>;
export type CompanionAssociativeChainNode = z.infer<
  typeof companionAssociativeChainNodeSchema
>;
export type CompanionAssociativeChain = z.infer<typeof companionAssociativeChainSchema>;
export type CompanionReactiveChainDebug = z.infer<
  typeof companionReactiveChainDebugSchema
>;
export type CompanionJudgmentVector = z.infer<typeof companionJudgmentVectorSchema>;
export type CompanionReactiveAuditDebug = z.infer<
  typeof companionReactiveAuditDebugSchema
>;
export type CompanionMomentumCandidate = z.infer<typeof companionMomentumCandidateSchema>;
export type CompanionReactiveMomentumDebug = z.infer<
  typeof companionReactiveMomentumDebugSchema
>;
export type CompanionReactiveDirectorBeat = z.infer<
  typeof companionReactiveDirectorBeatSchema
>;
export type CompanionReactiveDirectorDebug = z.infer<
  typeof companionReactiveDirectorDebugSchema
>;
export type CompanionReactiveTrace = z.infer<typeof companionReactiveTraceSchema>;
export type CompanionDebugTrace = z.infer<typeof companionDebugTraceSchema>;
