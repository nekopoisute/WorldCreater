import type {
  DimensionRecord,
  DimensionReview,
  DimensionSuggestionWorkspace
} from "@world/domain";

export type WorldSummary = {
  id: string;
  title: string;
  summary: string;
  updated_at?: string;
};

export type WorldMapRecord = {
  id: string;
  world_id: string;
  title: string;
  seed: number;
  style: "parchment" | "ink" | "painted";
  viewport: {
    width: number;
    height: number;
  };
  landmasses: Array<{
    id: string;
    grid: {
      origin_x: number;
      origin_y: number;
      cell_size: number;
      width: number;
      height: number;
      cells: number[];
    };
    points?: Array<[number, number]>;
  }>;
  river_layer: {
    stamps: Array<{
      x: number;
      y: number;
      radius: number;
      flow: number;
      jitterSeed: number;
    }>;
  };
  regions: Array<{
    id: string;
    polygon: Array<[number, number]>;
    name?: string;
    color?: string;
    grid?: {
      origin_x: number;
      origin_y: number;
      cell_size: number;
      width: number;
      height: number;
      cells: number[];
    };
    card_id?: string;
  }>;
  markers: Array<{
    id: string;
    kind: "city" | "mountain" | "ruin" | "port" | "landmark";
    x: number;
    y: number;
    name?: string;
    card_id?: string;
  }>;
  settlements: Array<{
    id: string;
    kind: "city" | "town" | "village" | "port";
    x: number;
    y: number;
    name?: string;
    card_id?: string;
  }>;
  resources: Array<{
    id: string;
    kind: "mine" | "farm" | "forest" | "quarry" | "ruin" | "landmark";
    x: number;
    y: number;
    name?: string;
    card_id?: string;
  }>;
  labels: Array<{
    id: string;
    text: string;
    x: number;
    y: number;
    target_id?: string;
  }>;
  assets: Array<{
    id: string;
    kind: string;
    url: string;
    x: number;
    y: number;
    scale: number;
    card_id?: string;
  }>;
  updated_at?: string;
};

export type CreateWorldMapInput = {
  title: string;
  style?: WorldMapRecord["style"];
  seed?: number;
  viewport?: WorldMapRecord["viewport"];
};

export type SuggestMapNamesInput = {
  target: "map" | "marker" | "settlement" | "resource" | "label";
  count?: number;
  marker_kind?: WorldMapRecord["markers"][number]["kind"];
  context?: string;
};

export type SuggestMapNamesResult = {
  names: string[];
};

export type GenerateMapFeaturesInput = {
  feature: "mountains" | "cities";
  count?: number;
  context?: string;
};

export type GenerateMapFeaturesResult = {
  markers: WorldMapRecord["markers"];
  settlements: WorldMapRecord["settlements"];
  resources: WorldMapRecord["resources"];
  labels: WorldMapRecord["labels"];
};

export type AppSettingsInput = {
  provider: "fake" | "openai-compatible";
  baseUrl: string;
  model: string;
  apiKey: string;
  preset: "custom" | "crazyrouter";
  comfyui_url: string;
  image_model: string;
  image_base_url?: string;
  image_api_key?: string;
};

export type AppSettingsRecord = AppSettingsInput & {
  updated_at: string;
};

export type DimensionGroup = {
  id: string;
  label: string;
  items: Array<{
    id: string;
    title: string;
    progress: number;
    linked_cards: number;
    unresolved: number;
  }>;
};

export type WorldCardRecord = {
  id: string;
  type: string;
  title: string;
  summary: string;
  image_url?: string;
  tags: string[];
  status: "draft" | "stable" | "conflicted";
  fields: Record<string, unknown>;
  references: Array<{ target_id: string; relation: string }>;
  updated_at?: string;
  source: {
    kind: string;
    created_at: string;
  };
};

export type DimensionRecordRecord = Omit<DimensionRecord, "updated_at"> & {
  updated_at?: string;
};

export type DimensionRecordSaveInput = Omit<
  DimensionRecordRecord,
  "updated_at" | "dimension_id" | "review"
> & {
  review?: DimensionReview;
  llm_workspace: DimensionSuggestionWorkspace;
};

export type DimensionSuggestionResult = Pick<
  DimensionSuggestionWorkspace,
  | "structure_suggestions"
  | "essay_suggestions"
  | "evidence_suggestions"
  | "section_suggestions"
>;

export type TimelineEntryRecord = {
  id: string;
  title: string;
  summary: string;
  order: number;
  updated_at?: string;
};

export type CardPackRecord = {
  id: string;
  template_id: string;
  title: string;
  card_ids: string[];
  note: string;
  status: "draft" | "ready" | "archived";
  updated_at?: string;
};

export type SkillRecord = {
  id: string;
  scope: "card" | "pack";
  title: string;
  prompt: string;
  output_format: "markdown" | "json";
  updated_at?: string;
};

export type CharacterSkillRecord = {
  id: string;
  kind: "character-skill";
  name: string;
  category: string;
  description: string;
  prerequisites: string;
  source: string;
  restrictions: string;
  created_at: string;
  updated_at?: string;
};

export type AiSkillRecord = {
  id: string;
  kind: "ai-skill";
  title: string;
  prompt: string;
  output_format: "markdown" | "json";
  updated_at: string;
};

export type CharacterProfileRecord = {
  id: string;
  kind: "character";
  name: string;
  summary: string;
  status: "draft" | "stable" | "conflicted";
  basics: {
    aliases: string[];
    gender: string;
    age: string;
    identity: string;
    faction_ids: string[];
    origin_region_id: string | null;
    race_or_type: string;
  };
  appearance: {
    description: string;
    body_shape: string;
    outfit: string;
    signature_items: string[];
    habits: string;
  };
  personality: {
    traits: string[];
    core_desire: string;
    core_fear: string;
    belief: string;
    weakness: string;
    core_conflict: string;
  };
  background: {
    history: string;
    key_events: string[];
    trauma_or_turning_points: string[];
    current_position_origin: string;
  };
  relationships: Array<{
    target_entity_id: string;
    relation_type: string;
    attitude: string;
    description: string;
  }>;
  attributes: {
    strength: number;
    constitution: number;
    technique: number;
    intelligence: number;
    faith: number;
    charisma: number;
  };
  current_state: {
    physical_state: string;
    mental_state: string;
    disability_or_abnormality: string;
    current_situation: string;
  };
  knowledge_bindings: Array<{
    card_id: string;
    scope: "identity" | "worldview" | "common-sense" | "specialized";
    label: string;
    note: string;
  }>;
  grid_inventory: {
    version: 1;
    containers: Array<{
      id: string;
      title: string;
      kind: "items" | "knowledge" | "mixed";
      columns: number;
      rows: number;
      note: string;
    }>;
    entries: Array<{
      id: string;
      entry_type: "item" | "knowledge";
      container_id: string;
      x: number;
      y: number;
      width: number;
      height: number;
      title: string;
      summary: string;
      note: string;
      tags: string[];
      quantity: number;
      knowledge_scope?: "identity" | "worldview" | "common-sense" | "specialized";
      source:
        | {
            kind: "card";
            card_id: string;
          }
        | {
            kind: "entity";
            entity_id: string;
            entity_kind:
              | "character"
              | "region"
              | "faction"
              | "event"
              | "rule"
              | "character-skill"
              | "ai-skill"
              | "dimension"
              | "dimension-section";
          }
        | {
            kind: "profile";
            profile_field:
              | "basics.identity"
              | "basics.race_or_type"
              | "basics.origin_region_id"
              | "background.history"
              | "background.key_events"
              | "background.trauma_or_turning_points"
              | "background.current_position_origin"
              | "personality.belief"
              | "personality.core_desire"
              | "personality.core_fear"
              | "personality.weakness"
              | "personality.core_conflict"
              | "current_state.current_situation"
              | "current_state.mental_state"
              | "current_state.physical_state"
              | "appearance.description"
              | "appearance.outfit"
              | "appearance.signature_items";
          }
        | {
            kind: "text";
          };
    }>;
  };
  resources: {
    wealth: string;
  };
  vitals: {
    hp_current: number;
    hp_max: number;
    mp_current: number;
    mp_max: number;
  };
  skills: Array<{
    skill_id: string;
    value: number;
    description: string;
  }>;
  image_url?: string;
  inventory: Array<{
    item_id: string;
    quantity: number;
    note: string;
  }>;
  created_at: string;
  updated_at: string;
};

export type CharacterRoleplayMessageRecord = {
  id: string;
  role: "user" | "assistant";
  action: string;
  speech: string;
  created_at: string;
};

export type CharacterRoleplayTurnPartRecord = {
  action: string;
  speech: string;
};

export type CharacterDialogueReferenceRecord = {
  entity_id: string;
  kind: string;
  name: string;
  field: "title" | "scene" | "time_label" | "participants";
};

export type CharacterDialogueMetadataRecord = {
  title: string;
  scene: string;
  time_label: string;
  participants: string;
  story_direction: string;
  auto_turn_limit: number;
  references: CharacterDialogueReferenceRecord[];
};

export type CharacterDialogueSummaryRecord = {
  id: string;
  character_id: string;
  title: string;
  scene: string;
  time_label: string;
  participants: string;
  references: CharacterDialogueReferenceRecord[];
  message_count: number;
  last_preview: string;
  created_at: string;
  updated_at: string;
};

export type CharacterReactiveSessionStateRecord = {
  version: 1;
  updated_at: string;
  turn_count: number;
  last_outcome_gate: "pass" | "mixed" | "fail";
  story_status: "ongoing" | "closing" | "ended";
  auto_turn_budget: {
    max_turns: number;
    remaining_turns: number;
    exhausted: boolean;
  };
  termination: {
    should_stop: boolean;
    kind: "none" | "budget" | "resolution" | "catastrophe" | "dead-end";
    reason: string;
    signals: string[];
  };
  pressure_memory: {
    danger: number;
    urgency: number;
    hostility: number;
    uncertainty: number;
  };
  scene_theses: string[];
  carryovers: Array<{
    id: string;
    kind: "goal" | "tension" | "hook" | "force" | "note";
    summary: string;
    source: "audit" | "director" | "momentum" | "scene" | "carry-forward";
    prominence: number;
    related_atom_ids: string[];
  }>;
  chosen_director_beat?: {
    id: string;
    type: string;
    summary: string;
  };
  chosen_momentum?: {
    id: string;
    type: string;
    summary: string;
  };
};

export type CharacterDialogueRecord = {
  id: string;
  character_id: string;
  created_at: string;
  updated_at: string;
  metadata: CharacterDialogueMetadataRecord;
  messages: CharacterRoleplayMessageRecord[];
  reactive_state?: CharacterReactiveSessionStateRecord;
};

export type CharacterDialogueListOptions = {
  limit?: number;
  query?: string;
};

export type CharacterRoleplayMemoryRecord = {
  id: string;
  character_id: string;
  session_id?: string;
  kind: "persona" | "dialogue" | "diary";
  source: string;
  title: string;
  text: string;
  tags: string[];
  created_at: string;
  updated_at: string;
};

export type CharacterRoleplayReactiveTraceRecord = {
  graph_summary: {
    atom_count: number;
    edge_count: number;
    atoms_by_scope: Record<string, number>;
    atoms_by_kind: Record<string, number>;
  };
  scene_state: {
    scene_id: string;
    world_id: string;
    location_atom_ids: string[];
    participant_ids: string[];
    visible_atom_ids: string[];
    active_goal_ids: string[];
    active_tension_ids: string[];
    recent_event_ids: string[];
    turn_index: number;
    pressure: {
      danger: number;
      urgency: number;
      hostility: number;
      uncertainty: number;
    };
  };
  character_state?: {
    character_id: string;
    known_atom_ids: string[];
    belief_atom_ids: string[];
    active_goal_ids: string[];
    active_fear_ids: string[];
    relationship_bias: Record<string, number>;
    curiosity: number;
    aggression: number;
    greed: number;
    caution: number;
  };
  retrieval: {
    query_text: string;
    seed_hits: CharacterRoleplayReactiveHitRecord[];
    objective_hits: CharacterRoleplayReactiveHitRecord[];
    subjective_hits: CharacterRoleplayReactiveHitRecord[];
    scene_hits: CharacterRoleplayReactiveHitRecord[];
    affordance_hits: CharacterRoleplayReactiveHitRecord[];
  };
  chains: {
    active_chains: CharacterRoleplayReactiveChainRecord[];
    pruned_chain_ids: string[];
    selected_chain_ids: string[];
  };
  audit: {
    candidate: string;
    judgment_vector: Record<string, number>;
    hard_constraints: string[];
    soft_pressures: string[];
    consequence_preview: string[];
    opposed_checks: Array<{
      actor: string;
      target: string;
      axis: string;
      actor_score_hint: number;
      target_score_hint: number;
    }>;
    outcome_gate: "pass" | "mixed" | "fail";
  };
  director: {
    scene_thesis: string;
    active_forces: string[];
    latent_hooks: string[];
    candidate_beats: Array<{
      id: string;
      type:
        | "probe"
        | "countermove"
        | "expedition"
        | "reveal"
        | "social-shift"
        | "cooldown"
        | "pressure"
        | "resolution"
        | "catastrophe";
      summary: string;
      grounded_in_atoms: string[];
      groundedness: number;
      novelty: number;
      tension_delta: number;
      terminal: boolean;
    }>;
    chosen_beat_id?: string;
    chosen_reason: string;
    story_status: "ongoing" | "closing" | "ended";
    should_auto_continue: boolean;
    termination_signals: string[];
  };
  momentum: {
    candidates: Array<{
      id: string;
      type: string;
      summary: string;
      based_on_atoms: string[];
      based_on_chains: string[];
      narrative_push: number;
      plausibility: number;
      risk: number;
    }>;
    chosen_candidate_id?: string;
    chosen_reason: string;
  };
  session_state_before?: CharacterReactiveSessionStateRecord;
  session_state_after?: CharacterReactiveSessionStateRecord;
};

export type CharacterRoleplayReactiveHitRecord = {
  atom_id: string;
  title: string;
  scope: "objective" | "subjective" | "scene" | "narrative";
  kind:
    | "entity"
    | "fact"
    | "event"
    | "rule"
    | "affordance"
    | "belief"
    | "goal"
    | "tension"
    | "state";
  score: number;
  reasons: string[];
};

export type CharacterRoleplayReactiveChainRecord = {
  id: string;
  mode: "objective" | "subjective" | "narrative" | "hybrid";
  alive: boolean;
  cumulative_score: number;
  nodes: Array<{
    atom_id: string;
    title: string;
    scope: "objective" | "subjective" | "scene" | "narrative";
    kind:
      | "entity"
      | "fact"
      | "event"
      | "rule"
      | "affordance"
      | "belief"
      | "goal"
      | "tension"
      | "state";
    source: "seed" | "dense" | "graph" | "affordance" | "narrative";
    local_score: number;
    cumulative_score: number;
    novelty: number;
    scene_fit: number;
    character_fit: number;
    dramatic_value: number;
  }>;
};

export type CharacterRoleplayDebugRecord = {
  provider: string;
  model: string;
  memory_query: {
    text: string;
    tags: string[];
    session_id?: string;
    limit: number;
  };
  tool_policy: {
    query: string;
    focus_tags: string[];
    active_groups: Array<
      "capability" | "environment" | "social" | "normative" | "identity" | "adjudication"
    >;
    decisions: Array<{
      tool_name:
        | "character-attributes"
        | "character-skills"
        | "location-knowledge"
        | "faction-knowledge"
        | "world-rules"
        | "identity-knowledge"
        | "common-sense-knowledge"
        | "relationship-judgment"
        | "reaction-evaluation";
      group:
        | "capability"
        | "environment"
        | "social"
        | "normative"
        | "identity"
        | "adjudication";
      priority: number;
      allowed: boolean;
      score: number;
      reasons: string[];
    }>;
  };
  judgment_calls: Array<{
    tool_name:
      | "character-attributes"
      | "character-skills"
      | "location-knowledge"
      | "faction-knowledge"
      | "world-rules"
      | "identity-knowledge"
      | "common-sense-knowledge"
      | "relationship-judgment"
      | "reaction-evaluation";
    status: "executed" | "skipped";
    reason: string;
    query: string;
    inputs: {
      tags: string[];
      entity_ids: string[];
      attribute_ids: string[];
      skill_ids: string[];
    };
    outputs: Array<{
      label: string;
      source: string;
      text: string;
      score: number;
      tags: string[];
      aggregate_score?: number;
      outcome?: "pass" | "mixed" | "fail";
      aspect_scores: Record<string, number>;
    }>;
  }>;
  memory_hits: Array<{
    memory: CharacterRoleplayMemoryRecord;
    score: number;
    reasons: string[];
  }>;
  context_blocks: Array<{
    label: string;
    source: string;
    text: string;
  }>;
  system_prompt: string;
  recall_trace?: {
    signal: {
      logic_depth: number;
      resonance: number;
      ambiguity: number;
      worldview: "factual" | "emotional" | "social" | "action" | "mixed";
    };
    plan: {
      core_tags: string[];
      expanded_tags: string[];
      segments: Array<{
        id: string;
        text: string;
        tokens: string[];
        layer: "core" | "residual";
      }>;
      stages: Array<"surface" | "residual" | "association" | "rerank">;
    };
    stages: Array<{
      stage: "surface" | "residual" | "association" | "rerank";
      hits: Array<{
        memory: CharacterRoleplayMemoryRecord;
        score: number;
        reasons: string[];
        stage?: "surface" | "residual" | "association" | "rerank";
        matched_terms: string[];
      }>;
    }>;
  };
  reactive_trace?: CharacterRoleplayReactiveTraceRecord;
};

export type CharacterRoleplayInput = {
  action?: string;
  speech?: string;
  session_id?: string;
  character_snapshot?: CharacterProfileRecord;
};

export type CharacterDialogueCreateInput = {
  metadata?: Partial<CharacterDialogueMetadataRecord>;
};

export type CharacterRoleplayResult = {
  session_id: string;
  reply: CharacterRoleplayTurnPartRecord;
  messages: CharacterRoleplayMessageRecord[];
  reactive_state?: CharacterReactiveSessionStateRecord;
  debug: CharacterRoleplayDebugRecord;
};

export type EntityIndexEntryRecord = {
  id: string;
  kind:
    | "character"
    | "region"
    | "faction"
    | "event"
    | "rule"
    | "character-skill"
    | "ai-skill";
  name: string;
  summary: string;
  status?: "draft" | "stable" | "conflicted";
  image_url?: string;
};

export type DeleteEntityResult = {
  deleted_id: string;
  deleted_kind: EntityIndexEntryRecord["kind"];
  cleaned_relationship_rows: number;
  cleaned_skill_rows: number;
};

export type PackGraphNodeRecord = {
  id: string;
  type:
    | "dimension-root"
    | "reference-node"
    | "character-ref"
    | "region-ref"
    | "timeline-ref"
    | "event-ref"
    | "faction-ref"
    | "pack-output"
    | "ai-skill-ref";
  position: {
    x: number;
    y: number;
  };
  ref_id: string | null;
  ui: Record<string, unknown>;
};

export type PackGraphReferenceKind =
  | "character"
  | "region"
  | "timeline"
  | "event"
  | "faction"
  | "ai-skill";

export type PackGraphEdgeRecord = {
  id: string;
  from: string;
  to: string;
  kind: string;
  validation_state: "valid" | "warning" | "ignored";
};

export type PackGraphRecord = {
  id: string;
  title: string;
  status: "draft" | "ready" | "archived";
  root_node_id: string;
  output_node_id: string;
  nodes: PackGraphNodeRecord[];
  edges: PackGraphEdgeRecord[];
  viewport: {
    x: number;
    y: number;
    zoom: number;
  };
  updated_at?: string;
};

export type GenerationTaskRecord = {
  id: string;
  scope: "card" | "pack" | "pack-graph";
  target_id: string;
  skill_id: string;
  status: "queued" | "running" | "completed" | "failed";
  input_snapshot: Record<string, unknown>;
  suggestion_draft: Record<string, unknown>;
  updated_at?: string;
};

export type RunSkillInput = {
  worldId: string;
  scope: "card" | "pack";
  targetId: string;
  skillId: string;
};

export type RunPackGraphInput = {
  worldId: string;
  graphId: string;
  outputNodeId: string;
  aiSkillId: string;
};

export type WorldDashboardPayload = {
  world: WorldSummary;
  dimension_groups: DimensionGroup[];
  featured_cards: WorldCardRecord[];
  ready_packs: CardPackRecord[];
};

export type ProjectSummary = {
  id: string;
  title: string;
  summary: string;
  updated_at: string;
};

export type ProjectHomePayload = {
  project: ProjectSummary & { default_language?: string };
  recent_modules: WorldModuleRecord[];
  pinned_modules: WorldModuleRecord[];
  collections: Array<{ id: string; label: string; count: number }>;
  issues: ValidationIssue[];
};

export type WorldModuleRecord = {
  id: string;
  type: string;
  title: string;
  summary: string;
  parent_id: string | null;
  tags: string[];
  references: string[];
  constraints: string[];
  status: "draft" | "stable" | "conflicted";
  content: string;
  updated_at?: string;
  source: {
    kind: string;
    created_at: string;
  };
};

export type ValidationIssue = {
  severity: "error" | "warning" | "suggestion";
  code: string;
  module_id: string;
  field?: string;
  message: string;
};

export type FieldSuggestion = {
  field: string;
  value: string;
  reason: string;
};

export type ContentSuggestion = {
  content: string;
  reason: string;
};

export type ReferenceSuggestion = {
  target_id: string;
  reason: string;
};

export type DerivedDraft = {
  type: string;
  title: string;
  summary: string;
};

export type AiSuggestionResult = {
  fieldSuggestions: FieldSuggestion[];
  contentSuggestions: ContentSuggestion[];
  referenceSuggestions: ReferenceSuggestion[];
  derivedDrafts: DerivedDraft[];
};

export type ApiClient = {
  listWorlds(): Promise<WorldSummary[]>;
  createWorld(input: {
    title: string;
    summary: string;
    default_language: string;
  }): Promise<WorldSummary>;
  deleteWorld(worldId: string): Promise<void>;
  getWorld(worldId: string): Promise<WorldSummary>;
  getWorldDashboard(worldId: string): Promise<WorldDashboardPayload>;
  listMaps(worldId: string): Promise<WorldMapRecord[]>;
  createMap(worldId: string, input: CreateWorldMapInput): Promise<WorldMapRecord>;
  getMap(worldId: string, mapId: string): Promise<WorldMapRecord>;
  saveMap(
    worldId: string,
    map: Omit<WorldMapRecord, "updated_at" | "world_id">
  ): Promise<WorldMapRecord>;
  deleteMap(worldId: string, mapId: string): Promise<void>;
  suggestMapNames(
    worldId: string,
    mapId: string,
    input: SuggestMapNamesInput
  ): Promise<SuggestMapNamesResult>;
  generateMapFeatures(
    worldId: string,
    mapId: string,
    input: GenerateMapFeaturesInput
  ): Promise<GenerateMapFeaturesResult>;
  listCards(worldId: string): Promise<WorldCardRecord[]>;
  getCard(worldId: string, cardId: string): Promise<WorldCardRecord>;
  saveCard(worldId: string, card: WorldCardRecord): Promise<void>;
  deleteCard(worldId: string, cardId: string): Promise<void>;
  listPacks(worldId: string): Promise<CardPackRecord[]>;
  savePack(
    worldId: string,
    pack: Omit<CardPackRecord, "updated_at">
  ): Promise<CardPackRecord>;
  listSkills(worldId: string): Promise<SkillRecord[]>;
  saveSkill(
    worldId: string,
    skill: Omit<SkillRecord, "updated_at">
  ): Promise<SkillRecord>;
  listCharacterSkills(worldId: string): Promise<CharacterSkillRecord[]>;
  getCharacterSkill(worldId: string, skillId: string): Promise<CharacterSkillRecord>;
  saveCharacterSkill(
    worldId: string,
    skill: Omit<CharacterSkillRecord, "updated_at">
  ): Promise<CharacterSkillRecord>;
  listAiSkills(worldId: string): Promise<AiSkillRecord[]>;
  getAiSkill(worldId: string, skillId: string): Promise<AiSkillRecord>;
  saveAiSkill(worldId: string, skill: Omit<AiSkillRecord, "updated_at">): Promise<AiSkillRecord>;
  listCharacters(worldId: string): Promise<CharacterProfileRecord[]>;
  getCharacter(worldId: string, characterId: string): Promise<CharacterProfileRecord>;
  saveCharacter(worldId: string, character: CharacterProfileRecord): Promise<CharacterProfileRecord>;
  listCharacterDialogues(
    worldId: string,
    characterId: string,
    options?: CharacterDialogueListOptions
  ): Promise<CharacterDialogueSummaryRecord[]>;
  getCharacterDialogue(
    worldId: string,
    characterId: string,
    dialogueId: string
  ): Promise<CharacterDialogueRecord>;
  createCharacterDialogue(
    worldId: string,
    characterId: string,
    input: CharacterDialogueCreateInput
  ): Promise<CharacterDialogueRecord>;
  deleteCharacterDialogue(
    worldId: string,
    characterId: string,
    dialogueId: string
  ): Promise<void>;
  roleplayWithCharacter(
    worldId: string,
    characterId: string,
    input: CharacterRoleplayInput
  ): Promise<CharacterRoleplayResult>;
  listEntities(worldId: string): Promise<EntityIndexEntryRecord[]>;
  deleteEntity(
    worldId: string,
    kind: EntityIndexEntryRecord["kind"],
    entityId: string
  ): Promise<DeleteEntityResult>;
  listGenerations(worldId: string): Promise<GenerationTaskRecord[]>;
  listDimensions(worldId: string): Promise<DimensionRecordRecord[]>;
  saveDimension(
    worldId: string,
    dimensionId: string,
    note: DimensionRecordSaveInput
  ): Promise<DimensionRecordRecord>;
  suggestDimensionStructure(
    worldId: string,
    dimensionId: string,
    fieldId: string,
    prompt?: string
  ): Promise<DimensionSuggestionResult>;
  suggestDimensionEssay(
    worldId: string,
    dimensionId: string,
    sectionId: string,
    prompt?: string
  ): Promise<DimensionSuggestionResult>;
  suggestDimensionEvidence(
    worldId: string,
    dimensionId: string,
    prompt?: string
  ): Promise<DimensionSuggestionResult>;
  suggestDimensionSection(
    worldId: string,
    dimensionId: string,
    sectionId: string,
    prompt?: string
  ): Promise<DimensionSuggestionResult>;
  listTimelines(worldId: string): Promise<TimelineEntryRecord[]>;
  saveTimeline(
    worldId: string,
    timeline: Omit<TimelineEntryRecord, "updated_at">
  ): Promise<TimelineEntryRecord>;
  listPackGraphs(worldId: string): Promise<PackGraphRecord[]>;
  savePackGraph(
    worldId: string,
    graph: Omit<PackGraphRecord, "updated_at">
  ): Promise<PackGraphRecord>;
  listProjects(): Promise<ProjectSummary[]>;
  createProject(input: {
    title: string;
    summary: string;
    default_language: string;
  }): Promise<ProjectSummary>;
  getProjectHome(projectId: string): Promise<ProjectHomePayload>;
  listModules(projectId: string): Promise<WorldModuleRecord[]>;
  getModule(projectId: string, moduleId: string): Promise<WorldModuleRecord>;
  saveModule(projectId: string, module: WorldModuleRecord): Promise<void>;
  getSettings(): Promise<AppSettingsRecord | null>;
  saveSettings(input: AppSettingsInput): Promise<AppSettingsRecord>;
  reviewProject(projectId: string): Promise<ValidationIssue[]>;
  completeModule(projectId: string, moduleId: string): Promise<AiSuggestionResult>;
  deriveModule(projectId: string, moduleId: string): Promise<AiSuggestionResult>;
  runSkill(input: RunSkillInput): Promise<GenerationTaskRecord>;
  runPackGraph(input: RunPackGraphInput): Promise<GenerationTaskRecord>;
  uploadAsset(worldId: string, file: File): Promise<{ url: string }>;
  generateImage(
    worldId: string,
    input: { prompt: string; negative_prompt?: string; provider: "comfyui" | "openai-images" }
  ): Promise<{ url: string }>;
  generateImagePrompt(
    worldId: string,
    entityId: string,
    entityKind?: "card" | "character"
  ): Promise<{ prompt: string }>;
};

async function readJson<T>(response: Response): Promise<T> {
  const payload = await response.json();

  if (!response.ok) {
    const message =
      typeof payload === "object" &&
      payload !== null &&
      "message" in payload &&
      typeof payload.message === "string"
        ? payload.message
        : `Request failed with status ${response.status}`;
    throw new Error(message);
  }

  return payload as T;
}

export function createApiClient(baseUrl = "http://127.0.0.1:3001"): ApiClient {
  return {
    async listWorlds() {
      const response = await fetch(`${baseUrl}/api/worlds`);
      return readJson<WorldSummary[]>(response);
    },
    async createWorld(input) {
      const response = await fetch(`${baseUrl}/api/worlds`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify(input)
      });

      return readJson<WorldSummary>(response);
    },
    async deleteWorld(worldId) {
      const response = await fetch(`${baseUrl}/api/worlds/${worldId}`, {
        method: "DELETE"
      });

      await readJson<{ deleted_id: string }>(response);
    },
    async getWorld(worldId) {
      const response = await fetch(`${baseUrl}/api/worlds/${worldId}`);
      return readJson<WorldSummary>(response);
    },
    async getWorldDashboard(worldId) {
      const response = await fetch(`${baseUrl}/api/worlds/${worldId}/dashboard`);
      return readJson<WorldDashboardPayload>(response);
    },
    async listMaps(worldId) {
      const response = await fetch(`${baseUrl}/api/worlds/${worldId}/maps`);
      return readJson<WorldMapRecord[]>(response);
    },
    async createMap(worldId, input) {
      const response = await fetch(`${baseUrl}/api/worlds/${worldId}/maps`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify(input)
      });

      return readJson<WorldMapRecord>(response);
    },
    async getMap(worldId, mapId) {
      const response = await fetch(`${baseUrl}/api/worlds/${worldId}/maps/${mapId}`);
      return readJson<WorldMapRecord>(response);
    },
    async saveMap(worldId, map) {
      const response = await fetch(`${baseUrl}/api/worlds/${worldId}/maps/${map.id}`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify(map)
      });

      return readJson<WorldMapRecord>(response);
    },
    async deleteMap(worldId, mapId) {
      const response = await fetch(`${baseUrl}/api/worlds/${worldId}/maps/${mapId}`, {
        method: "DELETE"
      });

      await readJson<{ deleted_id: string }>(response);
    },
    async suggestMapNames(worldId, mapId, input) {
      const response = await fetch(
        `${baseUrl}/api/worlds/${worldId}/maps/${mapId}/suggest-names`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json"
          },
          body: JSON.stringify(input)
        }
      );

      return readJson<SuggestMapNamesResult>(response);
    },
    async generateMapFeatures(worldId, mapId, input) {
      const response = await fetch(
        `${baseUrl}/api/worlds/${worldId}/maps/${mapId}/generate-features`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json"
          },
          body: JSON.stringify(input)
        }
      );

      return readJson<GenerateMapFeaturesResult>(response);
    },
    async listCards(worldId) {
      const response = await fetch(`${baseUrl}/api/worlds/${worldId}/cards`);
      return normalizeWorldCards(await readJson<WorldCardRecord[]>(response), baseUrl);
    },
    async getCard(worldId, cardId) {
      const response = await fetch(`${baseUrl}/api/worlds/${worldId}/cards/${cardId}`);
      return normalizeWorldCard(await readJson<WorldCardRecord>(response), baseUrl);
    },
    async saveCard(worldId, card) {
      const response = await fetch(`${baseUrl}/api/worlds/${worldId}/cards/${card.id}`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify(card)
      });

      await readJson<WorldCardRecord>(response);
    },
    async deleteCard(worldId, cardId) {
      const response = await fetch(`${baseUrl}/api/worlds/${worldId}/cards/${cardId}`, {
        method: "DELETE"
      });

      await readJson<{ deleted_id: string; deleted_type: string }>(response);
    },
    async listPacks(worldId) {
      const response = await fetch(`${baseUrl}/api/worlds/${worldId}/packs`);
      return readJson<CardPackRecord[]>(response);
    },
    async savePack(worldId, pack) {
      const response = await fetch(`${baseUrl}/api/worlds/${worldId}/packs/${pack.id}`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify(pack)
      });

      return readJson<CardPackRecord>(response);
    },
    async listSkills(worldId) {
      const response = await fetch(`${baseUrl}/api/worlds/${worldId}/skills`);
      return readJson<SkillRecord[]>(response);
    },
    async saveSkill(worldId, skill) {
      const response = await fetch(`${baseUrl}/api/worlds/${worldId}/skills/${skill.id}`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify(skill)
      });

      return readJson<SkillRecord>(response);
    },
    async listCharacterSkills(worldId) {
      const response = await fetch(`${baseUrl}/api/worlds/${worldId}/character-skills`);
      return readJson<CharacterSkillRecord[]>(response);
    },
    async getCharacterSkill(worldId, skillId) {
      const skills = await this.listCharacterSkills(worldId);
      const skill = skills.find((entry) => entry.id === skillId);

      if (!skill) {
        throw new Error(`Character skill not found: ${skillId}`);
      }

      return skill;
    },
    async saveCharacterSkill(worldId, skill) {
      const response = await fetch(
        `${baseUrl}/api/worlds/${worldId}/character-skills/${skill.id}`,
        {
          method: "PUT",
          headers: {
            "Content-Type": "application/json"
          },
          body: JSON.stringify(skill)
        }
      );

      return readJson<CharacterSkillRecord>(response);
    },
    async listAiSkills(worldId) {
      const response = await fetch(`${baseUrl}/api/worlds/${worldId}/ai-skills`);
      return readJson<AiSkillRecord[]>(response);
    },
    async getAiSkill(worldId, skillId) {
      const skills = await this.listAiSkills(worldId);
      const skill = skills.find((entry) => entry.id === skillId);

      if (!skill) {
        throw new Error(`AI skill not found: ${skillId}`);
      }

      return skill;
    },
    async saveAiSkill(worldId, skill) {
      const response = await fetch(`${baseUrl}/api/worlds/${worldId}/ai-skills/${skill.id}`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify(skill)
      });

      return readJson<AiSkillRecord>(response);
    },
    async listCharacters(worldId) {
      const response = await fetch(`${baseUrl}/api/worlds/${worldId}/characters`);
      return normalizeCharacters(await readJson<CharacterProfileRecord[]>(response), baseUrl);
    },
    async getCharacter(worldId, characterId) {
      const characters = await this.listCharacters(worldId);
      const character = characters.find((entry) => entry.id === characterId);

      if (character) {
        return character;
      }

      const cards = await this.listCards(worldId);
      const legacyCard = cards.find(
        (entry) => entry.id === characterId && entry.type === "character"
      );

      if (!legacyCard) {
        throw new Error(`Character not found: ${characterId}`);
      }

      return mapLegacyCharacterCard(legacyCard);
    },
    async saveCharacter(worldId, character) {
      const response = await fetch(
        `${baseUrl}/api/worlds/${worldId}/characters/${character.id}`,
        {
          method: "PUT",
          headers: {
            "Content-Type": "application/json"
          },
          body: JSON.stringify(character)
        }
      );

      return normalizeCharacter(await readJson<CharacterProfileRecord>(response), baseUrl);
    },
    async listCharacterDialogues(worldId, characterId, options) {
      const searchParams = new URLSearchParams();

      if (typeof options?.limit === "number" && Number.isFinite(options.limit)) {
        searchParams.set("limit", String(Math.max(1, Math.floor(options.limit))));
      }

      if (typeof options?.query === "string" && options.query.trim().length > 0) {
        searchParams.set("query", options.query.trim());
      }

      const queryString = searchParams.toString();
      const response = await fetch(
        `${baseUrl}/api/worlds/${worldId}/characters/${characterId}/roleplay/dialogues${queryString ? `?${queryString}` : ""}`
      );

      return readJson<CharacterDialogueSummaryRecord[]>(response);
    },
    async getCharacterDialogue(worldId, characterId, dialogueId) {
      const response = await fetch(
        `${baseUrl}/api/worlds/${worldId}/characters/${characterId}/roleplay/dialogues/${dialogueId}`
      );

      return readJson<CharacterDialogueRecord>(response);
    },
    async createCharacterDialogue(worldId, characterId, input) {
      const response = await fetch(
        `${baseUrl}/api/worlds/${worldId}/characters/${characterId}/roleplay/dialogues`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json"
          },
          body: JSON.stringify(input)
        }
      );

      return readJson<CharacterDialogueRecord>(response);
    },
    async deleteCharacterDialogue(worldId, characterId, dialogueId) {
      const response = await fetch(
        `${baseUrl}/api/worlds/${worldId}/characters/${characterId}/roleplay/dialogues/${dialogueId}`,
        {
          method: "DELETE"
        }
      );

      await readJson<{ deleted_id: string }>(response);
    },
    async roleplayWithCharacter(worldId, characterId, input) {
      const response = await fetch(
        `${baseUrl}/api/worlds/${worldId}/characters/${characterId}/roleplay/reply`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json"
          },
          body: JSON.stringify(input)
        }
      );

      return readJson<CharacterRoleplayResult>(response);
    },
    async listEntities(worldId) {
      const [characterResponse, cardResponse, characterSkillResponse, aiSkillResponse] =
        await Promise.all([
          fetch(`${baseUrl}/api/worlds/${worldId}/characters`),
          fetch(`${baseUrl}/api/worlds/${worldId}/cards`),
          fetch(`${baseUrl}/api/worlds/${worldId}/character-skills`),
          fetch(`${baseUrl}/api/worlds/${worldId}/ai-skills`)
        ]);
      const [characters, cards, characterSkills, aiSkills] = await Promise.all([
        readJson<CharacterProfileRecord[]>(characterResponse).then((entries) =>
          normalizeCharacters(entries, baseUrl)
        ),
        readJson<WorldCardRecord[]>(cardResponse).then((entries) =>
          normalizeWorldCards(entries, baseUrl)
        ),
        readJson<CharacterSkillRecord[]>(characterSkillResponse),
        readJson<AiSkillRecord[]>(aiSkillResponse)
      ]);
      const cardEntities: EntityIndexEntryRecord[] = [];

      for (const card of cards) {
        const kind = mapCardTypeToEntityKind(card.type);

        if (!kind) {
          continue;
        }

        cardEntities.push({
          id: card.id,
          kind,
          name: card.title,
          summary: card.summary,
          status: card.status,
          image_url: card.image_url
        });
      }

      return [
        ...characters.map((character) => ({
          id: character.id,
          kind: character.kind,
          name: character.name,
          summary: character.summary,
          status: character.status,
          image_url: character.image_url
        })),
        ...cardEntities,
        ...characterSkills.map((skill) => ({
          id: skill.id,
          kind: skill.kind,
          name: skill.name,
          summary: skill.description
        })),
        ...aiSkills.map((skill) => ({
          id: skill.id,
          kind: skill.kind,
          name: skill.title,
          summary: skill.prompt
        }))
      ].sort((left, right) => left.name.localeCompare(right.name, "en"));
    },
    async deleteEntity(worldId, kind, entityId) {
      const response = await fetch(
        `${baseUrl}/api/worlds/${worldId}/entities/${kind}/${entityId}`,
        {
          method: "DELETE"
        }
      );

      return readJson<DeleteEntityResult>(response);
    },
    async listGenerations(worldId) {
      const response = await fetch(`${baseUrl}/api/worlds/${worldId}/generations`);
      return readJson<GenerationTaskRecord[]>(response);
    },
    async listDimensions(worldId) {
      const response = await fetch(`${baseUrl}/api/worlds/${worldId}/dimensions`);
      return readJson<DimensionRecordRecord[]>(response);
    },
    async saveDimension(worldId, dimensionId, note) {
      const response = await fetch(`${baseUrl}/api/worlds/${worldId}/dimensions/${dimensionId}`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify(note)
      });

      return readJson<DimensionRecordRecord>(response);
    },
    async suggestDimensionStructure(worldId, dimensionId, fieldId, prompt = "") {
      const response = await fetch(
        `${baseUrl}/api/worlds/${worldId}/dimensions/${dimensionId}/ai/structure/${fieldId}`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json"
          },
          body: JSON.stringify({
            dimension_id: dimensionId,
            prompt
          })
        }
      );

      return readJson<DimensionSuggestionResult>(response);
    },
    async suggestDimensionEssay(worldId, dimensionId, sectionId, prompt = "") {
      const response = await fetch(
        `${baseUrl}/api/worlds/${worldId}/dimensions/${dimensionId}/ai/essay/${sectionId}`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json"
          },
          body: JSON.stringify({
            dimension_id: dimensionId,
            prompt
          })
        }
      );

      return readJson<DimensionSuggestionResult>(response);
    },
    async suggestDimensionEvidence(worldId, dimensionId, prompt = "") {
      const response = await fetch(
        `${baseUrl}/api/worlds/${worldId}/dimensions/${dimensionId}/ai/evidence`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json"
          },
          body: JSON.stringify({
            dimension_id: dimensionId,
            prompt
          })
        }
      );

      return readJson<DimensionSuggestionResult>(response);
    },
    async suggestDimensionSection(worldId, dimensionId, sectionId, prompt = "") {
      const response = await fetch(
        `${baseUrl}/api/worlds/${worldId}/dimensions/${dimensionId}/ai/section/${sectionId}`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json"
          },
          body: JSON.stringify({
            dimension_id: dimensionId,
            prompt
          })
        }
      );

      return readJson<DimensionSuggestionResult>(response);
    },
    async listTimelines(worldId) {
      const response = await fetch(`${baseUrl}/api/worlds/${worldId}/timelines`);
      return readJson<TimelineEntryRecord[]>(response);
    },
    async saveTimeline(worldId, timeline) {
      const response = await fetch(
        `${baseUrl}/api/worlds/${worldId}/timelines/${timeline.id}`,
        {
          method: "PUT",
          headers: {
            "Content-Type": "application/json"
          },
          body: JSON.stringify(timeline)
        }
      );

      return readJson<TimelineEntryRecord>(response);
    },
    async listPackGraphs(worldId) {
      const response = await fetch(`${baseUrl}/api/worlds/${worldId}/pack-graphs`);
      return readJson<PackGraphRecord[]>(response);
    },
    async savePackGraph(worldId, graph) {
      const response = await fetch(`${baseUrl}/api/worlds/${worldId}/pack-graphs/${graph.id}`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify(graph)
      });

      return readJson<PackGraphRecord>(response);
    },
    async listProjects() {
      const response = await fetch(`${baseUrl}/api/projects`);
      return readJson<ProjectSummary[]>(response);
    },
    async createProject(input) {
      const response = await fetch(`${baseUrl}/api/projects`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify(input)
      });

      return readJson<ProjectSummary>(response);
    },
    async getProjectHome(projectId) {
      const response = await fetch(`${baseUrl}/api/projects/${projectId}/home`);
      return readJson<ProjectHomePayload>(response);
    },
    async listModules(projectId) {
      const response = await fetch(`${baseUrl}/api/projects/${projectId}/modules`);
      return readJson<WorldModuleRecord[]>(response);
    },
    async getModule(projectId, moduleId) {
      const modules = await this.listModules(projectId);
      const module = modules.find((entry) => entry.id === moduleId);

      if (!module) {
        throw new Error(`Module not found: ${moduleId}`);
      }

      return module;
    },
    async saveModule(projectId, module) {
      const response = await fetch(`${baseUrl}/api/projects/${projectId}/modules`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify(module)
      });
      await readJson<WorldModuleRecord>(response);
    },
    async getSettings() {
      const response = await fetch(`${baseUrl}/api/settings`);
      return readJson<AppSettingsRecord | null>(response);
    },
    async saveSettings(input) {
      const response = await fetch(`${baseUrl}/api/settings`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify(input)
      });
      return readJson<AppSettingsRecord>(response);
    },
    async reviewProject(projectId) {
      const response = await fetch(`${baseUrl}/api/projects/${projectId}/review`, {
        method: "POST"
      });
      return readJson<ValidationIssue[]>(response);
    },
    async completeModule(projectId, moduleId) {
      const response = await fetch(
        `${baseUrl}/api/projects/${projectId}/ai/complete/${moduleId}`,
        {
          method: "POST"
        }
      );
      return readJson<AiSuggestionResult>(response);
    },
    async deriveModule(projectId, moduleId) {
      const response = await fetch(
        `${baseUrl}/api/projects/${projectId}/ai/derive/${moduleId}`,
        {
          method: "POST"
        }
      );
      return readJson<AiSuggestionResult>(response);
    },
    async runSkill(input) {
      const response = await fetch(`${baseUrl}/api/worlds/${input.worldId}/generations`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          scope: input.scope,
          target_id: input.targetId,
          skill_id: input.skillId
        })
      });

      return readJson<GenerationTaskRecord>(response);
    },
    async runPackGraph(input) {
      const response = await fetch(
        `${baseUrl}/api/worlds/${input.worldId}/pack-graphs/${input.graphId}/execute`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json"
          },
          body: JSON.stringify({
            output_node_id: input.outputNodeId,
            ai_skill_id: input.aiSkillId
          })
        }
      );

      return readJson<GenerationTaskRecord>(response);
    },
    async uploadAsset(worldId, file) {
      const form = new FormData();
      form.append("file", file);

      const response = await fetch(`${baseUrl}/api/worlds/${worldId}/assets/upload`, {
        method: "POST",
        body: form
      });

      return normalizeUrlPayload(await readJson<{ url: string }>(response), baseUrl);
    },
    async generateImage(worldId, input) {
      const response = await fetch(`${baseUrl}/api/worlds/${worldId}/images/generate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(input)
      });

      return normalizeUrlPayload(await readJson<{ url: string }>(response), baseUrl);
    },
    async generateImagePrompt(worldId, entityId, entityKind = "card") {
      const path =
        entityKind === "character"
          ? `${baseUrl}/api/worlds/${worldId}/characters/${entityId}/generate-image-prompt`
          : `${baseUrl}/api/worlds/${worldId}/cards/${entityId}/generate-image-prompt`;
      const response = await fetch(
        path,
        { method: "POST" }
      );

      return readJson<{ prompt: string }>(response);
    }
  };
}

function mapCardTypeToEntityKind(
  cardType: string
): Extract<EntityIndexEntryRecord["kind"], "region" | "faction" | "event" | "rule"> | null {
  if (cardType === "region") {
    return "region";
  }

  if (cardType === "faction") {
    return "faction";
  }

  if (cardType === "event") {
    return "event";
  }

  if (cardType === "rule") {
    return "rule";
  }

  return null;
}

function mapLegacyCharacterCard(card: WorldCardRecord): CharacterProfileRecord {
  const basics = readRecord(card.fields.basics);
  const createdAt =
    typeof card.source?.created_at === "string" ? card.source.created_at : new Date().toISOString();
  const updatedAt = typeof card.updated_at === "string" ? card.updated_at : createdAt;

  return {
    id: card.id,
    kind: "character",
    name: readString(basics.name),
    summary: card.summary,
    status: card.status,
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
    knowledge_bindings: [],
    grid_inventory: {
      version: 1,
      containers: [],
      entries: []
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
    image_url: normalizeMediaUrl(card.image_url, ""),
    inventory: [],
    created_at: createdAt,
    updated_at: updatedAt
  };
}

function readRecord(value: unknown): Record<string, unknown> {
  return typeof value === "object" && value !== null ? (value as Record<string, unknown>) : {};
}

function readString(value: unknown): string {
  return typeof value === "string" ? value : "";
}

function normalizeUrlPayload(payload: { url: string }, baseUrl: string): { url: string } {
  return {
    ...payload,
    url: normalizeMediaUrl(payload.url, baseUrl) ?? payload.url
  };
}

function normalizeCharacters(
  characters: CharacterProfileRecord[],
  baseUrl: string
): CharacterProfileRecord[] {
  return characters.map((character) => normalizeCharacter(character, baseUrl));
}

function normalizeCharacter(
  character: CharacterProfileRecord,
  baseUrl: string
): CharacterProfileRecord {
  return {
    ...character,
    image_url: normalizeMediaUrl(character.image_url, baseUrl)
  };
}

function normalizeWorldCards(cards: WorldCardRecord[], baseUrl: string): WorldCardRecord[] {
  return cards.map((card) => normalizeWorldCard(card, baseUrl));
}

function normalizeWorldCard(card: WorldCardRecord, baseUrl: string): WorldCardRecord {
  return {
    ...card,
    image_url: normalizeMediaUrl(card.image_url, baseUrl)
  };
}

function normalizeMediaUrl(url: string | undefined, baseUrl: string): string | undefined {
  if (typeof url !== "string" || url.length === 0) {
    return url;
  }

  if (
    url.startsWith("data:") ||
    url.startsWith("blob:") ||
    url.startsWith("http://") ||
    url.startsWith("https://")
  ) {
    return url;
  }

  if (url.startsWith("/")) {
    return `${baseUrl.replace(/\/$/, "")}${url}`;
  }

  return url;
}
