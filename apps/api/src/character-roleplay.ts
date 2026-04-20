import { randomUUID } from "node:crypto";
import { join } from "node:path";
import type {
  AppSettings,
  CharacterGridProfileField,
  CharacterKnowledgeBinding,
  CharacterProfile,
  CharacterSkill,
  WorldCard
} from "@world/domain";
import { characterProfileSchema, normalizeCharacterProfileCollections } from "@world/domain";
import {
  FileCompanionRepository,
  PersistentMemoryEngine,
  ReactiveNarrativeEngine,
  RoleplayEngine,
  companionDialogueMetadataSchema,
  companionTurnPartSchema,
  slugifyFragment,
  uniqueTokens,
  type CompanionAtomEdge,
  type CompanionCharacterCognitiveState,
  type CompanionContextBlock,
  type CompanionDebugTrace,
  type CompanionDialogueMetadata,
  type CompanionDialogueSummary,
  type CompanionJudgmentToolCall,
  type CompanionJudgmentToolGroup,
  type CompanionJudgmentToolPolicy,
  type CompanionKnowledgeAtom,
  type CompanionMemory,
  type CompanionMemoryHit,
  type CompanionMessage,
  type CompanionReactiveCarryover,
  type CompanionReactiveSessionState,
  type CompanionReactiveTrace,
  type CompanionSceneState,
  type CompanionSession,
  type CompanionTurnPart
} from "@world/companion";
import { listCards, listCharacters, listCharacterSkills } from "@world/server";

export type CharacterRoleplayInput = {
  worldRoot: string;
  characterId: string;
  action?: string;
  speech?: string;
  settings: AppSettings | null;
  session_id?: string;
  character_snapshot?: CharacterProfile;
};

export type CharacterDialogueCreateInput = {
  worldRoot: string;
  characterId: string;
  metadata: CompanionDialogueMetadata;
};

export type CharacterDialogueListInput = {
  worldRoot: string;
  characterId: string;
  limit?: number;
  query?: string;
};

export type CharacterRoleplayResult = {
  session_id: string;
  reply: CompanionTurnPart;
  messages: CompanionMessage[];
  reactive_state?: CompanionReactiveSessionState;
  debug: CompanionDebugTrace;
};

const memoryEngine = new PersistentMemoryEngine();
const reactiveNarrativeEngine = new ReactiveNarrativeEngine();
const roleplayEngine = new RoleplayEngine();
const DEFAULT_REACTIVE_AUTO_TURN_LIMIT = 8;
const KNOWLEDGE_SCOPE_LABELS: Record<CharacterKnowledgeBinding["scope"], string> = {
  identity: "Identity knowledge",
  worldview: "Worldview knowledge",
  "common-sense": "Common-sense knowledge",
  specialized: "Specialized knowledge"
};
const MAX_PROVIDER_TOOL_EXECUTIONS = 3;
const PROVIDER_FUNCTION_TO_TOOL_NAME = {
  character_attributes: "character-attributes",
  character_skills: "character-skills",
  location_knowledge: "location-knowledge",
  faction_knowledge: "faction-knowledge",
  world_rules: "world-rules",
  identity_knowledge: "identity-knowledge",
  common_sense_knowledge: "common-sense-knowledge",
  relationship_judgment: "relationship-judgment",
  reaction_evaluation: "reaction-evaluation"
} as const satisfies Record<string, CompanionJudgmentToolCall["tool_name"]>;

type RoleplayReferenceData = {
  cardsById: Map<string, WorldCard>;
  charactersById: Map<string, CharacterProfile>;
  skillsById: Map<string, CharacterSkill>;
};

type RoleplayPersona = {
  name: string;
  summary: string;
  traits: string[];
  belief: string;
  core_desire: string;
  core_fear: string;
  history: string;
  current_situation: string;
  speaking_notes: string[];
  identity_notes: string[];
  judgment_notes: string[];
  embodiment_notes: string[];
  capability_notes: string[];
  relationship_notes: string[];
  world_knowledge_notes: string[];
};

type RoleplayMemorySeed = {
  key: string;
  title: string;
  text: string;
  tags: string[];
  source?: string;
};

type ResolvedKnowledgeBinding = {
  entry: CharacterProfile["grid_inventory"]["entries"][number];
  scope: CharacterKnowledgeBinding["scope"];
  title: string;
  summary: string;
  tags: string[];
  source: string;
  card?: WorldCard;
  entity_ids: string[];
};

type RoleplayContext = {
  persona: RoleplayPersona;
  memories: RoleplayMemorySeed[];
  queryTags: string[];
  relationshipFacts: Array<{
    entity_id: string;
    text: string;
    tags: string[];
  }>;
  resolvedKnowledgeBindings: ResolvedKnowledgeBinding[];
  sceneEntityIds: string[];
};

type CharacterAttributeId = keyof CharacterProfile["attributes"];

type JudgmentTrace = {
  calls: CompanionJudgmentToolCall[];
  promptBlocks: CompanionContextBlock[];
  queryTags: string[];
};

type JudgmentToolExecutionContext = {
  character: CharacterProfile;
  userMessageText: string;
  metadata: CompanionDialogueMetadata;
  references: RoleplayReferenceData;
  roleplayContext: RoleplayContext;
};

type EvidenceJudgmentToolName = Exclude<
  CompanionJudgmentToolCall["tool_name"],
  "reaction-evaluation"
>;

type JudgmentToolSpec = {
  priority: number;
  group: CompanionJudgmentToolGroup;
};

const JUDGMENT_TOOL_SPECS: Record<CompanionJudgmentToolCall["tool_name"], JudgmentToolSpec> = {
  "character-attributes": {
    priority: 40,
    group: "capability"
  },
  "character-skills": {
    priority: 50,
    group: "capability"
  },
  "location-knowledge": {
    priority: 70,
    group: "environment"
  },
  "faction-knowledge": {
    priority: 60,
    group: "social"
  },
  "world-rules": {
    priority: 90,
    group: "normative"
  },
  "identity-knowledge": {
    priority: 80,
    group: "identity"
  },
  "common-sense-knowledge": {
    priority: 55,
    group: "normative"
  },
  "relationship-judgment": {
    priority: 75,
    group: "social"
  },
  "reaction-evaluation": {
    priority: 100,
    group: "adjudication"
  }
};

const TOOL_NAME_TO_PROVIDER_FUNCTION: Record<
  CompanionJudgmentToolCall["tool_name"],
  keyof typeof PROVIDER_FUNCTION_TO_TOOL_NAME
> = {
  "character-attributes": "character_attributes",
  "character-skills": "character_skills",
  "location-knowledge": "location_knowledge",
  "faction-knowledge": "faction_knowledge",
  "world-rules": "world_rules",
  "identity-knowledge": "identity_knowledge",
  "common-sense-knowledge": "common_sense_knowledge",
  "relationship-judgment": "relationship_judgment",
  "reaction-evaluation": "reaction_evaluation"
};

const TOOL_POLICY_KEYWORDS: Record<CompanionJudgmentToolCall["tool_name"], string[]> = {
  "character-attributes": [
    "can",
    "could",
    "would",
    "should",
    "fight",
    "carry",
    "push",
    "run",
    "hold",
    "open",
    "move",
    "protect",
    "survive",
    "ability",
    "capable",
    "can",
    "able",
    "possible",
    "feasible",
    "combat",
    "protect",
    "escape"
  ],
  "character-skills": [
    "skill",
    "skills",
    "trained",
    "craft",
    "stealth",
    "sneak",
    "aim",
    "shoot",
    "lock",
    "ritual",
    "persuade",
    "negotiate",
    "technique",
    "skill",
    "stealth",
    "lockpick",
    "ritual",
    "persuasion",
    "negotiation"
  ],
  "location-knowledge": [
    "where",
    "here",
    "there",
    "location",
    "place",
    "path",
    "route",
    "road",
    "terrain",
    "harbor",
    "shrine",
    "vault",
    "city",
    "region",
    "location",
    "position",
    "route",
    "terrain",
    "harbor",
    "shrine",
    "city"
  ],
  "faction-knowledge": [
    "faction",
    "order",
    "guild",
    "clan",
    "banner",
    "loyalty",
    "allegiance",
    "organization",
    "faction",
    "power",
    "organization",
    "camp",
    "loyalty"
  ],
  "world-rules": [
    "law",
    "rule",
    "rules",
    "legal",
    "illegal",
    "allowed",
    "forbidden",
    "must",
    "duty",
    "protocol",
    "oath",
    "ban",
    "ban",
    "law",
    "rule",
    "protocol",
    "allowed",
    "forbidden",
    "must",
    "duty"
  ],
  "identity-knowledge": [
    "identity",
    "origin",
    "race",
    "blood",
    "name",
    "family",
    "belong",
    "people",
    "heritage",
    "identity",
    "origin",
    "background",
    "race",
    "bloodline",
    "belonging",
    "family"
  ],
  "common-sense-knowledge": [
    "remember",
    "know",
    "usual",
    "normally",
    "common",
    "sense",
    "custom",
    "practice",
    "what happens",
    "remember",
    "know",
    "common sense",
    "normal",
    "habit",
    "custom"
  ],
  "relationship-judgment": [
    "relationship",
    "friend",
    "ally",
    "enemy",
    "trust",
    "betray",
    "captain",
    "companion",
    "love",
    "hate",
    "relationship",
    "friend",
    "ally",
    "enemy",
    "bond",
    "betrayal",
    "companion"
  ],
  "reaction-evaluation": []
};

const LOCATION_CARD_TYPES = ["world", "region", "map-region", "settlement", "resource-site"];

const ATTRIBUTE_KEYWORDS: Record<CharacterAttributeId, string[]> = {
  strength: [
    "lift",
    "carry",
    "force",
    "break",
    "fight",
    "push",
    "hold",
    "guard",
    "heavy",
    "force",
    "might",
    "strike",
    "grapple",
    "suppress"
  ],
  constitution: [
    "endure",
    "survive",
    "resist",
    "tough",
    "stamina",
    "recover",
    "withstand",
    "poison",
    "disease",
    "fatigue",
    "constitution",
    "endurance",
    "recovery",
    "resistance",
    "survival",
    "hardiness"
  ],
  technique: [
    "aim",
    "sneak",
    "precision",
    "stealth",
    "craft",
    "shoot",
    "dodge",
    "lock",
    "technique",
    "technique",
    "precision",
    "sneak",
    "craft",
    "lockpick"
  ],
  intelligence: [
    "plan",
    "analyze",
    "deduce",
    "investigate",
    "reason",
    "remember",
    "clue",
    "study",
    "judge",
    "judgment",
    "analysis",
    "reason",
    "investigation",
    "planning",
    "insight"
  ],
  faith: [
    "pray",
    "ritual",
    "oath",
    "sacred",
    "curse",
    "bless",
    "belief",
    "spirit",
    "prayer",
    "ritual",
    "oath",
    "faith",
    "curse",
    "sacred"
  ],
  charisma: [
    "persuade",
    "negotiate",
    "convince",
    "command",
    "lead",
    "threaten",
    "charm",
    "appeal",
    "persuasion",
    "negotiation",
    "command",
    "threat",
    "charm",
    "appeal"
  ]
};

const ATTRIBUTE_LABELS: Record<CharacterAttributeId, string> = {
  strength: "Strength",
  constitution: "Constitution",
  technique: "Technique",
  intelligence: "Intelligence",
  faith: "Faith",
  charisma: "Charisma"
};

export async function listCharacterDialogues(
  input: CharacterDialogueListInput
): Promise<CompanionDialogueSummary[]> {
  const repository = createRepository(input.worldRoot, input.characterId);
  return repository.listSessions({
    limit: input.limit,
    query: input.query
  });
}

export async function getCharacterDialogue(input: {
  worldRoot: string;
  characterId: string;
  dialogueId: string;
}): Promise<CompanionSession | null> {
  const repository = createRepository(input.worldRoot, input.characterId);
  return repository.loadSession(input.dialogueId);
}

export async function createCharacterDialogue(
  input: CharacterDialogueCreateInput
): Promise<CompanionSession> {
  const repository = createRepository(input.worldRoot, input.characterId);
  const now = new Date().toISOString();
  const metadata = normalizeDialogueMetadata(input.metadata);
  const session: CompanionSession = {
    id: randomUUID(),
    character_id: input.characterId,
    created_at: now,
    updated_at: now,
    metadata,
    messages: [],
    reactive_state: createInitialReactiveSessionState(now, metadata)
  };

  await repository.saveSession(session);
  return session;
}

export async function deleteCharacterDialogue(input: {
  worldRoot: string;
  characterId: string;
  dialogueId: string;
}): Promise<{ deleted_id: string }> {
  const repository = createRepository(input.worldRoot, input.characterId);
  await repository.deleteSession(input.dialogueId);
  return { deleted_id: input.dialogueId };
}

export async function createCharacterRoleplayReply(
  input: CharacterRoleplayInput
): Promise<CharacterRoleplayResult> {
  const userTurnPart = normalizeTurnPart({
    action: input.action,
    speech: input.speech
  });
  const userMessageText = buildUtteranceText(userTurnPart);
  const references = await loadRoleplayReferenceData(input.worldRoot);
  const character = resolveCharacter(input.characterId, references.charactersById, input.character_snapshot);
  const repository = createRepository(input.worldRoot, character.id);
  const now = new Date().toISOString();
  const sessionId = input.session_id?.trim() || randomUUID();
  const existingSession = await repository.loadSession(sessionId);
  const session: CompanionSession =
    existingSession ??
    {
      id: sessionId,
      character_id: character.id,
      created_at: now,
      updated_at: now,
      metadata: {
        title: "",
        scene: "",
        time_label: "",
        participants: "",
        story_direction: "",
        auto_turn_limit: DEFAULT_REACTIVE_AUTO_TURN_LIMIT,
        references: []
      },
      messages: [],
      reactive_state: createInitialReactiveSessionState(now, {
        title: "",
        scene: "",
        time_label: "",
        participants: "",
        story_direction: "",
        auto_turn_limit: DEFAULT_REACTIVE_AUTO_TURN_LIMIT,
        references: []
      })
    };

  const roleplayContext = buildRoleplayContext(character, session, userTurnPart, references);
  const toolPolicy = buildJudgmentToolPolicy({
    character,
    userMessageText,
    metadata: session.metadata,
    references,
    roleplayContext
  });
  const retrievalJudgmentTrace = runJudgmentTools({
    character,
    userMessageText,
    metadata: session.metadata,
    references,
    roleplayContext,
    toolPolicy
  });
  const reactiveAtoms = buildReactiveKnowledgeAtoms({
    worldRoot: input.worldRoot,
    character,
    session,
    currentTurn: userTurnPart,
    userMessageText,
    references,
    roleplayContext
  });
  const reactiveEdges = buildReactiveEdges({
    atoms: reactiveAtoms,
    character,
    session,
    userMessageText,
    references,
    roleplayContext
  });
  const reactiveSceneState = buildReactiveSceneState({
    worldRoot: input.worldRoot,
    atoms: reactiveAtoms,
    character,
    session,
    currentTurn: userTurnPart,
    userMessageText,
    references,
    roleplayContext
  });
  const reactiveCharacterState = buildReactiveCharacterState({
    atoms: reactiveAtoms,
    character,
    session,
    roleplayContext
  });
  const reactiveTrace = reactiveNarrativeEngine.analyze({
    query_text: userMessageText,
    query_tags: [...roleplayContext.queryTags, ...retrievalJudgmentTrace.queryTags].slice(0, 48),
    atoms: reactiveAtoms,
    edges: reactiveEdges,
    scene_state: reactiveSceneState,
    character_state: reactiveCharacterState
  });
  const reactiveBlocks = reactiveNarrativeEngine.buildPromptBlocks(reactiveTrace);
  const seededMemories = buildPersonaMemories(character, now, roleplayContext.memories);
  const storedMemories = await repository.loadMemories();
  const mergedMemories = mergeMemories(storedMemories, seededMemories);
  const query = {
    text: [
      userMessageText,
      session.metadata.scene,
      session.metadata.time_label,
      session.metadata.participants,
      session.metadata.story_direction
    ]
      .filter((value) => value.trim().length > 0)
      .join(" "),
    tags: [
      ...roleplayContext.queryTags,
      ...retrievalJudgmentTrace.queryTags,
      ...session.metadata.references.map((reference) => reference.entity_id),
      ...uniqueTokens(session.metadata.story_direction),
      ...uniqueTokens(userMessageText)
    ].filter((entry) => entry.trim().length > 0),
    session_id: sessionId,
    limit: 6
  };
  const memoryHits = memoryEngine.query({
    memories: mergedMemories,
    query
  });
  const recallTrace = memoryEngine.trace({
    memories: mergedMemories,
    query
  });
  const contextBlocks = memoryEngine.buildContextBlocks(memoryHits).slice(0, 4);
  const systemPrompt = roleplayEngine.buildSystemPrompt({
    character: roleplayContext.persona,
    judgmentBlocks: retrievalJudgmentTrace.promptBlocks,
    reactiveBlocks,
    contextBlocks
  });
  const userTurn: CompanionMessage = {
    id: `${sessionId}-user-${session.messages.length + 1}`,
    role: "user",
    action: userTurnPart.action,
    speech: userTurnPart.speech,
    created_at: now
  };
  const reply = await generateCharacterReply({
    settings: input.settings,
    systemPrompt,
    userMessage: userTurnPart,
    session,
    persona: roleplayContext.persona,
    hits: memoryHits,
    toolContext: {
      character,
      userMessageText,
      metadata: session.metadata,
      references,
      roleplayContext
    },
    toolPolicy,
    fallbackJudgmentCalls: retrievalJudgmentTrace.calls
  });
  const assistantTurn: CompanionMessage = {
    id: `${sessionId}-assistant-${session.messages.length + 2}`,
    role: "assistant",
    action: reply.action,
    speech: reply.speech,
    created_at: new Date().toISOString()
  };
  const nextReactiveState = buildNextReactiveSessionState({
    previousState: session.reactive_state,
    trace: reactiveTrace,
    updatedAt: assistantTurn.created_at
  });
  const debugReactiveTrace: CompanionReactiveTrace = {
    ...reactiveTrace,
    session_state_before: session.reactive_state,
    session_state_after: nextReactiveState
  };
  const nextSession: CompanionSession = {
    ...session,
    updated_at: assistantTurn.created_at,
    messages: [...session.messages, userTurn, assistantTurn],
    reactive_state: nextReactiveState
  };
  const debug: CompanionDebugTrace = {
    provider: reply.provider,
    model: reply.model,
    memory_query: query,
    tool_policy: toolPolicy,
    judgment_calls: reply.judgment_calls,
    memory_hits: memoryHits,
    context_blocks: contextBlocks,
    system_prompt: systemPrompt,
    recall_trace: recallTrace,
    reactive_trace: debugReactiveTrace
  };
  const diaryMemory = buildDiaryMemory({
    characterId: character.id,
    sessionId,
    userMessage: userTurnPart,
    reply: {
      action: reply.action,
      speech: reply.speech
    },
    createdAt: assistantTurn.created_at
  });

  await repository.saveMemories(mergeMemories([...mergedMemories, diaryMemory], seededMemories));
  await repository.saveSession(nextSession);
  await repository.saveDebugTrace(sessionId, assistantTurn.created_at, debug);

  return {
    session_id: sessionId,
    reply: {
      action: reply.action,
      speech: reply.speech
    },
    messages: [userTurn, assistantTurn],
    reactive_state: nextReactiveState,
    debug
  };
}

function resolveCharacter(
  characterId: string,
  charactersById: Map<string, CharacterProfile>,
  snapshot?: CharacterProfile
): CharacterProfile {
  if (snapshot) {
    const parsed = normalizeCharacterProfileCollections(characterProfileSchema.parse(snapshot));

    if (parsed.id !== characterId) {
      throw new Error("Character snapshot does not match the requested character.");
    }

    return parsed;
  }

  const character = charactersById.get(characterId);

  if (!character) {
    throw new Error("Character not found.");
  }

  return normalizeCharacterProfileCollections(character);
}

function createRepository(worldRoot: string, characterId: string): FileCompanionRepository {
  return new FileCompanionRepository(join(worldRoot, "_companion", "characters", characterId));
}

function normalizeDialogueMetadata(metadata: CompanionDialogueMetadata): CompanionDialogueMetadata {
  return companionDialogueMetadataSchema.parse({
    title: metadata.title.trim(),
    scene: metadata.scene.trim(),
    time_label: metadata.time_label.trim(),
    participants: metadata.participants.trim(),
    story_direction: metadata.story_direction.trim(),
    auto_turn_limit:
      typeof metadata.auto_turn_limit === "number" && Number.isFinite(metadata.auto_turn_limit)
        ? Math.min(100, Math.max(1, Math.floor(metadata.auto_turn_limit)))
        : DEFAULT_REACTIVE_AUTO_TURN_LIMIT,
    references: metadata.references
  });
}

function createInitialReactiveSessionState(
  now: string,
  metadata: CompanionDialogueMetadata
): CompanionReactiveSessionState {
  return {
    version: 1,
    updated_at: now,
    turn_count: 0,
    last_outcome_gate: "mixed",
    story_status: "ongoing",
    auto_turn_budget: {
      max_turns: metadata.auto_turn_limit,
      remaining_turns: metadata.auto_turn_limit,
      exhausted: false
    },
    termination: {
      should_stop: false,
      kind: "none",
      reason: "",
      signals: []
    },
    pressure_memory: {
      danger: 0,
      urgency: 0,
      hostility: 0,
      uncertainty: 0
    },
    scene_theses: [],
    carryovers: [],
    chosen_director_beat: undefined,
    chosen_momentum: undefined
  };
}

function mergeMemories(
  currentMemories: CompanionMemory[],
  seededMemories: CompanionMemory[]
): CompanionMemory[] {
  const next = new Map<string, CompanionMemory>();

  currentMemories
    .filter((memory) => memory.kind !== "persona")
    .forEach((memory) => next.set(memory.id, memory));
  seededMemories.forEach((memory) => next.set(memory.id, memory));

  return [...next.values()].sort((left, right) => left.id.localeCompare(right.id));
}

function buildPersonaMemories(
  character: CharacterProfile,
  timestamp: string,
  memories: RoleplayMemorySeed[]
): CompanionMemory[] {
  return memories
    .filter((memory) => memory.text.trim().length > 0)
    .map((memory) => ({
      id: `persona-${memory.key}`,
      character_id: character.id,
      kind: "persona" as const,
      source: memory.source ?? `character-sheet:${memory.key}`,
      title: memory.title,
      text: memory.text.trim(),
      tags: uniqueTokens(memory.tags.join(" ")).slice(0, 20),
      created_at: character.created_at,
      updated_at: timestamp
    }));
}

function buildDiaryMemory(input: {
  characterId: string;
  sessionId: string;
  userMessage: CompanionTurnPart;
  reply: CompanionTurnPart;
  createdAt: string;
}): CompanionMemory {
  const userText = serializeTurnForMemory("User", input.userMessage);
  const assistantText = serializeTurnForMemory("Assistant", input.reply);
  const diaryText = [userText, assistantText].filter((part) => part.length > 0).join("\n");

  return {
    id: `diary-${input.sessionId}-${Date.parse(input.createdAt)}`,
    character_id: input.characterId,
    session_id: input.sessionId,
    kind: "diary",
    source: "session-diary",
    title: "Dialogue Turn",
    text: diaryText,
    tags: uniqueTokens(diaryText).slice(0, 24),
    created_at: input.createdAt,
    updated_at: input.createdAt
  };
}

async function generateCharacterReply(input: {
  settings: AppSettings | null;
  systemPrompt: string;
  userMessage: CompanionTurnPart;
  session: CompanionSession;
  persona: RoleplayPersona;
  hits: CompanionMemoryHit[];
  toolContext: {
    character: CharacterProfile;
    userMessageText: string;
    metadata: CompanionDialogueMetadata;
    references: RoleplayReferenceData;
    roleplayContext: RoleplayContext;
  };
  toolPolicy: CompanionJudgmentToolPolicy;
  fallbackJudgmentCalls: CompanionJudgmentToolCall[];
}): Promise<
  CompanionTurnPart & {
    provider: string;
    model: string;
    judgment_calls: CompanionJudgmentToolCall[];
  }
> {
  const providerSettings = input.settings;

  if (providerSettings?.provider === "openai-compatible") {
    try {
      const providerResult = await generateCharacterReplyWithTools({
        ...input,
        settings: providerSettings
      });

      if (providerResult) {
        return {
          ...providerResult,
          provider: "openai-compatible",
          model: providerSettings.model,
          judgment_calls:
            providerResult.judgment_calls.length > 0
              ? providerResult.judgment_calls
              : input.fallbackJudgmentCalls
        };
      }
    } catch {
      // Fall back to the deterministic local reply when the provider request fails.
    }
  }

  const fallback = roleplayEngine.buildFallbackReply({
    character: input.persona,
    userMessage: buildUtteranceText(input.userMessage),
    hits: input.hits,
    session: input.session
  });

  return {
    ...fallback,
    provider: "fake",
    model: "deterministic-fallback",
    judgment_calls: input.fallbackJudgmentCalls
  };
}

async function generateCharacterReplyWithTools(input: {
  settings: AppSettings;
  systemPrompt: string;
  userMessage: CompanionTurnPart;
  session: CompanionSession;
  toolContext: JudgmentToolExecutionContext;
  toolPolicy: CompanionJudgmentToolPolicy;
}): Promise<
  | (CompanionTurnPart & {
      judgment_calls: CompanionJudgmentToolCall[];
    })
  | null
> {
  const endpoint = `${input.settings.baseUrl.replace(/\/$/, "")}/chat/completions`;
  const headers = {
    "Content-Type": "application/json",
    Authorization: `Bearer ${input.settings.apiKey}`
  };
  const judgmentCalls: CompanionJudgmentToolCall[] = [];
  const toolDefinitions = buildProviderToolDefinitions();
  const conversation: Array<Record<string, unknown>> = [
    {
      role: "system",
      content: [
        input.systemPrompt,
        "",
        "You have access to local judgment tools.",
        buildToolPolicyPrompt(input.toolPolicy),
        "Treat every non-empty user turn as a grounded reaction problem.",
        "Use tools not only for overt actions, but also for judgments, refusals, hesitation, tone shifts, and any other consequential reaction.",
        "Use them when the turn depends on attributes, skills, places, factions, explicit rules, identity, bound common sense, or relationships.",
        "Prefer fewer, higher-value tools.",
        "Do not call the same tool twice in one reply.",
        "When two tools overlap, prefer the more specific or higher-priority one: world_rules over common_sense_knowledge, relationship_judgment over faction_knowledge, character_skills over character_attributes when trained skills already answer the turn.",
        "If you use evidence tools, call reaction_evaluation last so the final reply sees a pass, mixed, or fail gate.",
        "Usually use no more than two or three tools total before answering.",
        'When you are ready to answer, return a JSON object: {"action":"", "speech":""}.',
        "Use strings for both fields. Either field may be empty, but not both."
      ].join("\n")
    },
    ...input.session.messages.slice(-6).map((message) => ({
      role: message.role,
      content: serializeTurnForModel(message)
    })),
    {
      role: "user",
      content: serializeTurnForModel({
        id: "current-user",
        role: "user",
        action: input.userMessage.action,
        speech: input.userMessage.speech,
        created_at: new Date().toISOString()
      })
    }
  ];

  for (let round = 0; round < 3; round += 1) {
    const response = await fetch(endpoint, {
      method: "POST",
      headers,
      body: JSON.stringify({
        model: input.settings.model,
        tools: toolDefinitions,
        ...(round > 0 ? { response_format: { type: "json_object" } } : {}),
        messages: conversation
      })
    });

    if (!response.ok) {
      return null;
    }

    const payload = (await response.json()) as {
      choices?: Array<{
        message?: {
          role?: string;
          content?: string;
          tool_calls?: Array<{
            id?: string;
            type?: string;
            function?: {
              name?: string;
              arguments?: string;
            };
          }>;
        };
      }>;
    };
    const message = payload.choices?.[0]?.message;

    if (!message) {
      return null;
    }

    const toolCalls = Array.isArray(message.tool_calls) ? message.tool_calls : [];

    if (toolCalls.length === 0) {
      const parsed = parseStructuredReplyContent(message.content);

      if (parsed) {
        if (
          judgmentCalls.some(
            (call) => call.status === "executed" && call.tool_name !== "reaction-evaluation"
          ) &&
          !judgmentCalls.some((call) => call.tool_name === "reaction-evaluation")
        ) {
          judgmentCalls.push(
            runReactionEvaluationTool(
              input.toolContext,
              judgmentCalls,
              input.toolContext.userMessageText
            )
          );
        }

        return {
          ...parsed,
          judgment_calls: judgmentCalls
        };
      }

      if (typeof message.content === "string" && message.content.trim().length > 0) {
        conversation.push({
          role: "assistant",
          content: message.content
        });
      }

      conversation.push({
        role: "system",
        content:
          'Return only a JSON object with {"action":"", "speech":""}. Use strings for both fields and keep at least one non-empty.'
      });
      continue;
    }

    conversation.push({
      role: "assistant",
      content: typeof message.content === "string" ? message.content : "",
      tool_calls: toolCalls
    });

    const scheduledToolCalls = scheduleProviderToolCalls(toolCalls, judgmentCalls);

    for (const toolCall of scheduledToolCalls) {
      const toolName = normalizeProviderToolName(toolCall.function?.name);

      if (!toolName) {
        continue;
      }

      const query = parseToolQueryArgument(toolCall.function?.arguments, input.toolContext.userMessageText);
      const decision = decideToolExecution(toolName, query, judgmentCalls, input.toolPolicy);
      const executed =
        decision.skipReason === null
          ? executeJudgmentTool(toolName, query, input.toolContext, judgmentCalls)
          : buildSkippedJudgmentCall(toolName, query, input.toolContext, decision.skipReason);
      judgmentCalls.push(executed);
      conversation.push({
        role: "tool",
        tool_call_id: toolCall.id ?? `${toolName}-${judgmentCalls.length}`,
        content: JSON.stringify({
          tool_name: executed.tool_name,
          status: executed.status,
          reason: executed.reason,
          outputs: executed.outputs
        })
      });
    }
  }

  return null;
}

function buildProviderToolDefinitions(): Array<Record<string, unknown>> {
  return [
    buildProviderToolDefinition(
      "character_attributes",
      "Inspect character attributes and infer how they should affect the current judgment."
    ),
    buildProviderToolDefinition(
      "character_skills",
      "Inspect learned character skills that may apply to the current turn."
    ),
    buildProviderToolDefinition(
      "location_knowledge",
      "Inspect location and scene cards that define local place logic, risks, and context."
    ),
    buildProviderToolDefinition(
      "faction_knowledge",
      "Inspect faction cards and loyalties that may affect the character's stance."
    ),
    buildProviderToolDefinition(
      "world_rules",
      "Inspect rule cards and explicit normative constraints relevant to the current turn."
    ),
    buildProviderToolDefinition(
      "identity_knowledge",
      "Inspect identity-bound knowledge and social role context that shape the character's judgment."
    ),
    buildProviderToolDefinition(
      "common_sense_knowledge",
      "Inspect the character's explicitly bound common-sense, worldview, and specialized knowledge cards."
    ),
    buildProviderToolDefinition(
      "relationship_judgment",
      "Inspect current participants and relationship context that should change stance or behavior."
    ),
    buildProviderToolDefinition(
      "reaction_evaluation",
      "Synthesize evidence into aspect scores, a soft-threshold aggregate, and a final pass or mixed or fail reaction gate."
    )
  ];
}

function buildProviderToolDefinition(name: string, description: string): Record<string, unknown> {
  return {
    type: "function",
    function: {
      name,
      description,
      parameters: {
        type: "object",
        properties: {
          query: {
            type: "string",
            description: "Optional short restatement of what the tool should inspect for this turn."
          }
        },
        additionalProperties: false
      }
    }
  };
}

function normalizeProviderToolName(
  value: string | undefined
): CompanionJudgmentToolCall["tool_name"] | null {
  if (!value) {
    return null;
  }

  return PROVIDER_FUNCTION_TO_TOOL_NAME[value as keyof typeof PROVIDER_FUNCTION_TO_TOOL_NAME] ?? null;
}

function parseToolQueryArgument(raw: string | undefined, fallback: string): string {
  if (!raw) {
    return fallback;
  }

  try {
    const parsed = JSON.parse(raw) as { query?: unknown };
    return typeof parsed.query === "string" && parsed.query.trim().length > 0
      ? parsed.query.trim()
      : fallback;
  } catch {
    return fallback;
  }
}

function executeJudgmentTool(
  toolName: CompanionJudgmentToolCall["tool_name"],
  query: string,
  context: JudgmentToolExecutionContext,
  existingCalls: CompanionJudgmentToolCall[] = []
): CompanionJudgmentToolCall {
  const focusTags = uniqueTokens(
    [query, context.metadata.scene, context.metadata.participants, context.metadata.time_label].join(" ")
  ).slice(0, 24);

  switch (toolName) {
    case "character-attributes":
      return runAttributeJudgmentTool(context.character, query, focusTags);
    case "character-skills":
      return runSkillJudgmentTool(context.character, context.references, query, focusTags);
    case "location-knowledge":
      return runLocationKnowledgeTool(context, focusTags);
    case "faction-knowledge":
      return runFactionKnowledgeTool(context, focusTags);
    case "world-rules":
      return runWorldRulesTool(context, focusTags);
    case "identity-knowledge":
      return runIdentityKnowledgeTool(context, focusTags);
    case "common-sense-knowledge":
      return runCommonSenseKnowledgeTool(context, focusTags);
    case "relationship-judgment":
      return runRelationshipJudgmentTool(context, focusTags);
    case "reaction-evaluation":
      return runReactionEvaluationTool(context, existingCalls, query);
    default:
      return {
        tool_name: "location-knowledge",
        status: "skipped",
        reason: "",
        query,
        inputs: {
          tags: [],
          entity_ids: [],
          attribute_ids: [],
          skill_ids: []
        },
        outputs: []
      };
  }
}

function scheduleProviderToolCalls(
  toolCalls: Array<{
    id?: string;
    type?: string;
    function?: {
      name?: string;
      arguments?: string;
    };
  }>,
  judgmentCalls: CompanionJudgmentToolCall[]
): Array<{
  id?: string;
  type?: string;
  function?: {
    name?: string;
    arguments?: string;
  };
}> {
  const seenNames = new Set<string>();

  return [...toolCalls]
    .filter((toolCall) => {
      const toolName = normalizeProviderToolName(toolCall.function?.name);

      if (!toolName) {
        return false;
      }

      if (seenNames.has(toolName)) {
        return false;
      }

      seenNames.add(toolName);
      return !judgmentCalls.some(
        (call) => call.tool_name === toolName && call.status === "executed"
      );
    })
    .sort((left, right) => {
      const leftTool = normalizeProviderToolName(left.function?.name);
      const rightTool = normalizeProviderToolName(right.function?.name);

      if (!leftTool || !rightTool) {
        return 0;
      }

      if (leftTool === "reaction-evaluation" && rightTool !== "reaction-evaluation") {
        return 1;
      }

      if (rightTool === "reaction-evaluation" && leftTool !== "reaction-evaluation") {
        return -1;
      }

      return JUDGMENT_TOOL_SPECS[rightTool].priority - JUDGMENT_TOOL_SPECS[leftTool].priority;
    });
}

function decideToolExecution(
  toolName: CompanionJudgmentToolCall["tool_name"],
  query: string,
  existingCalls: CompanionJudgmentToolCall[],
  toolPolicy: CompanionJudgmentToolPolicy
): { skipReason: string | null } {
  const executedCalls = existingCalls.filter((call) => call.status === "executed");
  const policyDecision = getToolPolicyDecision(toolPolicy, toolName);
  const currentSpec = JUDGMENT_TOOL_SPECS[toolName];
  const isReactionEvaluation = toolName === "reaction-evaluation";

  if (policyDecision && !policyDecision.allowed) {
    return {
      skipReason:
        policyDecision.reasons[0] ??
        `Skipped because ${toolName} is outside the current turn's tool policy.`
    };
  }

  if (!isReactionEvaluation && executedCalls.length >= MAX_PROVIDER_TOOL_EXECUTIONS) {
    return {
      skipReason: `Skipped because the tool budget for this reply was already used by higher-priority tools.`
    };
  }

  const duplicate = executedCalls.find((call) => call.tool_name === toolName);

  if (duplicate) {
    return {
      skipReason: `Skipped duplicate call because ${toolName} already ran for this reply.`
    };
  }

  const blockingCall = isReactionEvaluation
    ? null
    : executedCalls.find((call) => {
        if (call.outputs.length === 0) {
          return false;
        }

        const otherSpec = JUDGMENT_TOOL_SPECS[call.tool_name];
        return (
          otherSpec.group === currentSpec.group &&
          otherSpec.priority >= currentSpec.priority &&
          call.tool_name !== toolName
        );
      });

  if (blockingCall) {
    return {
      skipReason: `Skipped because ${blockingCall.tool_name} already covered the ${currentSpec.group} judgment group with higher priority.`
    };
  }

  const lowerOverlap = executedCalls.find((call) => {
    if (call.outputs.length === 0) {
      return false;
    }

    return call.tool_name === toolName && call.query.trim() === query.trim();
  });

  if (lowerOverlap) {
    return {
      skipReason: `Skipped repeat call because ${toolName} already answered the same query focus.`
    };
  }

  return { skipReason: null };
}

function buildSkippedJudgmentCall(
  toolName: CompanionJudgmentToolCall["tool_name"],
  query: string,
  context: JudgmentToolExecutionContext,
  reason: string
): CompanionJudgmentToolCall {
  return {
    tool_name: toolName,
    status: "skipped",
    reason,
    query,
    inputs: {
      tags: uniqueTokens(
        [query, context.metadata.scene, context.metadata.participants, context.metadata.time_label].join(
          " "
        )
      ).slice(0, 24),
      entity_ids: [],
      attribute_ids: [],
      skill_ids: []
    },
    outputs: []
  };
}

function getToolPolicyDecision(
  toolPolicy: CompanionJudgmentToolPolicy,
  toolName: CompanionJudgmentToolCall["tool_name"]
): CompanionJudgmentToolPolicy["decisions"][number] | undefined {
  return toolPolicy.decisions.find((decision) => decision.tool_name === toolName);
}

function buildToolPolicyPrompt(toolPolicy: CompanionJudgmentToolPolicy): string {
  const allowedTools = toolPolicy.decisions
    .filter((decision) => decision.allowed && decision.tool_name !== "reaction-evaluation")
    .map((decision) => TOOL_NAME_TO_PROVIDER_FUNCTION[decision.tool_name]);
  const blockedTools = toolPolicy.decisions
    .filter((decision) => !decision.allowed && decision.tool_name !== "reaction-evaluation")
    .slice(0, 3)
    .map((decision) => TOOL_NAME_TO_PROVIDER_FUNCTION[decision.tool_name]);
  const shouldEvaluate = toolPolicy.decisions.some(
    (decision) => decision.tool_name === "reaction-evaluation" && decision.allowed
  );

  return [
    toolPolicy.active_groups.length > 0
      ? `Current turn focus groups: ${toolPolicy.active_groups.join(", ")}.`
      : "Current turn focus groups are ambiguous; only use tools with a clear payoff.",
    allowedTools.length > 0
      ? `Prioritize these tools first: ${allowedTools.join(", ")}.`
      : "No tool is strongly preferred right now; answer directly unless a tool is clearly necessary.",
    shouldEvaluate
      ? "When evidence tools matter, finish with reaction_evaluation so the reply sees pass/mixed/fail plus aspect scores."
      : "",
    blockedTools.length > 0
      ? `Avoid drifting into unrelated tools such as: ${blockedTools.join(", ")}.`
      : ""
  ]
    .filter((line) => line.length > 0)
    .join("\n");
}

function buildJudgmentToolPolicy(
  context: JudgmentToolExecutionContext
): CompanionJudgmentToolPolicy {
  const focusTags = uniqueTokens(
    [
      context.userMessageText,
      context.metadata.scene,
      context.metadata.participants,
      context.metadata.time_label,
      context.metadata.story_direction
    ].join(" ")
  ).slice(0, 24);
  const participantEntityIds = new Set(
    context.metadata.references.map((reference) => reference.entity_id)
  );
  const sceneCards = context.roleplayContext.sceneEntityIds
    .map((entityId) => context.references.cardsById.get(entityId))
    .filter((card): card is WorldCard => Boolean(card));
  const boundCards = context.roleplayContext.resolvedKnowledgeBindings
    .map((binding) => binding.card)
    .filter((card): card is WorldCard => Boolean(card));
  const boundScopes = new Set(
    context.roleplayContext.resolvedKnowledgeBindings.map((binding) => binding.scope)
  );
  const hasTurnContent = context.userMessageText.trim().length > 0;
  const asksQuestion = /[?]/.test(context.userMessageText);
  const asksForDecision = /(?:can|could|would|should|how|why|what|which|whether|judge|decide|plan|remember|react|respond|handle|allow|let|trust|believe|choose|next|\u5224\u65ad|\u51b3\u5b9a|\u8be5\u4e0d\u8be5|\u8981\u4e0d\u8981|\u53cd\u5e94|\u5e94\u5bf9|\u5904\u7406)/i.test(
    context.userMessageText
  );
  const asksForAction = /(?:fight|carry|push|run|hold|open|move|protect|survive|leave|take|keep|stop|hide|attack|follow|go|come|wait|help|guard|\u6218\u6597|\u642c\u8fd0|\u79fb\u52a8|\u4fdd\u62a4|\u79bb\u5f00|\u62ff\u8d70|\u505c\u4e0b|\u8eb2\u85cf|\u653b\u51fb|\u8ddf\u4e0a|\u8fc7\u53bb|\u7b49\u5f85|\u5e2e\u5fd9|\u7ee7\u7eed)/i.test(
    context.userMessageText
  );
  const groundedResponseRequired = hasTurnContent;
  const consequentialTurn =
    groundedResponseRequired &&
    (asksQuestion ||
      asksForDecision ||
      asksForAction ||
      context.metadata.scene.trim().length > 0 ||
      context.metadata.participants.trim().length > 0);
  const hasRuleContext =
    sceneCards.some((card) => card.type === "rule") ||
    boundCards.some((card) => card.type === "rule");
  const hasFactionContext =
    context.character.basics.faction_ids.length > 0 ||
    sceneCards.some((card) => card.type === "faction") ||
    boundCards.some((card) => card.type === "faction");
  const hasCommonSenseContext =
    boundScopes.has("common-sense") ||
    boundScopes.has("worldview") ||
    boundScopes.has("specialized");
  const hasEmbodiedContext =
    Object.values(context.character.attributes).some((value) => value > 0) ||
    context.character.current_state.physical_state.trim().length > 0 ||
    context.character.current_state.mental_state.trim().length > 0 ||
    context.character.current_state.disability_or_abnormality.trim().length > 0 ||
    context.character.vitals.hp_max > 0 ||
    context.character.vitals.mp_max > 0;
  const hasParticipantContext =
    participantEntityIds.size > 0 || context.metadata.participants.trim().length > 0;
  const skillOverlap = context.character.skills.reduce((best, skill) => {
    const definition = context.references.skillsById.get(skill.skill_id);
    const searchable = [
      definition?.name ?? skill.skill_id,
      definition?.category ?? "",
      definition?.description ?? "",
      definition?.source ?? "",
      skill.description
    ].join(" ");
    const overlap = focusTags.filter((tag) => uniqueTokens(searchable).includes(tag)).length;
    return Math.max(best, overlap);
  }, 0);
  const attributeOverlap = (Object.keys(context.character.attributes) as CharacterAttributeId[]).reduce(
    (best, attributeId) =>
      Math.max(
        best,
        focusTags.filter((tag) => ATTRIBUTE_KEYWORDS[attributeId].includes(tag)).length
      ),
    0
  );
  const relationshipParticipantMatch = context.roleplayContext.relationshipFacts.some((fact) =>
    participantEntityIds.has(fact.entity_id)
  );
  const identityFieldsPresent =
    context.character.basics.identity.trim().length > 0 ||
    context.character.basics.race_or_type.trim().length > 0 ||
    Boolean(context.character.basics.origin_region_id) ||
    boundScopes.has("identity");
  const hasLocationContext =
    sceneCards.some((card) => LOCATION_CARD_TYPES.includes(card.type)) ||
    context.metadata.scene.trim().length > 0;
  const hasSocialContext =
    hasParticipantContext ||
    relationshipParticipantMatch ||
    hasFactionContext ||
    hasToolKeyword(focusTags, "relationship-judgment") ||
    hasToolKeyword(focusTags, "faction-knowledge");
  const hasNormativeContext =
    hasRuleContext ||
    hasCommonSenseContext ||
    hasToolKeyword(focusTags, "world-rules") ||
    hasToolKeyword(focusTags, "common-sense-knowledge");
  const hasCapabilityContext =
    groundedResponseRequired &&
    (hasEmbodiedContext ||
      asksForAction ||
      asksForDecision ||
      hasToolKeyword(focusTags, "character-attributes") ||
      hasToolKeyword(focusTags, "character-skills"));

  const decisions = (
    Object.keys(JUDGMENT_TOOL_SPECS) as CompanionJudgmentToolCall["tool_name"][]
  )
    .map((toolName) => {
      const spec = JUDGMENT_TOOL_SPECS[toolName];
      const reasons: string[] = [];
      let allowed = false;

      switch (toolName) {
        case "character-skills":
          allowed =
            groundedResponseRequired &&
            context.character.skills.length > 0 &&
            (asksForAction ||
              asksForDecision ||
              hasToolKeyword(focusTags, "character-skills") ||
              skillOverlap > 0);
          if (allowed) {
            reasons.push(
              "Allowed because this grounded response may depend on trained execution, not only raw attributes."
            );
          }
          if (context.character.skills.length > 0 && hasToolKeyword(focusTags, "character-skills")) {
            reasons.push("Allowed because the turn explicitly asks about trained technique or learned methods.");
          }
          if (skillOverlap > 0) {
            reasons.push("Allowed because learned skills overlap the turn wording.");
          }
          if (context.character.skills.length > 0 && hasToolKeyword(focusTags, "character-attributes")) {
            reasons.push("Allowed because the turn asks what the character can practically do.");
          }
          break;
        case "character-attributes":
          allowed = hasCapabilityContext;
          if (groundedResponseRequired && hasEmbodiedContext) {
            reasons.push("Allowed because every grounded reaction should stay within the character's attributes, condition, and embodied limits.");
          }
          if (consequentialTurn) {
            reasons.push("Allowed because the turn requires a believable reaction, choice, or follow-through.");
          }
          if (hasToolKeyword(focusTags, "character-attributes")) {
            reasons.push("Allowed because the turn asks what the character can or would do.");
          }
          if (attributeOverlap > 0) {
            reasons.push("Allowed because the turn asks about ability, limits, or execution.");
          }
          if (skillOverlap === 0 && asksQuestion) {
            reasons.push("Allowed as a fallback capability check when no trained skill is clearly matched.");
          }
          break;
        case "location-knowledge":
          allowed =
            groundedResponseRequired &&
            (hasLocationContext || hasToolKeyword(focusTags, "location-knowledge"));
          if (groundedResponseRequired && sceneCards.some((card) => LOCATION_CARD_TYPES.includes(card.type))) {
            reasons.push("Allowed because grounded reactions should account for the active location and nearby environment.");
          }
          if (sceneCards.some((card) => LOCATION_CARD_TYPES.includes(card.type))) {
            reasons.push("Allowed because the current dialogue references location cards.");
          }
          if (context.metadata.scene.trim().length > 0) {
            reasons.push("Allowed because the scene description may constrain what is plausible nearby.");
          }
          break;
        case "faction-knowledge":
          allowed = groundedResponseRequired && hasFactionContext;
          if (allowed) {
            reasons.push("Allowed because faction loyalties and institutional ties can shape a grounded response.");
          }
          break;
        case "world-rules":
          allowed = groundedResponseRequired && hasNormativeContext && hasRuleContext;
          if (hasRuleContext) {
            reasons.push("Allowed because explicit rule cards are attached to the scene or bindings.");
          }
          if (boundScopes.has("common-sense") || boundScopes.has("worldview")) {
            reasons.push("Allowed because bound knowledge may contain normative constraints.");
          }
          if (!allowed && hasToolKeyword(focusTags, "world-rules")) {
            allowed = groundedResponseRequired && hasNormativeContext;
            reasons.push("Allowed because the turn explicitly asks about laws, rules, permission, or prohibitions.");
          }
          break;
        case "identity-knowledge":
          allowed = groundedResponseRequired && identityFieldsPresent;
          if (allowed) {
            reasons.push("Allowed because every grounded reaction should stay anchored to the character's identity, origin, and self-concept.");
          }
          break;
        case "common-sense-knowledge":
          allowed = groundedResponseRequired && hasCommonSenseContext;
          if (allowed) {
            reasons.push("Allowed because the character should filter this reaction through bound common sense, worldview, or specialized knowledge.");
          }
          break;
        case "relationship-judgment":
          allowed = groundedResponseRequired && hasSocialContext;
          if (relationshipParticipantMatch) {
            reasons.push("Allowed because this turn directly involves known relationship participants.");
          }
          if (context.character.relationships.length > 0 && hasParticipantContext) {
            reasons.push("Allowed because named or present participants may shift the character's stance even before an explicit social keyword appears.");
          }
          if (allowed && reasons.length === 0) {
            reasons.push("Allowed because the turn carries social context that can change the character's reaction.");
          }
          break;
        case "reaction-evaluation":
          allowed = groundedResponseRequired;
          if (allowed) {
            reasons.push("Allowed because every grounded reaction should end with a final pass, mixed, or fail adjudication.");
          }
          break;
        default:
          break;
      }

      return {
        tool_name: toolName,
        group: spec.group,
        priority: spec.priority,
        allowed,
        score: 0,
        reasons:
          reasons.length > 0
            ? reasons
            : [
                allowed
                  ? "Allowed because the current turn produced enough relevant policy signals."
                  : `Blocked because the current turn does not show enough ${spec.group} signals for this tool.`
              ]
      };
    })
    .map((decision) => {
      if (decision.tool_name === "common-sense-knowledge" && hasRuleContext) {
        return {
          ...decision,
          allowed: false,
          reasons: [
            "Blocked because explicit rule cards are available, so generic common sense is lower-value here."
          ]
        };
      }

      return decision;
    })
    .sort((left, right) => right.priority - left.priority);

  const activeGroups = [
    ...new Set(decisions.filter((decision) => decision.allowed).map((decision) => decision.group))
  ];

  return {
    query: context.userMessageText,
    focus_tags: focusTags,
    active_groups: activeGroups,
    decisions
  };
}

function countKeywordMatches(focusTags: string[], keywords: string[]): number {
  const keywordSet = new Set(keywords.map((keyword) => keyword.toLowerCase()));
  return focusTags.reduce(
    (count, tag) => (keywordSet.has(tag.toLowerCase()) ? count + 1 : count),
    0
  );
}

function hasToolKeyword(
  focusTags: string[],
  toolName: CompanionJudgmentToolCall["tool_name"]
): boolean {
  return countKeywordMatches(focusTags, TOOL_POLICY_KEYWORDS[toolName]) > 0;
}

async function loadRoleplayReferenceData(worldRoot: string): Promise<RoleplayReferenceData> {
  const [cards, characters, skills] = await Promise.all([
    listCards(worldRoot),
    listCharacters(worldRoot),
    listCharacterSkills(worldRoot)
  ]);

  return {
    cardsById: new Map(cards.map((card) => [card.id, card] as const)),
    charactersById: new Map(characters.map((character) => [character.id, character] as const)),
    skillsById: new Map(skills.map((skill) => [skill.id, skill] as const))
  };
}

function buildRoleplayContext(
  character: CharacterProfile,
  session: CompanionSession,
  currentTurn: CompanionTurnPart,
  references: RoleplayReferenceData
): RoleplayContext {
  const metadata = session.metadata;
  const originRegionName = resolveEntityName(character.basics.origin_region_id, references);
  const factionNames = character.basics.faction_ids
    .map((factionId) => resolveEntityName(factionId, references))
    .filter((value): value is string => typeof value === "string" && value.length > 0);
  const relationshipNotes = character.relationships
    .map((relationship) => describeRelationship(relationship, references))
    .filter((value) => value.length > 0);
  const relationshipFacts = character.relationships.map((relationship, index) => ({
    entity_id: relationship.target_entity_id,
    text: relationshipNotes[index] ?? "",
    tags: uniqueTokens(
      [
        relationship.target_entity_id,
        relationship.relation_type,
        relationship.attitude,
        relationship.description,
        resolveEntityName(relationship.target_entity_id, references) ?? ""
      ].join(" ")
    ).slice(0, 20)
  }));
  const resolvedKnowledgeBindings = character.grid_inventory.entries
    .filter((entry) => entry.entry_type === "knowledge")
    .map((entry) => resolveKnowledgeBinding(entry, character, references))
    .filter((binding): binding is ResolvedKnowledgeBinding => binding !== null);
  const identityKnowledgeNotes = resolvedKnowledgeBindings
    .filter((binding) => binding.scope === "identity")
    .map((binding) => binding.summary);
  const otherKnowledgeNotes = resolvedKnowledgeBindings
    .filter((binding) => binding.scope !== "identity")
    .map((binding) => binding.summary);
  const capabilityNotes = [
    buildAttributesSummary(character),
    buildSkillsSummary(character, references),
    buildInventorySummary(character, references),
    character.resources.wealth.trim().length > 0
      ? `Wealth and material standing: ${character.resources.wealth.trim()}`
      : "",
    buildVitalsSummary(character),
    buildSituationalConstraintSummary(character, session, currentTurn)
  ].filter((value) => value.length > 0);
  const embodimentNotes = [
    character.appearance.description.trim().length > 0
      ? `Appearance: ${character.appearance.description.trim()}`
      : "",
    character.appearance.body_shape.trim().length > 0
      ? `Build: ${character.appearance.body_shape.trim()}`
      : "",
    character.appearance.outfit.trim().length > 0
      ? `Usual outfit: ${character.appearance.outfit.trim()}`
      : "",
    character.appearance.signature_items.length > 0
      ? `Signature items: ${character.appearance.signature_items.join(", ")}`
      : "",
    character.current_state.physical_state.trim().length > 0
      ? `Physical state: ${character.current_state.physical_state.trim()}`
      : "",
    character.current_state.mental_state.trim().length > 0
      ? `Mental state: ${character.current_state.mental_state.trim()}`
      : "",
    character.current_state.disability_or_abnormality.trim().length > 0
      ? `Disability or abnormality: ${character.current_state.disability_or_abnormality.trim()}`
      : ""
  ].filter((value) => value.length > 0);
  const identityNotes = [
    character.basics.identity.trim().length > 0
      ? `Identity: ${character.basics.identity.trim()}`
      : "",
    character.basics.race_or_type.trim().length > 0
      ? `Race or type: ${character.basics.race_or_type.trim()}`
      : "",
    originRegionName ? `Origin region: ${originRegionName}` : "",
    factionNames.length > 0 ? `Faction ties: ${factionNames.join(", ")}` : "",
    ...identityKnowledgeNotes
  ].filter((value) => value.length > 0);
  const judgmentNotes = [
    character.personality.weakness.trim().length > 0
      ? `Weakness: ${character.personality.weakness.trim()}`
      : "",
    character.personality.core_conflict.trim().length > 0
      ? `Core conflict: ${character.personality.core_conflict.trim()}`
      : "",
    character.background.trauma_or_turning_points.length > 0
      ? `Turning points: ${character.background.trauma_or_turning_points.join("; ")}`
      : ""
  ].filter((value) => value.length > 0);
  const speakingNotes = [
    character.appearance.habits.trim().length > 0
      ? character.appearance.habits.trim()
      : "",
    character.background.current_position_origin.trim().length > 0
      ? `Current position origin: ${character.background.current_position_origin.trim()}`
      : "",
    metadata.scene ? `Scene: ${metadata.scene}` : "",
    metadata.time_label ? `Time: ${metadata.time_label}` : "",
    metadata.participants ? `Participants: ${metadata.participants}` : ""
  ].filter((value) => value.length > 0);

  const memories: RoleplayMemorySeed[] = [];
  pushRoleplayMemory(memories, {
    key: "summary",
    title: "Character Summary",
    text: character.summary,
    tags: [character.id, "summary", character.name]
  });
  pushRoleplayMemory(memories, {
    key: "identity-profile",
    title: "Identity Profile",
    text: identityNotes.join("\n"),
    tags: [
      character.id,
      "identity",
      character.basics.identity,
      character.basics.race_or_type,
      originRegionName ?? "",
      ...factionNames
    ]
  });
  pushRoleplayMemory(memories, {
    key: "appearance",
    title: "Appearance and Embodied State",
    text: embodimentNotes.join("\n"),
    tags: [character.id, "appearance", "state", ...character.appearance.signature_items]
  });
  pushRoleplayMemory(memories, {
    key: "traits",
    title: "Personality Traits",
    text: character.personality.traits.join(", "),
    tags: [character.id, "traits", ...character.personality.traits]
  });
  pushRoleplayMemory(memories, {
    key: "belief-and-drives",
    title: "Beliefs and Drives",
    text: [
      character.personality.belief.trim().length > 0
        ? `Belief: ${character.personality.belief.trim()}`
        : "",
      character.personality.core_desire.trim().length > 0
        ? `Core desire: ${character.personality.core_desire.trim()}`
        : "",
      character.personality.core_fear.trim().length > 0
        ? `Core fear: ${character.personality.core_fear.trim()}`
        : ""
    ]
      .filter((value) => value.length > 0)
      .join("\n"),
    tags: [character.id, "belief", "desire", "fear"]
  });
  pushRoleplayMemory(memories, {
    key: "judgment-anchors",
    title: "Judgment Anchors",
    text: judgmentNotes.join("\n"),
    tags: [character.id, "judgment", "weakness", "conflict", "turning-point"]
  });
  pushRoleplayMemory(memories, {
    key: "history",
    title: "History",
    text: [
      character.background.history,
      character.background.key_events.length > 0
        ? `Key events: ${character.background.key_events.join(", ")}`
        : ""
    ]
      .filter((value) => value.trim().length > 0)
      .join("\n"),
    tags: [character.id, "history", ...character.background.key_events]
  });
  pushRoleplayMemory(memories, {
    key: "current-situation",
    title: "Current Situation",
    text: [
      character.current_state.current_situation,
      character.background.current_position_origin.trim().length > 0
        ? `Current position origin: ${character.background.current_position_origin.trim()}`
        : ""
    ]
      .filter((value) => value.trim().length > 0)
      .join("\n"),
    tags: [character.id, "current-situation", metadata.scene, metadata.time_label]
  });
  pushRoleplayMemory(memories, {
    key: "capabilities",
    title: "Capabilities and Resources",
    text: capabilityNotes.join("\n"),
    tags: [character.id, "capabilities", "skills", "inventory", "resources"]
  });

  relationshipNotes.forEach((relationshipText, index) => {
    const relationship = character.relationships[index];
    pushRoleplayMemory(memories, {
      key: `relationship-${index + 1}`,
      title: `Relationship ${index + 1}`,
      text: relationshipText,
      tags: [
        character.id,
        "relationship",
        relationship?.target_entity_id ?? "",
        relationship?.relation_type ?? ""
      ]
    });
  });

  resolvedKnowledgeBindings.forEach((binding) => {
    pushRoleplayMemory(memories, {
      key: `knowledge-${binding.entry.id}`,
      title: `${KNOWLEDGE_SCOPE_LABELS[binding.scope]}: ${binding.title}`,
      text: binding.summary,
      tags: binding.tags,
      source: binding.source
    });
  });

  const queryTags = uniqueTokens(
    [
      character.id,
      character.name,
      ...character.personality.traits,
      ...character.basics.aliases,
      character.basics.identity,
      character.basics.race_or_type,
      originRegionName ?? "",
      ...factionNames,
      ...character.background.key_events,
      ...character.background.trauma_or_turning_points,
      ...character.appearance.signature_items,
      ...relationshipNotes,
      ...capabilityNotes,
      ...resolvedKnowledgeBindings.flatMap((binding) => binding.tags)
    ].join(" ")
  ).slice(0, 48);

  return {
    persona: {
      name: character.name,
      summary: character.summary,
      traits: character.personality.traits,
      belief: character.personality.belief,
      core_desire: character.personality.core_desire,
      core_fear: character.personality.core_fear,
      history: character.background.history,
      current_situation: character.current_state.current_situation,
      speaking_notes: speakingNotes,
      identity_notes: identityNotes,
      judgment_notes: judgmentNotes,
      embodiment_notes: embodimentNotes,
      capability_notes: capabilityNotes,
      relationship_notes: relationshipNotes,
      world_knowledge_notes: otherKnowledgeNotes
    },
    memories,
    queryTags,
    relationshipFacts,
    resolvedKnowledgeBindings,
    sceneEntityIds: [
      ...new Set(
        [
          ...metadata.references.map((reference) => reference.entity_id),
          ...(character.basics.origin_region_id ? [character.basics.origin_region_id] : []),
          ...character.basics.faction_ids,
          ...resolvedKnowledgeBindings.flatMap((binding) => binding.entity_ids)
        ].filter((value) => value.trim().length > 0)
      )
    ]
  };
}

function buildReactiveKnowledgeAtoms(input: {
  worldRoot: string;
  character: CharacterProfile;
  session: CompanionSession;
  currentTurn: CompanionTurnPart;
  userMessageText: string;
  references: RoleplayReferenceData;
  roleplayContext: RoleplayContext;
}): CompanionKnowledgeAtom[] {
  const atoms = new Map<string, CompanionKnowledgeAtom>();
  const worldId = input.worldRoot;
  const currentTurnText = buildUtteranceText(input.currentTurn);

  const pushAtom = (atom: CompanionKnowledgeAtom) => {
    if (atom.title.trim().length === 0 || atom.canonical_text.trim().length === 0) {
      return;
    }

    atoms.set(atom.id, atom);
  };

  pushAtom({
    id: makeReactiveAtomId("entity", input.character.id),
    world_id: worldId,
    scope: "objective",
    kind: "entity",
    entity_type: "character",
    title: input.character.name,
    canonical_text: `${input.character.name} is the current roleplayed character.`,
    surface_text: input.character.summary.trim() || input.character.name,
    affordance_text: `Any reaction should stay grounded in ${input.character.name}'s role, current state, and established history.`,
    tags: uniqueTokens(
      [
        input.character.id,
        input.character.name,
        input.character.basics.identity,
        input.character.basics.race_or_type,
        ...input.character.basics.aliases
      ].join(" ")
    ).slice(0, 24),
    semantic_tags: ["character", "self", "identity"],
    affordance_tags: ["react", "judge", "choose"],
    source_refs: [`character:${input.character.id}`],
    confidence: 1
  });

  if (input.character.personality.belief.trim().length > 0) {
    pushAtom({
      id: makeReactiveAtomId("belief", input.character.id),
      world_id: worldId,
      scope: "subjective",
      kind: "belief",
      title: `${input.character.name}'s belief`,
      canonical_text: input.character.personality.belief.trim(),
      surface_text: input.character.personality.belief.trim(),
      affordance_text: `This belief should shape how ${input.character.name} judges proposals and consequences.`,
      tags: uniqueTokens(input.character.personality.belief),
      semantic_tags: ["belief", "value", "judgment"],
      affordance_tags: ["judge", "refuse", "support"],
      source_refs: [`character:${input.character.id}:belief`],
      confidence: 0.92
    });
  }

  if (input.character.personality.core_desire.trim().length > 0) {
    pushAtom({
      id: makeReactiveAtomId("desire", input.character.id),
      world_id: worldId,
      scope: "subjective",
      kind: "goal",
      title: `${input.character.name}'s desire`,
      canonical_text: input.character.personality.core_desire.trim(),
      surface_text: input.character.personality.core_desire.trim(),
      affordance_text: `A plausible next beat can align with or frustrate this desire.`,
      tags: uniqueTokens(input.character.personality.core_desire),
      semantic_tags: ["desire", "goal", "motivation"],
      affordance_tags: ["pursue", "protect", "negotiate"],
      source_refs: [`character:${input.character.id}:desire`],
      confidence: 0.94
    });
  }

  if (input.character.personality.core_fear.trim().length > 0) {
    pushAtom({
      id: makeReactiveAtomId("fear", input.character.id),
      world_id: worldId,
      scope: "subjective",
      kind: "tension",
      title: `${input.character.name}'s fear`,
      canonical_text: input.character.personality.core_fear.trim(),
      surface_text: input.character.personality.core_fear.trim(),
      affordance_text: `This fear can create hesitation, refusal, caution, or overreaction.`,
      tags: uniqueTokens(input.character.personality.core_fear),
      semantic_tags: ["fear", "risk", "tension"],
      affordance_tags: ["hesitate", "avoid", "withdraw"],
      source_refs: [`character:${input.character.id}:fear`],
      confidence: 0.94
    });
  }

  if (input.character.personality.weakness.trim().length > 0) {
    pushAtom({
      id: makeReactiveAtomId("weakness", input.character.id),
      world_id: worldId,
      scope: "subjective",
      kind: "state",
      title: `${input.character.name}'s weakness`,
      canonical_text: input.character.personality.weakness.trim(),
      surface_text: input.character.personality.weakness.trim(),
      affordance_text: `This weakness limits or distorts believable reactions under pressure.`,
      tags: uniqueTokens(input.character.personality.weakness),
      semantic_tags: ["weakness", "limitation"],
      affordance_tags: ["limit", "strain", "misjudge"],
      source_refs: [`character:${input.character.id}:weakness`],
      confidence: 0.84
    });
  }

  if (input.character.current_state.current_situation.trim().length > 0) {
    pushAtom({
      id: makeReactiveAtomId("situation", input.character.id),
      world_id: worldId,
      scope: "scene",
      kind: "state",
      title: "Current situation",
      canonical_text: input.character.current_state.current_situation.trim(),
      surface_text: input.character.current_state.current_situation.trim(),
      affordance_text: "The next reaction should continue from this situation rather than reset the scene.",
      tags: uniqueTokens(input.character.current_state.current_situation),
      semantic_tags: ["current", "situation", "continuity"],
      affordance_tags: ["continue", "advance", "respond"],
      source_refs: [`character:${input.character.id}:current-situation`],
      confidence: 0.88
    });
  }

  if (input.session.metadata.scene.trim().length > 0) {
    pushAtom({
      id: makeReactiveAtomId("scene", input.session.id),
      world_id: worldId,
      scope: "scene",
      kind: "state",
      title: "Scene setup",
      canonical_text: input.session.metadata.scene.trim(),
      surface_text: input.session.metadata.scene.trim(),
      affordance_text: buildReactiveAffordanceText("scene", input.session.metadata.scene),
      tags: uniqueTokens(input.session.metadata.scene),
      semantic_tags: ["scene", "location", "environment"],
      affordance_tags: inferAffordanceTags(input.session.metadata.scene),
      source_refs: [`scene:${input.session.id}`],
      confidence: 0.9
    });
  }

  if (input.session.metadata.time_label.trim().length > 0) {
    pushAtom({
      id: makeReactiveAtomId("time", input.session.id),
      world_id: worldId,
      scope: "scene",
      kind: "state",
      title: "Scene time",
      canonical_text: input.session.metadata.time_label.trim(),
      surface_text: input.session.metadata.time_label.trim(),
      affordance_text: "Timing can change urgency, plausibility, and what comes next.",
      tags: uniqueTokens(input.session.metadata.time_label),
      semantic_tags: ["time", "timing"],
      affordance_tags: ["delay", "hurry", "wait"],
      source_refs: [`scene:${input.session.id}:time`],
      confidence: 0.8
    });
  }

  if (input.session.metadata.story_direction.trim().length > 0) {
    pushAtom({
      id: makeReactiveAtomId("direction", input.session.id),
      world_id: worldId,
      scope: "narrative",
      kind: "goal",
      title: "Story direction",
      canonical_text: input.session.metadata.story_direction.trim(),
      surface_text: input.session.metadata.story_direction.trim(),
      affordance_text:
        "This is a user-requested direction. Treat it as a soft narrative objective that must still pass character judgment, world logic, and situational consequences.",
      tags: uniqueTokens(input.session.metadata.story_direction).slice(0, 24),
      semantic_tags: ["story-direction", "soft-goal", "narrative-intent"],
      affordance_tags: inferAffordanceTags(input.session.metadata.story_direction),
      source_refs: [`session:${input.session.id}:story-direction`],
      confidence: 0.78
    });
  }

  input.session.reactive_state?.carryovers.forEach((carryover) => {
    const carryoverAtom = buildReactiveCarryoverAtom({
      worldId,
      sessionId: input.session.id,
      carryover
    });

    if (carryoverAtom) {
      pushAtom(carryoverAtom);
    }
  });

  input.session.metadata.references.forEach((reference) => {
    const entityName = resolveEntityName(reference.entity_id, input.references) ?? reference.name;
    const relatedCard = input.references.cardsById.get(reference.entity_id);
    const relatedCharacter = input.references.charactersById.get(reference.entity_id);
    const summarySource =
      relatedCharacter?.summary ??
      relatedCard?.summary ??
      `${entityName} is relevant to the current scene through ${reference.field}.`;
    pushAtom({
      id: makeReactiveAtomId("entity", reference.entity_id),
      world_id: worldId,
      scope: relatedCharacter ? "scene" : "objective",
      kind: "entity",
      entity_type: inferReactiveEntityType(reference.kind),
      title: entityName,
      canonical_text: summarySource.trim(),
      surface_text: `${entityName} referenced in ${reference.field}.`,
      affordance_text: buildReactiveAffordanceText(entityName, summarySource),
      tags: uniqueTokens([reference.name, reference.kind, reference.field, summarySource].join(" ")).slice(0, 24),
      semantic_tags: [reference.kind, reference.field],
      affordance_tags: inferAffordanceTags(summarySource),
      source_refs: [`reference:${reference.field}:${reference.entity_id}`],
      confidence: 0.85
    });
  });

  input.roleplayContext.relationshipFacts.forEach((relationship, index) => {
    const entityName = resolveEntityName(relationship.entity_id, input.references) ?? relationship.entity_id;
    pushAtom({
      id: makeReactiveAtomId("relationship", `${input.character.id}-${index}`),
      world_id: worldId,
      scope: "subjective",
      kind: "state",
      title: `Relationship with ${entityName}`,
      canonical_text: relationship.text.trim(),
      surface_text: relationship.text.trim(),
      affordance_text: `This relationship can change trust, tone, bargaining, or escalation toward ${entityName}.`,
      tags: relationship.tags,
      semantic_tags: ["relationship", "social", entityName],
      affordance_tags: ["trust", "pressure", "conflict", "ally"],
      source_refs: [`relationship:${input.character.id}:${relationship.entity_id}`],
      confidence: 0.86
    });
  });

  input.roleplayContext.resolvedKnowledgeBindings.forEach((binding) => {
    pushAtom({
      id: makeReactiveAtomId("knowledge", binding.entry.id),
      world_id: worldId,
      scope: mapKnowledgeScopeToReactiveScope(binding.scope),
      kind: mapKnowledgeScopeToReactiveKind(binding.scope),
      entity_type: inferReactiveEntityType(binding.card?.type ?? null),
      title: binding.title,
      canonical_text: binding.summary.trim(),
      surface_text: `${binding.title}. ${binding.summary.trim()}`,
      affordance_text: buildReactiveAffordanceText(binding.title, binding.summary),
      tags: binding.tags,
      semantic_tags: [binding.scope, ...(binding.card?.tags ?? [])].slice(0, 24),
      affordance_tags: inferAffordanceTags(binding.summary),
      source_refs: [binding.source, ...binding.entity_ids.map((entityId) => `entity:${entityId}`)],
      confidence: binding.scope === "identity" ? 0.9 : 0.82
    });

    if (binding.summary.trim().length > 0) {
      pushAtom({
        id: makeReactiveAtomId("affordance", binding.entry.id),
        world_id: worldId,
        scope: "narrative",
        kind: "affordance",
        title: `${binding.title} lead`,
        canonical_text: binding.summary.trim(),
        surface_text: `Narrative lead from ${binding.title}.`,
        affordance_text: buildReactiveAffordanceText(binding.title, binding.summary),
        tags: binding.tags,
        semantic_tags: ["lead", binding.scope, binding.title],
        affordance_tags: inferAffordanceTags(binding.summary),
        source_refs: [`affordance:${binding.entry.id}`],
        confidence: 0.74
      });
    }
  });

  input.session.messages.slice(-4).forEach((message) => {
    const text = buildUtteranceText(message).trim();

    if (text.length === 0) {
      return;
    }

    pushAtom({
      id: makeReactiveAtomId("turn", message.id),
      world_id: worldId,
      scope: "scene",
      kind: "event",
      title: `${message.role === "assistant" ? input.character.name : "User"} turn`,
      canonical_text: text,
      surface_text: text,
      affordance_text: "Recent turns create continuity and pressure for the next beat.",
      tags: uniqueTokens(text).slice(0, 24),
      semantic_tags: [message.role, "turn", "recent-event"],
      affordance_tags: inferAffordanceTags(text),
      source_refs: [`message:${message.id}`],
      confidence: 0.8,
      time_validity: {
        from: message.created_at
      }
    });
  });

  if (currentTurnText.length > 0) {
    pushAtom({
      id: makeReactiveAtomId("turn", `${input.session.id}-current`),
      world_id: worldId,
      scope: "scene",
      kind: queryLooksConflictual(currentTurnText) ? "tension" : "event",
      title: "Current user turn",
      canonical_text: currentTurnText,
      surface_text: currentTurnText,
      affordance_text: "The immediate reply should answer this turn and push the scene somewhere believable.",
      tags: uniqueTokens(currentTurnText).slice(0, 24),
      semantic_tags: ["current-turn", "user-turn"],
      affordance_tags: inferAffordanceTags(currentTurnText),
      source_refs: [`turn:${input.session.id}:current`],
      confidence: 0.95
    });

    pushAtom({
      id: makeReactiveAtomId("lead", `${input.session.id}-current`),
      world_id: worldId,
      scope: "narrative",
      kind: "affordance",
      title: "Immediate next beat",
      canonical_text: currentTurnText,
      surface_text: "Immediate reaction lead.",
      affordance_text: buildReactiveAffordanceText("current turn", currentTurnText),
      tags: uniqueTokens(currentTurnText).slice(0, 24),
      semantic_tags: ["next-beat", "reaction"],
      affordance_tags: inferAffordanceTags(currentTurnText),
      source_refs: [`turn:${input.session.id}:current:lead`],
      confidence: 0.84
    });
  }

  return [...atoms.values()];
}

function buildReactiveEdges(input: {
  atoms: CompanionKnowledgeAtom[];
  character: CharacterProfile;
  session: CompanionSession;
  userMessageText: string;
  references: RoleplayReferenceData;
  roleplayContext: RoleplayContext;
}): CompanionAtomEdge[] {
  const edges = new Map<string, CompanionAtomEdge>();
  const atomIds = new Set(input.atoms.map((atom) => atom.id));
  const currentCharacterId = makeReactiveAtomId("entity", input.character.id);
  const sceneId = makeReactiveAtomId("scene", input.session.id);
  const currentTurnId = makeReactiveAtomId("turn", `${input.session.id}-current`);

  const pushEdge = (
    fromAtomId: string,
    toAtomId: string,
    relation: CompanionAtomEdge["relation"],
    weight: number,
    directional = true
  ) => {
    if (!atomIds.has(fromAtomId) || !atomIds.has(toAtomId) || fromAtomId === toAtomId) {
      return;
    }

    const id = `${fromAtomId}:${relation}:${toAtomId}`;
    edges.set(id, {
      id,
      from_atom_id: fromAtomId,
      to_atom_id: toAtomId,
      relation,
      weight: roundUnitInterval(weight),
      directional
    });
  };

  pushEdge(currentCharacterId, makeReactiveAtomId("belief", input.character.id), "knows", 0.92);
  pushEdge(currentCharacterId, makeReactiveAtomId("desire", input.character.id), "desires", 0.96);
  pushEdge(currentCharacterId, makeReactiveAtomId("fear", input.character.id), "fears", 0.96);
  pushEdge(currentCharacterId, makeReactiveAtomId("weakness", input.character.id), "misunderstands", 0.58);
  pushEdge(currentCharacterId, makeReactiveAtomId("situation", input.character.id), "part_of", 0.76);
  pushEdge(currentTurnId, makeReactiveAtomId("lead", `${input.session.id}-current`), "can_lead_to", 0.9);
  pushEdge(currentTurnId, sceneId, "part_of", 0.88);

  input.session.metadata.references.forEach((reference) => {
    const entityAtomId = makeReactiveAtomId("entity", reference.entity_id);
    pushEdge(sceneId, entityAtomId, "located_in", 0.72, false);

    if (reference.kind === "character") {
      pushEdge(currentCharacterId, entityAtomId, "knows", 0.62, false);
    }
  });

  input.roleplayContext.relationshipFacts.forEach((relationship, index) => {
    const relationshipAtomId = makeReactiveAtomId("relationship", `${input.character.id}-${index}`);
    const targetAtomId = makeReactiveAtomId("entity", relationship.entity_id);
    pushEdge(currentCharacterId, relationshipAtomId, "knows", 0.84);
    pushEdge(relationshipAtomId, targetAtomId, "suggests", 0.76);
  });

  input.roleplayContext.resolvedKnowledgeBindings.forEach((binding) => {
    const knowledgeAtomId = makeReactiveAtomId("knowledge", binding.entry.id);
    const affordanceAtomId = makeReactiveAtomId("affordance", binding.entry.id);
    pushEdge(currentCharacterId, knowledgeAtomId, "knows", 0.88);
    pushEdge(knowledgeAtomId, affordanceAtomId, "can_lead_to", 0.8);
    binding.entity_ids.forEach((entityId) => {
      pushEdge(knowledgeAtomId, makeReactiveAtomId("entity", entityId), "suggests", 0.7, false);
    });
  });

  input.session.messages.slice(-4).forEach((message) => {
    pushEdge(makeReactiveAtomId("turn", message.id), sceneId, "part_of", 0.74);
    pushEdge(makeReactiveAtomId("turn", message.id), currentTurnId, "causes", 0.5, false);
  });

  return [...edges.values()];
}

function buildReactiveSceneState(input: {
  worldRoot: string;
  atoms: CompanionKnowledgeAtom[];
  character: CharacterProfile;
  session: CompanionSession;
  currentTurn: CompanionTurnPart;
  userMessageText: string;
  references: RoleplayReferenceData;
  roleplayContext: RoleplayContext;
}): CompanionSceneState {
  const atomIds = new Set(input.atoms.map((atom) => atom.id));
  const constraintSignal = detectConstraintSignal(input.userMessageText);
  const sceneId = input.session.id;
  const reactiveState = input.session.reactive_state;
  const carryoverGoalIds = getReactiveCarryoverAtomIds(input.session, ["goal"]);
  const carryoverTensionIds = getReactiveCarryoverAtomIds(input.session, ["tension"]);
  const carryoverVisibleIds = getReactiveCarryoverAtomIds(input.session, [
    "goal",
    "tension",
    "hook",
    "force",
    "note"
  ]);
  const locationAtomIds = [
    makeReactiveAtomId("scene", input.session.id),
    ...input.session.metadata.references
      .filter((reference) => reference.kind === "region")
      .map((reference) => makeReactiveAtomId("entity", reference.entity_id))
  ].filter((atomId) => atomIds.has(atomId));
  const participantIds = [
    makeReactiveAtomId("entity", input.character.id),
    ...input.session.metadata.references
      .filter((reference) => reference.kind === "character")
      .map((reference) => makeReactiveAtomId("entity", reference.entity_id))
  ].filter((atomId, index, list) => atomIds.has(atomId) && list.indexOf(atomId) === index);
  const recentEventIds = [
    ...input.session.messages.slice(-3).map((message) => makeReactiveAtomId("turn", message.id)),
    makeReactiveAtomId("turn", `${input.session.id}-current`)
  ].filter((atomId) => atomIds.has(atomId));
  const activeGoalIds = [
    makeReactiveAtomId("desire", input.character.id),
    makeReactiveAtomId("lead", `${input.session.id}-current`),
    makeReactiveAtomId("direction", input.session.id),
    ...carryoverGoalIds
  ].filter((atomId) => atomIds.has(atomId));
  const activeTensionIds = [
    makeReactiveAtomId("fear", input.character.id),
    makeReactiveAtomId("weakness", input.character.id),
    ...carryoverTensionIds,
    queryLooksConflictual(input.userMessageText)
      ? makeReactiveAtomId("turn", `${input.session.id}-current`)
      : ""
  ].filter((atomId) => atomId.length > 0 && atomIds.has(atomId));
  const currentPressure = {
    danger: roundUnitInterval(
      (queryLooksConflictual(input.userMessageText) ? 0.45 : 0.05) +
        (constraintSignal.hasStrain ? 0.12 : 0) +
        (constraintSignal.deniesRest ? 0.2 : 0)
    ),
    urgency: roundUnitInterval(
      (/(?:now|immediately|at once)/i.test(input.userMessageText) ? 0.45 : 0.08) +
        (constraintSignal.wantsContinuation ? 0.16 : 0) +
        (input.session.metadata.time_label.trim().length > 0 ? 0.08 : 0)
    ),
    hostility: roundUnitInterval(
      (queryLooksHostile(input.userMessageText) ? 0.5 : 0.04) +
        (participantIds.length > 2 ? 0.08 : 0)
    ),
    uncertainty: roundUnitInterval(
      (/[?]/.test(input.userMessageText) ? 0.32 : 0.08) +
        (input.session.metadata.scene.trim().length === 0 ? 0.08 : 0)
    )
  };

  return {
    scene_id: sceneId,
    world_id: input.worldRoot,
    location_atom_ids: locationAtomIds,
    participant_ids: participantIds,
    visible_atom_ids: [
      ...new Set([
        ...locationAtomIds,
        ...participantIds,
        ...input.session.metadata.references.map((reference) => makeReactiveAtomId("entity", reference.entity_id)),
        ...carryoverVisibleIds,
        ...recentEventIds
      ])
    ].filter((atomId) => atomIds.has(atomId)),
    active_goal_ids: activeGoalIds,
    active_tension_ids: activeTensionIds,
    recent_event_ids: recentEventIds,
    turn_index: input.session.messages.length,
    pressure: blendReactivePressure(reactiveState?.pressure_memory, currentPressure)
  };
}

function buildReactiveCharacterState(input: {
  atoms: CompanionKnowledgeAtom[];
  character: CharacterProfile;
  session: CompanionSession;
  roleplayContext: RoleplayContext;
}): CompanionCharacterCognitiveState {
  const atomIds = new Set(input.atoms.map((atom) => atom.id));
  const carryoverGoalIds = getReactiveCarryoverAtomIds(input.session, ["goal"]);
  const carryoverTensionIds = getReactiveCarryoverAtomIds(input.session, ["tension", "force"]);
  const traitText = [
    ...input.character.personality.traits,
    input.character.personality.core_desire,
    input.character.personality.core_fear,
    input.character.personality.belief,
    input.character.current_state.mental_state
  ].join(" ");

  return {
    character_id: input.character.id,
    known_atom_ids: input.atoms
      .filter((atom) => atom.scope !== "narrative" || atom.source_refs.some((ref) => ref.startsWith("affordance:")))
      .map((atom) => atom.id),
    belief_atom_ids: [
      makeReactiveAtomId("belief", input.character.id),
      ...input.roleplayContext.resolvedKnowledgeBindings
        .filter((binding) => binding.scope === "identity")
        .map((binding) => makeReactiveAtomId("knowledge", binding.entry.id))
    ].filter((atomId) => atomIds.has(atomId)),
    active_goal_ids: [
      makeReactiveAtomId("desire", input.character.id),
      makeReactiveAtomId("situation", input.character.id),
      makeReactiveAtomId("direction", input.session.id),
      ...carryoverGoalIds
    ].filter((atomId) => atomIds.has(atomId)),
    active_fear_ids: [
      makeReactiveAtomId("fear", input.character.id),
      makeReactiveAtomId("weakness", input.character.id),
      ...carryoverTensionIds
    ].filter((atomId) => atomIds.has(atomId)),
    relationship_bias: Object.fromEntries(
      input.character.relationships.map((relationship) => [
        relationship.target_entity_id,
        inferRelationshipBias(relationship)
      ])
    ),
    curiosity: inferPersonalityScalar(
      traitText,
      ["curious", "scholar", "investigate", "explore", "wonder", "question"],
      0.58
    ),
    aggression: inferPersonalityScalar(
      traitText,
      ["aggressive", "fierce", "violent", "harsh", "cruel", "combative"],
      0.48
    ),
    greed: inferPersonalityScalar(
      traitText,
      ["wealth", "gold", "profit", "money", "riches", "greedy"],
      0.42
    ),
    caution: inferPersonalityScalar(
      traitText,
      ["careful", "guarded", "cautious", "wary", "watchful", "hesitant"],
      0.54
    )
  };
}

function buildNextReactiveSessionState(input: {
  previousState?: CompanionReactiveSessionState;
  trace: CompanionReactiveTrace;
  updatedAt: string;
}): CompanionReactiveSessionState {
  const chosenBeat = input.trace.director.candidate_beats.find(
    (beat) => beat.id === input.trace.director.chosen_beat_id
  );
  const chosenMomentum = input.trace.momentum.candidates.find(
    (candidate) => candidate.id === input.trace.momentum.chosen_candidate_id
  );
  const turnCount = Math.floor(input.trace.scene_state.turn_index / 2) + 1;
  const maxTurns =
    input.previousState?.auto_turn_budget.max_turns ?? DEFAULT_REACTIVE_AUTO_TURN_LIMIT;
  const remainingTurns = Math.max(maxTurns - turnCount, 0);
  const budgetExhausted = remainingTurns === 0;
  const storyStatus = determineReactiveStoryStatus({
    directorStatus: input.trace.director.story_status,
    remainingTurns
  });
  const termination = buildReactiveTermination({
    trace: input.trace,
    chosenBeatType: chosenBeat?.type,
    storyStatus,
    budgetExhausted,
    remainingTurns
  });
  const decayedCarryovers = (input.previousState?.carryovers ?? [])
    .map((carryover) => ({
      ...carryover,
      source: "carry-forward" as const,
      prominence: roundUnitInterval(carryover.prominence * 0.82)
    }))
    .filter((carryover) => carryover.prominence >= 0.2);

  return {
    version: 1,
    updated_at: input.updatedAt,
    turn_count: turnCount,
    last_outcome_gate: input.trace.audit.outcome_gate,
    story_status: storyStatus,
    auto_turn_budget: {
      max_turns: maxTurns,
      remaining_turns: remainingTurns,
      exhausted: budgetExhausted
    },
    termination,
    pressure_memory: blendReactivePressure(
      input.previousState?.pressure_memory,
      input.trace.scene_state.pressure
    ),
    scene_theses: uniqueRecentStrings(
      [input.trace.director.scene_thesis, ...(input.previousState?.scene_theses ?? [])],
      4
    ),
    carryovers: mergeReactiveCarryovers([
      ...extractReactiveCarryovers(input.trace),
      ...decayedCarryovers
    ]).slice(0, 12),
    chosen_director_beat: chosenBeat
      ? {
          id: chosenBeat.id,
          type: chosenBeat.type,
          summary: chosenBeat.summary
        }
      : undefined,
    chosen_momentum: chosenMomentum
      ? {
          id: chosenMomentum.id,
          type: chosenMomentum.type,
          summary: chosenMomentum.summary
        }
      : undefined
  };
}

function extractReactiveCarryovers(trace: CompanionReactiveTrace): CompanionReactiveCarryover[] {
  const carryovers: CompanionReactiveCarryover[] = [];
  const chosenBeat = trace.director.candidate_beats.find(
    (beat) => beat.id === trace.director.chosen_beat_id
  );
  const chosenMomentum = trace.momentum.candidates.find(
    (candidate) => candidate.id === trace.momentum.chosen_candidate_id
  );
  const pushCarryover = (
    kind: CompanionReactiveCarryover["kind"],
    summary: string,
    source: CompanionReactiveCarryover["source"],
    prominence: number,
    relatedAtomIds: string[] = []
  ) => {
    const normalizedSummary = summary.trim();

    if (normalizedSummary.length === 0) {
      return;
    }

    carryovers.push({
      id: `carryover-${slugifyFragment(`${kind}-${normalizedSummary}`).slice(0, 48) || "entry"}`,
      kind,
      summary: normalizedSummary,
      source,
      prominence: roundUnitInterval(prominence),
      related_atom_ids: relatedAtomIds
    });
  };

  pushCarryover("note", trace.director.scene_thesis, "director", 0.7);
  trace.audit.hard_constraints.slice(0, 2).forEach((constraint) => {
    pushCarryover("tension", constraint, "audit", 0.9);
  });
  trace.audit.soft_pressures.slice(0, 2).forEach((pressure) => {
    pushCarryover("force", pressure, "audit", 0.72);
  });
  trace.audit.consequence_preview.slice(0, 1).forEach((preview) => {
    pushCarryover("note", preview, "audit", 0.58);
  });
  trace.director.latent_hooks.slice(0, 2).forEach((hook) => {
    pushCarryover("hook", hook, "director", 0.76);
  });

  if (chosenBeat) {
    pushCarryover("hook", chosenBeat.summary, "director", 0.8, chosenBeat.grounded_in_atoms);
  }

  if (chosenMomentum) {
    pushCarryover(
      mapMomentumTypeToCarryoverKind(chosenMomentum.type),
      chosenMomentum.summary,
      "momentum",
      0.84,
      chosenMomentum.based_on_atoms
    );
  }

  return carryovers;
}

function determineReactiveStoryStatus(input: {
  directorStatus: CompanionReactiveSessionState["story_status"];
  remainingTurns: number;
}): CompanionReactiveSessionState["story_status"] {
  if (input.directorStatus === "ended") {
    return "ended";
  }

  if (input.remainingTurns <= 1) {
    return "closing";
  }

  return "ongoing";
}

function buildReactiveTermination(input: {
  trace: CompanionReactiveTrace;
  chosenBeatType: string | undefined;
  storyStatus: CompanionReactiveSessionState["story_status"];
  budgetExhausted: boolean;
  remainingTurns: number;
}): CompanionReactiveSessionState["termination"] {
  const signals = [...input.trace.director.termination_signals];

  if (input.remainingTurns <= 1) {
    signals.push("Auto-turn budget is nearly exhausted.");
  }

  if (input.budgetExhausted) {
    return {
      should_stop: true,
      kind: "budget",
      reason: "The configured auto-turn budget has been exhausted.",
      signals
    };
  }

  if (input.storyStatus === "ended" && input.chosenBeatType === "catastrophe") {
    return {
      should_stop: true,
      kind: "catastrophe",
      reason: "A grounded catastrophic ending beat has been selected.",
      signals
    };
  }

  if (input.storyStatus === "ended" && input.chosenBeatType === "resolution") {
    return {
      should_stop: true,
      kind: "resolution",
      reason: "A grounded resolution beat has been selected.",
      signals
    };
  }

  return {
    should_stop: false,
    kind: "none",
    reason: input.remainingTurns <= 1 ? "The scene is entering its closing turn budget." : "",
    signals
  };
}

function mergeReactiveCarryovers(
  carryovers: CompanionReactiveCarryover[]
): CompanionReactiveCarryover[] {
  const merged = new Map<string, CompanionReactiveCarryover>();

  carryovers.forEach((carryover) => {
    const key = `${carryover.kind}:${normalizeCarryoverKey(carryover.summary)}`;
    const existing = merged.get(key);

    if (!existing) {
      merged.set(key, carryover);
      return;
    }

    merged.set(key, {
      ...existing,
      prominence: roundUnitInterval(Math.max(existing.prominence, carryover.prominence)),
      related_atom_ids: [...new Set([...existing.related_atom_ids, ...carryover.related_atom_ids])]
    });
  });

  return [...merged.values()].sort((left, right) => right.prominence - left.prominence);
}

function buildReactiveCarryoverAtom(input: {
  worldId: string;
  sessionId: string;
  carryover: CompanionReactiveCarryover;
}): CompanionKnowledgeAtom | null {
  const summary = input.carryover.summary.trim();

  if (summary.length === 0) {
    return null;
  }

  const descriptor = mapCarryoverToReactiveDescriptor(input.carryover.kind);

  return {
    id: makeReactiveCarryoverAtomId(input.sessionId, input.carryover.id),
    world_id: input.worldId,
    scope: descriptor.scope,
    kind: descriptor.kind,
    title: descriptor.title,
    canonical_text: summary,
    surface_text: summary,
    affordance_text: buildReactiveAffordanceText(descriptor.title, summary),
    tags: uniqueTokens(summary).slice(0, 24),
    semantic_tags: [`carryover-${input.carryover.kind}`, input.carryover.source],
    affordance_tags: inferAffordanceTags(summary),
    source_refs: [
      `session:${input.sessionId}:reactive-state:${input.carryover.id}`,
      ...input.carryover.related_atom_ids.map((atomId) => `atom:${atomId}`)
    ],
    confidence: roundUnitInterval(0.55 + input.carryover.prominence * 0.35)
  };
}

function getReactiveCarryoverAtomIds(
  session: CompanionSession,
  kinds: CompanionReactiveCarryover["kind"][]
): string[] {
  return (session.reactive_state?.carryovers ?? [])
    .filter((carryover) => kinds.includes(carryover.kind))
    .map((carryover) => makeReactiveCarryoverAtomId(session.id, carryover.id));
}

function makeReactiveCarryoverAtomId(sessionId: string, carryoverId: string): string {
  return makeReactiveAtomId("carryover", `${sessionId}-${carryoverId}`);
}

function mapCarryoverToReactiveDescriptor(kind: CompanionReactiveCarryover["kind"]): {
  scope: CompanionKnowledgeAtom["scope"];
  kind: CompanionKnowledgeAtom["kind"];
  title: string;
} {
  switch (kind) {
    case "goal":
      return {
        scope: "subjective",
        kind: "goal",
        title: "Persistent goal"
      };
    case "tension":
      return {
        scope: "scene",
        kind: "tension",
        title: "Persistent tension"
      };
    case "hook":
      return {
        scope: "narrative",
        kind: "affordance",
        title: "Persistent hook"
      };
    case "force":
      return {
        scope: "scene",
        kind: "state",
        title: "Persistent force"
      };
    case "note":
    default:
      return {
        scope: "scene",
        kind: "state",
        title: "Persistent note"
      };
  }
}

function mapMomentumTypeToCarryoverKind(
  type: string
): CompanionReactiveCarryover["kind"] {
  switch (type) {
    case "expedition":
    case "treasure-hook":
    case "recruitment":
      return "goal";
    case "threat":
    case "conflict":
    case "withdraw":
      return "tension";
    case "counteroffer":
    case "probe":
    case "question":
    case "reveal":
    default:
      return "hook";
  }
}

function blendReactivePressure(
  previousPressure: CompanionReactiveSessionState["pressure_memory"] | undefined,
  currentPressure: CompanionSceneState["pressure"]
): CompanionSceneState["pressure"] {
  if (!previousPressure) {
    return currentPressure;
  }

  return {
    danger: roundUnitInterval(previousPressure.danger * 0.28 + currentPressure.danger * 0.72),
    urgency: roundUnitInterval(previousPressure.urgency * 0.28 + currentPressure.urgency * 0.72),
    hostility: roundUnitInterval(
      previousPressure.hostility * 0.28 + currentPressure.hostility * 0.72
    ),
    uncertainty: roundUnitInterval(
      previousPressure.uncertainty * 0.28 + currentPressure.uncertainty * 0.72
    )
  };
}

function uniqueRecentStrings(values: string[], limit: number): string[] {
  const deduped = new Set<string>();
  const result: string[] = [];

  values.forEach((value) => {
    const normalizedValue = value.trim();

    if (normalizedValue.length === 0) {
      return;
    }

    const key = normalizedValue.toLowerCase();

    if (deduped.has(key)) {
      return;
    }

    deduped.add(key);
    result.push(normalizedValue);
  });

  return result.slice(0, limit);
}

function normalizeCarryoverKey(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, " ");
}

function makeReactiveAtomId(prefix: string, seed: string): string {
  const slug = slugifyFragment(seed).slice(0, 40);
  return `reactive-${prefix}-${slug || "entry"}`;
}

function mapKnowledgeScopeToReactiveScope(
  scope: CharacterKnowledgeBinding["scope"]
): CompanionKnowledgeAtom["scope"] {
  switch (scope) {
    case "identity":
      return "subjective";
    case "common-sense":
      return "objective";
    case "worldview":
      return "objective";
    case "specialized":
    default:
      return "subjective";
  }
}

function mapKnowledgeScopeToReactiveKind(
  scope: CharacterKnowledgeBinding["scope"]
): CompanionKnowledgeAtom["kind"] {
  switch (scope) {
    case "identity":
      return "belief";
    case "common-sense":
      return "rule";
    case "worldview":
      return "fact";
    case "specialized":
    default:
      return "fact";
  }
}

function inferReactiveEntityType(kind: string | null | undefined): CompanionKnowledgeAtom["entity_type"] {
  switch (kind) {
    case "character":
      return "character";
    case "region":
    case "world":
    case "map-region":
    case "settlement":
    case "resource-site":
      return "location";
    case "faction":
      return "faction";
    case "rule":
      return "rule";
    case "event":
      return "event";
    case "item":
      return "item";
    case "creature":
      return "creature";
    default:
      return undefined;
  }
}

function buildReactiveAffordanceText(title: string, text: string): string {
  const normalized = `${title} ${text}`.toLowerCase();

  if (/(dragon|treasure|mountain|ruin|expedition)/.test(normalized)) {
    return "This can lead to investigation, travel, bargaining over danger, or a concrete expedition hook.";
  }

  if (/(law|rule|oath|forbidden|illegal)/.test(normalized)) {
    return "This can justify refusal, correction, ritual obligation, or a conditional compromise.";
  }

  if (/(friend|enemy|trust|betray|relationship)/.test(normalized)) {
    return "This can shift tone, trust, leverage, or escalation between the people in the scene.";
  }

  return "This can shape the next reaction through follow-up questions, negotiation, movement, or changed attitude.";
}

function inferAffordanceTags(text: string): string[] {
  const normalized = text.toLowerCase();
  const tags = ["react"];

  if (/(dragon|treasure|mountain|ruin|expedition)/.test(normalized)) {
    tags.push("travel", "discovery", "expedition");
  }
  if (/(law|rule|oath|forbidden|illegal)/.test(normalized)) {
    tags.push("constraint", "judgment");
  }
  if (/(price|gold|coin|pay|reward)/.test(normalized)) {
    tags.push("negotiation", "price");
  }
  if (/(fight|kill|attack|threat|weapon|duel|hurt|violence)/.test(normalized)) {
    tags.push("conflict", "danger");
  }
  if (/[?]/.test(text) || /(?:what|where|why|how|who|when)/.test(normalized)) {
    tags.push("question", "probe");
  }

  return [...new Set(tags)];
}

function inferRelationshipBias(
  relationship: CharacterProfile["relationships"][number]
): number {
  const summary = [
    relationship.relation_type,
    relationship.attitude,
    relationship.description
  ]
    .join(" ")
    .toLowerCase();

  if (/(friend|ally|trust|love|loyal|friendship)/.test(summary)) {
    return 0.65;
  }

  if (/(enemy|hate|betray|rival|hostile)/.test(summary)) {
    return -0.65;
  }

  return 0;
}

function inferPersonalityScalar(text: string, positiveSignals: string[], fallback: number): number {
  const normalized = text.toLowerCase();
  const hits = positiveSignals.filter((signal) => normalized.includes(signal.toLowerCase())).length;
  return roundUnitInterval(fallback + hits * 0.08);
}

function queryLooksConflictual(text: string): boolean {
  return /(?:fight|kill|attack|threat|insult|duel|hit)/i.test(text);
}

function queryLooksHostile(text: string): boolean {
  return /(?:coward|weak|useless|liar|trash|hate)/i.test(text) || queryLooksConflictual(text);
}

type ConstraintSignal = {
  activity: string | null;
  hasStrain: boolean;
  hasLongDuration: boolean;
  wantsContinuation: boolean;
  deniesRest: boolean;
};

function buildSituationalConstraintSummary(
  character: CharacterProfile,
  session: CompanionSession,
  currentTurn: CompanionTurnPart
): string {
  const currentText = buildUtteranceText(currentTurn);
  const currentSignal = detectConstraintSignal(currentText);
  const previousSignals = session.messages
    .slice(-6)
    .map((message) => ({
      text: buildUtteranceText(message),
      signal: detectConstraintSignal(buildUtteranceText(message))
    }))
    .filter((entry) => entry.signal.hasStrain || entry.signal.deniesRest || entry.signal.hasLongDuration);
  const matchingPrevious =
    previousSignals.find(
      (entry) =>
        currentSignal.activity !== null &&
        entry.signal.activity !== null &&
        entry.signal.activity === currentSignal.activity
    ) ?? previousSignals[0];
  const hasPriorConstraintContext = previousSignals.length > 0;
  const impliesConstraint =
    character.current_state.physical_state.trim().length > 0 ||
    character.current_state.mental_state.trim().length > 0 ||
    character.current_state.disability_or_abnormality.trim().length > 0 ||
    character.vitals.hp_current < character.vitals.hp_max ||
    character.vitals.mp_current < character.vitals.mp_max ||
    currentSignal.deniesRest ||
    (currentSignal.wantsContinuation && hasPriorConstraintContext) ||
    (currentSignal.hasLongDuration && currentSignal.hasStrain) ||
    Boolean(matchingPrevious?.signal.hasLongDuration);

  if (!impliesConstraint) {
    return "";
  }

  const constitution = character.attributes.constitution;
  const evidence: string[] = [];
  const activity = currentSignal.activity ?? matchingPrevious?.signal.activity;

  if (matchingPrevious && matchingPrevious.text.trim().length > 0) {
    evidence.push(`Recent dialogue evidence: ${matchingPrevious.text.trim()}`);
  }

  if (currentSignal.hasLongDuration || matchingPrevious?.signal.hasLongDuration) {
    evidence.push("The situation implies prolonged activity or extended strain.");
  }

  if (currentSignal.deniesRest) {
    evidence.push("The current turn explicitly removes sleep or meaningful rest.");
  }

  if (currentSignal.wantsContinuation && hasPriorConstraintContext) {
    evidence.push("The current turn asks to continue despite prior exertion or pressure.");
  }

  if (activity) {
    evidence.push(`Relevant activity context: ${activity}.`);
  }

  if (character.current_state.physical_state.trim().length > 0) {
    evidence.push(`Physical state: ${character.current_state.physical_state.trim()}.`);
  }

  if (character.current_state.mental_state.trim().length > 0) {
    evidence.push(`Mental state: ${character.current_state.mental_state.trim()}.`);
  }

  if (character.current_state.disability_or_abnormality.trim().length > 0) {
    evidence.push(
      `Disability or abnormality: ${character.current_state.disability_or_abnormality.trim()}.`
    );
  }

  if (character.vitals.hp_max > 0 || character.vitals.mp_max > 0) {
    evidence.push(
      `Vitals context: HP ${character.vitals.hp_current}/${character.vitals.hp_max}, MP ${character.vitals.mp_current}/${character.vitals.mp_max}.`
    );
  }

  evidence.push(`Constitution evidence: ${constitution}/10.`);

  return [
    "Situation constraints: judge the reply through ordinary common sense, recent continuity, and the character's profile rather than automatic agreement.",
    ...evidence.map((item, index) => `${index + 1}. ${item}`),
    "If these factors make the requested reaction implausible, the character should hesitate, refuse, negotiate different terms, ask for recovery, or sound visibly impaired unless a stronger in-world reason overrides it."
  ].join(" ");
}

function detectConstraintSignal(text: string): ConstraintSignal {
  const normalized = text.trim().toLowerCase();
  const hasStrain = /(?:mine|mining|dig|work|labor|haul|carry|march|run|fight|guard|drill|forge)/i.test(
    text
  );
  const hasLongDuration = /(?:48\s*hours|24\s*hours|all day|whole day|entire day|all night|through the night|for hours|for a day|for two days)/i.test(
    text
  );
  const wantsContinuation = /(?:continue|keep|still|again|another|through tomorrow|more)/i.test(
    text
  );
  const deniesRest = /(?:without sleep|don't sleep|do not sleep|no sleep|without rest|don't rest|do not rest)/i.test(
    text
  );

  return {
    activity: detectConstraintActivity(normalized),
    hasStrain,
    hasLongDuration,
    wantsContinuation,
    deniesRest
  };
}

function detectConstraintActivity(text: string): string | null {
  if (/(?:mine|mining)/i.test(text)) {
    return "mining";
  }

  if (/(?:fight|battle|combat)/i.test(text)) {
    return "fighting";
  }

  if (/(?:march|travel|run)/i.test(text)) {
    return "continuous travel";
  }

  if (/(?:guard|watch|patrol)/i.test(text)) {
    return "continuous watch duty";
  }

  if (/(?:work|labor|haul|carry)/i.test(text)) {
    return "heavy labor";
  }

  return null;
}

function pushRoleplayMemory(target: RoleplayMemorySeed[], memory: RoleplayMemorySeed): void {
  if (memory.text.trim().length === 0) {
    return;
  }

  target.push(memory);
}

function runJudgmentTools(input: {
  character: CharacterProfile;
  userMessageText: string;
  metadata: CompanionDialogueMetadata;
  references: RoleplayReferenceData;
  roleplayContext: RoleplayContext;
  toolPolicy: CompanionJudgmentToolPolicy;
}): JudgmentTrace {
  const focusTags = uniqueTokens(
    [
      input.userMessageText,
      input.metadata.scene,
      input.metadata.participants,
      input.metadata.time_label
    ].join(" ")
  ).slice(0, 24);
  const toolRunners: Record<
    EvidenceJudgmentToolName,
    () => CompanionJudgmentToolCall
  > = {
    "character-attributes": () =>
      runAttributeJudgmentTool(input.character, input.userMessageText, focusTags),
    "character-skills": () =>
      runSkillJudgmentTool(input.character, input.references, input.userMessageText, focusTags),
    "location-knowledge": () => runLocationKnowledgeTool(input, focusTags),
    "faction-knowledge": () => runFactionKnowledgeTool(input, focusTags),
    "world-rules": () => runWorldRulesTool(input, focusTags),
    "identity-knowledge": () => runIdentityKnowledgeTool(input, focusTags),
    "common-sense-knowledge": () => runCommonSenseKnowledgeTool(input, focusTags),
    "relationship-judgment": () => runRelationshipJudgmentTool(input, focusTags)
  };
  const evidenceCalls = (Object.keys(toolRunners) as EvidenceJudgmentToolName[]).map((toolName) => {
    const decision = getToolPolicyDecision(input.toolPolicy, toolName);

    if (!decision?.allowed) {
      return buildSkippedJudgmentCall(
        toolName,
        input.userMessageText,
        input,
        decision?.reasons[0] ?? "Skipped by the current tool policy for this turn."
      );
    }

    return toolRunners[toolName]();
  });
  const reactionEvaluationDecision = getToolPolicyDecision(input.toolPolicy, "reaction-evaluation");
  const reactionEvaluationCall =
    reactionEvaluationDecision?.allowed === false
      ? buildSkippedJudgmentCall(
          "reaction-evaluation",
          input.userMessageText,
          input,
          reactionEvaluationDecision.reasons[0] ??
            "Skipped by the current tool policy for this turn."
        )
      : runReactionEvaluationTool(input, evidenceCalls, input.userMessageText);
  const calls = [...evidenceCalls, reactionEvaluationCall];
  const executedEvidenceCalls = evidenceCalls.filter((call) => call.status === "executed");

  return {
    calls,
    promptBlocks: [reactionEvaluationCall, ...executedEvidenceCalls]
      .filter((call) => call.status === "executed")
      .flatMap((call) =>
        call.outputs.map((output) => ({
          label: output.label,
          source: output.source,
          text: output.text
        }))
      )
      .slice(0, 6),
    queryTags: uniqueTokens(
      calls.flatMap((call) => call.outputs.flatMap((output) => output.tags)).join(" ")
    ).slice(0, 24)
  };
}

function runReactionEvaluationTool(
  context: JudgmentToolExecutionContext,
  evidenceCalls: CompanionJudgmentToolCall[],
  query: string
): CompanionJudgmentToolCall {
  const executedEvidenceCalls = evidenceCalls.filter(
    (call) => call.status === "executed" && call.tool_name !== "reaction-evaluation"
  );
  const focusTags = uniqueTokens(
    [query, context.metadata.scene, context.metadata.participants, context.metadata.time_label].join(" ")
  ).slice(0, 24);
  const constraintSignal = detectConstraintSignal(query);
  const aspectEntries = buildReactionEvaluationAspects(
    context,
    executedEvidenceCalls,
    query,
    constraintSignal
  );
  const aspectScores = Object.fromEntries(
    aspectEntries.map((aspect) => [aspect.name, roundUnitInterval(aspect.score)])
  );
  const aggregateScore = roundUnitInterval(
    aspectEntries.reduce((total, aspect) => total + aspect.score * aspect.weight, 0) /
      Math.max(
        1,
        aspectEntries.reduce((total, aspect) => total + aspect.weight, 0)
      )
  );
  const outcome = determineReactionOutcome(aspectEntries, aggregateScore);
  const evidencePreview = executedEvidenceCalls
    .flatMap((call) =>
      call.outputs.slice(0, 2).map((output) => `${output.label}: ${output.text}`)
    )
    .slice(0, 4)
    .join(" | ");

  return {
    tool_name: "reaction-evaluation",
    status: "executed",
    reason: "Combine evidence tools into aspect scores, a soft-threshold aggregate, and a final reaction gate.",
    query,
    inputs: {
      tags: focusTags,
      entity_ids: uniqueValues(executedEvidenceCalls.flatMap((call) => call.inputs.entity_ids)),
      attribute_ids: uniqueValues(executedEvidenceCalls.flatMap((call) => call.inputs.attribute_ids)),
      skill_ids: uniqueValues(executedEvidenceCalls.flatMap((call) => call.inputs.skill_ids))
    },
    outputs: [
      {
        label: "Reaction evaluation",
        source: "judgment-tool:reaction-evaluation",
        text: [
          `Outcome: ${outcome}.`,
          `Aggregate score: ${aggregateScore.toFixed(2)}.`,
          `Aspect scores: ${aspectEntries
            .map((aspect) => `${aspect.name} ${roundUnitInterval(aspect.score).toFixed(2)}`)
            .join(", ")}.`,
          `Interpretation: ${describeReactionOutcome(outcome)}.`,
          `Aspect guidance: ${aspectEntries.map((aspect) => `${aspect.name}: ${aspect.summary}`).join(" | ")}.`,
          evidencePreview.length > 0 ? `Key evidence: ${evidencePreview}.` : ""
        ]
          .filter((part) => part.length > 0)
          .join(" "),
        score: 0,
        tags: uniqueTokens(
          [query, outcome, ...aspectEntries.map((aspect) => aspect.name), evidencePreview].join(" ")
        ).slice(0, 24),
        aggregate_score: aggregateScore,
        outcome,
        aspect_scores: aspectScores
      }
    ]
  };
}

type ReactionEvaluationAspect = {
  name: string;
  score: number;
  weight: number;
  summary: string;
};

function buildReactionEvaluationAspects(
  context: JudgmentToolExecutionContext,
  evidenceCalls: CompanionJudgmentToolCall[],
  query: string,
  constraintSignal: ConstraintSignal
): ReactionEvaluationAspect[] {
  const aspects: ReactionEvaluationAspect[] = [];
  const attributeCall = evidenceCalls.find((call) => call.tool_name === "character-attributes");
  const skillCall = evidenceCalls.find((call) => call.tool_name === "character-skills");
  const locationCall = evidenceCalls.find((call) => call.tool_name === "location-knowledge");
  const factionCall = evidenceCalls.find((call) => call.tool_name === "faction-knowledge");
  const worldRulesCall = evidenceCalls.find((call) => call.tool_name === "world-rules");
  const identityCall = evidenceCalls.find((call) => call.tool_name === "identity-knowledge");
  const commonSenseCall = evidenceCalls.find((call) => call.tool_name === "common-sense-knowledge");
  const relationshipCall = evidenceCalls.find((call) => call.tool_name === "relationship-judgment");
  const relevantAttributeValues = uniqueValues(attributeCall?.inputs.attribute_ids ?? []).map(
    (attributeId) => context.character.attributes[attributeId as CharacterAttributeId]
  );
  const relevantSkillValues = uniqueValues(skillCall?.inputs.skill_ids ?? [])
    .map(
      (skillId) => context.character.skills.find((skill) => skill.skill_id === skillId)?.value ?? null
    )
    .filter((value): value is number => value !== null);
  const physicalStatePresent = context.character.current_state.physical_state.trim().length > 0;
  const mentalStatePresent = context.character.current_state.mental_state.trim().length > 0;
  const abnormalityPresent =
    context.character.current_state.disability_or_abnormality.trim().length > 0;
  const hpRatio =
    context.character.vitals.hp_max > 0
      ? context.character.vitals.hp_current / context.character.vitals.hp_max
      : 1;
  const mpRatio =
    context.character.vitals.mp_max > 0
      ? context.character.vitals.mp_current / context.character.vitals.mp_max
      : 1;
  const capabilityRelevant =
    attributeCall?.status === "executed" ||
    skillCall?.status === "executed" ||
    /(?:can|could|would|should|fight|carry|push|run|hold|open|move|protect|survive|leave|take|keep|stop|hide|attack|follow|go|come|wait|help|guard|judge|decide|plan|react|respond)/i.test(
      query
    );

  if (capabilityRelevant) {
    const attributeAverage =
      relevantAttributeValues.length > 0
        ? averageNumbers(relevantAttributeValues) / 10
        : averageNumbers(Object.values(context.character.attributes)) / 10;
    const skillAverage =
      relevantSkillValues.length > 0 ? averageNumbers(relevantSkillValues) / 10 : 0;
    let score = 0.28 + attributeAverage * 0.48 + skillAverage * 0.18;

    if (constraintSignal.hasStrain) {
      score -= 0.08;
    }
    if (constraintSignal.hasLongDuration) {
      score -= 0.16;
    }
    if (constraintSignal.deniesRest) {
      score -= 0.22;
    }
    if ((constraintSignal.hasLongDuration || constraintSignal.deniesRest) && context.character.attributes.constitution <= 3) {
      score -= 0.18;
    }
    if (constraintSignal.hasStrain && context.character.attributes.strength <= 3) {
      score -= 0.08;
    }
    if (physicalStatePresent) {
      score -= 0.10;
    }
    if (abnormalityPresent) {
      score -= 0.08;
    }
    if (hpRatio < 0.6) {
      score -= 0.12;
    }
    if (mpRatio < 0.4) {
      score -= 0.04;
    }

    aspects.push({
      name: "capability",
      score: clampUnitInterval(score),
      weight: 1.1,
      summary:
        relevantAttributeValues.length > 0 || relevantSkillValues.length > 0
          ? `Judge practical follow-through through the matched attributes and skills first.`
          : `No focused capability evidence was strong enough to guarantee easy compliance.`
    });
  }

  const continuityRelevant =
    constraintSignal.hasStrain ||
    constraintSignal.hasLongDuration ||
    constraintSignal.deniesRest ||
    constraintSignal.wantsContinuation ||
    physicalStatePresent ||
    mentalStatePresent ||
    abnormalityPresent ||
    hpRatio < 1 ||
    mpRatio < 1;

  if (continuityRelevant) {
    let score = 0.72;

    if (constraintSignal.hasStrain) {
      score -= 0.10;
    }
    if (constraintSignal.hasLongDuration) {
      score -= 0.18;
    }
    if (constraintSignal.deniesRest) {
      score -= 0.22;
    }
    if (constraintSignal.wantsContinuation) {
      score -= 0.08;
    }
    if (physicalStatePresent) {
      score -= 0.12;
    }
    if (mentalStatePresent) {
      score -= 0.06;
    }
    if (abnormalityPresent) {
      score -= 0.10;
    }
    if (hpRatio < 0.6) {
      score -= 0.14;
    }
    if (mpRatio < 0.4) {
      score -= 0.05;
    }
    if ((constraintSignal.hasLongDuration || constraintSignal.deniesRest) && context.character.attributes.constitution <= 3) {
      score -= 0.16;
    }

    aspects.push({
      name: "continuity",
      score: clampUnitInterval(score),
      weight: 1.15,
      summary:
        constraintSignal.deniesRest || constraintSignal.hasLongDuration
          ? `Recent continuity makes blind agreement risky; fatigue, strain, and recovery must still make sense.`
          : `Current state and recent continuity still constrain what a believable next reaction can be.`
    });
  }

  const normativeTexts = [
    ...(worldRulesCall?.outputs.map((output) => output.text) ?? []),
    ...(commonSenseCall?.outputs.map((output) => output.text) ?? [])
  ];
  if (normativeTexts.length > 0) {
    const score = inferEvidenceSupport(normativeTexts, {
      positive: ["allowed", "permit", "permitted", "acceptable", "normal", "customary", "duty", "must", "should"],
      negative: ["forbidden", "illegal", "ban", "banned", "must not", "cannot", "can't", "prohibited", "taboo"]
    });
    aspects.push({
      name: "normative",
      score,
      weight: 1,
      summary:
        score < 0.4
          ? `Rules or common norms push back against straightforward compliance.`
          : `Rules and common norms do not currently create a hard blocker.`
    });
  }

  const identityTexts = identityCall?.outputs.map((output) => output.text) ?? [];
  if (identityTexts.length > 0) {
    let score = inferEvidenceSupport(identityTexts, {
      positive: ["duty", "guardian", "investigator", "oath", "belief", "resolve", "identity", "origin"],
      negative: ["conflict", "fear", "weakness", "fracture", "shame"]
    });
    if (hasLeadingAgreementCue(query)) {
      score -= 0.08;
    }
    if (/(?:betray|abandon|deny|forget who you are|lie|pretend)/i.test(query)) {
      score -= 0.12;
    }
    aspects.push({
      name: "identity",
      score: clampUnitInterval(score),
      weight: 0.9,
      summary:
        score < 0.4
          ? `The requested framing pulls against identity, origin, or self-concept.`
          : `Identity evidence supports a stable in-character response.`
    });
  }

  const socialTexts = [
    ...(relationshipCall?.outputs.map((output) => output.text) ?? []),
    ...(factionCall?.outputs.map((output) => output.text) ?? [])
  ];
  if (socialTexts.length > 0) {
    const score = inferEvidenceSupport(socialTexts, {
      positive: ["ally", "trust", "loyal", "friend", "support", "cooperate"],
      negative: ["enemy", "hostile", "betray", "suspect", "rival", "threat"]
    });
    aspects.push({
      name: "social",
      score,
      weight: 0.85,
      summary:
        score < 0.4
          ? `Relationships or faction ties make a smooth yes less believable.`
          : `Social context does not strongly block the reaction on its own.`
    });
  }

  const environmentTexts = locationCall?.outputs.map((output) => output.text) ?? [];
  if (environmentTexts.length > 0) {
    const score = inferEvidenceSupport(environmentTexts, {
      positive: ["nearby", "reachable", "cover", "path", "route", "open", "safe"],
      negative: ["danger", "hazard", "sealed", "blocked", "hostile", "exposed", "distant"]
    });
    aspects.push({
      name: "environment",
      score,
      weight: 0.8,
      summary:
        score < 0.4
          ? `The active place or scene makes the requested follow-through costly or implausible.`
          : `The scene does not currently impose a hard environmental blocker.`
    });
  }

  if (aspects.length === 0) {
    aspects.push({
      name: "general",
      score: 0.55,
      weight: 1,
      summary: "No hard blocker surfaced, but the reply should still stay grounded in memory and character."
    });
  }

  return aspects;
}

function determineReactionOutcome(
  aspects: ReactionEvaluationAspect[],
  aggregateScore: number
): "pass" | "mixed" | "fail" {
  const hardFail = aspects.some(
    (aspect) =>
      ["capability", "continuity", "normative"].includes(aspect.name) && aspect.score <= 0.2
  );
  const softBlock = aspects.some((aspect) => aspect.score < 0.4);

  if (hardFail || aggregateScore < 0.34) {
    return "fail";
  }

  if (softBlock || aggregateScore < 0.68) {
    return "mixed";
  }

  return "pass";
}

function describeReactionOutcome(outcome: "pass" | "mixed" | "fail"): string {
  switch (outcome) {
    case "pass":
      return "The reply may proceed naturally if tone and memory still fit.";
    case "mixed":
      return "The reply should add hesitation, conditions, partial compliance, negotiation, or uncertainty instead of simple agreement.";
    case "fail":
      return "The reply should not simply comply or accept the user's framing; it should refuse, correct, interrupt, or redirect in character.";
    default:
      return "";
  }
}

function hasLeadingAgreementCue(userMessage: string): boolean {
  const lower = userMessage.toLowerCase();

  return /(?:you already know|then you know|of course you know|obviously|right\?|isn't it\?|aren't you\?)/.test(
    lower
  );
}

function inferEvidenceSupport(
  texts: string[],
  cues: {
    positive: string[];
    negative: string[];
  }
): number {
  if (texts.length === 0) {
    return 0.5;
  }

  const corpus = texts.join(" ").toLowerCase();
  const positiveHits = countCueMatches(corpus, cues.positive);
  const negativeHits = countCueMatches(corpus, cues.negative);
  return clampUnitInterval(0.5 + positiveHits * 0.07 - negativeHits * 0.12);
}

function countCueMatches(text: string, cues: string[]): number {
  return cues.reduce((count, cue) => count + (text.includes(cue.toLowerCase()) ? 1 : 0), 0);
}

function uniqueValues<T>(values: T[]): T[] {
  return [...new Set(values)];
}

function averageNumbers(values: number[]): number {
  if (values.length === 0) {
    return 0;
  }

  return values.reduce((total, value) => total + value, 0) / values.length;
}

function clampUnitInterval(value: number): number {
  if (value < 0) {
    return 0;
  }

  if (value > 1) {
    return 1;
  }

  return value;
}

function roundUnitInterval(value: number): number {
  return Math.round(clampUnitInterval(value) * 100) / 100;
}

function runAttributeJudgmentTool(

  character: CharacterProfile,
  userMessageText: string,
  focusTags: string[]
): CompanionJudgmentToolCall {
  const groundedResponseRequired = userMessageText.trim().length > 0;
  const inferredIntent =
    groundedResponseRequired &&
    /(?:can|could|would|should|how|judge|decide|plan|remember|react|respond)/i.test(
      userMessageText
    );
  const scoredAttributes = (Object.keys(character.attributes) as CharacterAttributeId[])
    .map((attributeId) => {
      const keywordMatches = focusTags.filter((tag) => ATTRIBUTE_KEYWORDS[attributeId].includes(tag));
      const score =
        keywordMatches.length * 5 +
        (groundedResponseRequired ? Math.max(1, character.attributes[attributeId] / 2) : 0) +
        (inferredIntent ? 2 : 0);

      return {
        attributeId,
        score,
        keywordMatches
      };
    })
    .filter((entry) => entry.score > 0)
    .sort((left, right) => right.score - left.score)
    .slice(0, 2);

  return {
    tool_name: "character-attributes",
    status: "executed",
    reason: "Check which character attributes should shape this turn's judgment and behavior.",
    query: userMessageText,
    inputs: {
      tags: focusTags,
      entity_ids: [],
      attribute_ids: scoredAttributes.map((entry) => entry.attributeId),
      skill_ids: []
    },
    outputs: scoredAttributes.map((entry) => {
      const value = character.attributes[entry.attributeId];
      return {
        label: `Attribute: ${ATTRIBUTE_LABELS[entry.attributeId]}`,
        source: "judgment-tool:character-attributes",
        text: `${ATTRIBUTE_LABELS[entry.attributeId]} ${value}/10 (${describeAttributeLevel(
          value
        )}). ${describeAttributeBehavior(entry.attributeId, value)}`,
        score: 0,
        tags: uniqueTokens(
          [
            entry.attributeId,
            ATTRIBUTE_LABELS[entry.attributeId],
            ...entry.keywordMatches
          ].join(" ")
        ).slice(0, 16),
        aspect_scores: {}
      };
    })
  };
}

function runSkillJudgmentTool(
  character: CharacterProfile,
  references: RoleplayReferenceData,
  userMessageText: string,
  focusTags: string[]
): CompanionJudgmentToolCall {
  const skills = character.skills
    .map((skill) => {
      const definition = references.skillsById.get(skill.skill_id);
      const searchable = [
        definition?.name ?? skill.skill_id,
        definition?.category ?? "",
        definition?.description ?? "",
        definition?.source ?? "",
        skill.description
      ].join(" ");
      const overlap = focusTags.filter((tag) => uniqueTokens(searchable).includes(tag));
      const score = overlap.length * 6 + skill.value;

      return {
        skill,
        definition,
        overlap,
        score
      };
    })
    .filter((entry) => entry.score > 0)
    .sort((left, right) => right.score - left.score)
    .slice(0, 2);

  return {
    tool_name: "character-skills",
    status: "executed",
    reason: "Check whether the character has relevant trained skills for this turn.",
    query: userMessageText,
    inputs: {
      tags: focusTags,
      entity_ids: [],
      attribute_ids: [],
      skill_ids: skills.map((entry) => entry.skill.skill_id)
    },
    outputs: skills.map((entry) => {
      const name = entry.definition?.name ?? entry.skill.skill_id;
      const category = entry.definition?.category ? `${entry.definition.category}; ` : "";
      const detail = entry.skill.description.trim() || entry.definition?.description || "";

      return {
        label: `Skill: ${name}`,
        source: "judgment-tool:character-skills",
        text: `${name} ${entry.skill.value}/10. ${category}${detail}`.trim(),
        score: 0,
        tags: uniqueTokens([name, detail, ...entry.overlap].join(" ")).slice(0, 16),
        aspect_scores: {}
      };
    })
  };
}

function runLocationKnowledgeTool(
  input: {
    character: CharacterProfile;
    userMessageText: string;
    metadata: CompanionDialogueMetadata;
    references: RoleplayReferenceData;
    roleplayContext: RoleplayContext;
  },
  focusTags: string[]
): CompanionJudgmentToolCall {
  const cards = input.roleplayContext.sceneEntityIds
    .map((entityId) => input.references.cardsById.get(entityId))
    .filter((card): card is WorldCard => Boolean(card))
    .filter((card) =>
      ["world", "region", "map-region", "settlement", "resource-site"].includes(card.type)
    )
    .map((card) => {
      const summary = summarizeSceneCard(card, input.references);
      const overlap = focusTags.filter((tag) => uniqueTokens(summary).includes(tag));
      const score =
        overlap.length * 5 +
        2 +
        (input.metadata.references.some((reference) => reference.entity_id === card.id) ? 3 : 0);

      return {
        card,
        summary,
        overlap,
        score
      };
    })
    .filter((entry) => entry.score > 0)
    .sort((left, right) => right.score - left.score)
    .slice(0, 3);

  return {
    tool_name: "location-knowledge",
    status: "executed",
    reason: "Check place and location cards that define what is locally plausible or dangerous.",
    query: input.userMessageText,
    inputs: {
      tags: focusTags,
      entity_ids: cards.map((entry) => entry.card.id),
      attribute_ids: [],
      skill_ids: []
    },
    outputs: cards.map((entry) => ({
      label: `Location knowledge: ${entry.card.title}`,
      source: "judgment-tool:location-knowledge",
      text: entry.summary,
      score: 0,
      tags: uniqueTokens([entry.card.title, entry.card.summary, ...entry.card.tags].join(" ")).slice(
        0,
        18
      ),
      aspect_scores: {}
    }))
  };
}

function runFactionKnowledgeTool(
  input: {
    character: CharacterProfile;
    userMessageText: string;
    metadata: CompanionDialogueMetadata;
    references: RoleplayReferenceData;
    roleplayContext: RoleplayContext;
  },
  focusTags: string[]
): CompanionJudgmentToolCall {
  const factionCards = dedupeCardsById(
    [
      ...input.character.basics.faction_ids.map((id) => input.references.cardsById.get(id)),
      ...input.roleplayContext.sceneEntityIds.map((id) => input.references.cardsById.get(id)),
      ...input.roleplayContext.resolvedKnowledgeBindings
        .map((binding) => binding.card)
        .filter((card): card is WorldCard => isWorldCardOfType(card, "faction"))
    ].filter((card): card is WorldCard => isWorldCardOfType(card, "faction"))
  )
    .map((card) => {
      const summary = summarizeSceneCard(card, input.references);
      const overlap = focusTags.filter((tag) => uniqueTokens(summary).includes(tag));
      const score =
        overlap.length * 5 +
        (input.character.basics.faction_ids.includes(card.id) ? 4 : 0) +
        (input.metadata.references.some((reference) => reference.entity_id === card.id) ? 2 : 0);

      return {
        card,
        summary,
        overlap,
        score
      };
    })
    .filter((entry) => entry.score > 0)
    .sort((left, right) => right.score - left.score)
    .slice(0, 3);

  return {
    tool_name: "faction-knowledge",
    status: "executed",
    reason: "Check faction loyalties, norms, and tensions that may change the character's stance.",
    query: input.userMessageText,
    inputs: {
      tags: focusTags,
      entity_ids: factionCards.map((entry) => entry.card.id),
      attribute_ids: [],
      skill_ids: []
    },
    outputs: factionCards.map((entry) => ({
      label: `Faction knowledge: ${entry.card.title}`,
      source: "judgment-tool:faction-knowledge",
      text: entry.summary,
      score: 0,
      tags: uniqueTokens([entry.card.title, entry.card.summary, ...entry.card.tags].join(" ")).slice(
        0,
        18
      ),
      aspect_scores: {}
    }))
  };
}

function runWorldRulesTool(
  input: {
    character: CharacterProfile;
    userMessageText: string;
    metadata: CompanionDialogueMetadata;
    references: RoleplayReferenceData;
    roleplayContext: RoleplayContext;
  },
  focusTags: string[]
): CompanionJudgmentToolCall {
  const ruleCards = dedupeCardsById(
    [
      ...input.roleplayContext.sceneEntityIds.map((id) => input.references.cardsById.get(id)),
      ...input.roleplayContext.resolvedKnowledgeBindings
        .map((binding) => binding.card)
        .filter((card): card is WorldCard => isWorldCardOfType(card, "rule"))
    ].filter((card): card is WorldCard => isWorldCardOfType(card, "rule"))
  )
    .map((card) => {
      const summary = summarizeCardKnowledgeBinding(
        {
          scope: "worldview",
          label: "",
          note: ""
        },
        card,
        input.references
      );
      const overlap = focusTags.filter((tag) => uniqueTokens(summary).includes(tag));
      const score = overlap.length * 6 + 2;

      return {
        card,
        summary,
        score
      };
    })
    .filter((entry) => entry.score > 0)
    .sort((left, right) => right.score - left.score)
    .slice(0, 3);

  return {
    tool_name: "world-rules",
    status: "executed",
    reason: "Check explicit rules, laws, and hard constraints relevant to the turn.",
    query: input.userMessageText,
    inputs: {
      tags: focusTags,
      entity_ids: ruleCards.map((entry) => entry.card.id),
      attribute_ids: [],
      skill_ids: []
    },
    outputs: ruleCards.map((entry) => ({
      label: `World rule: ${entry.card.title}`,
      source: "judgment-tool:world-rules",
      text: entry.summary,
      score: 0,
      tags: uniqueTokens([entry.card.title, entry.card.summary, ...entry.card.tags].join(" ")).slice(
        0,
        18
      ),
      aspect_scores: {}
    }))
  };
}

function runIdentityKnowledgeTool(
  input: {
    character: CharacterProfile;
    userMessageText: string;
    metadata: CompanionDialogueMetadata;
    references: RoleplayReferenceData;
    roleplayContext: RoleplayContext;
  },
  focusTags: string[]
): CompanionJudgmentToolCall {
  const outputs: CompanionJudgmentToolCall["outputs"] = [];
  const identityText = [
    input.character.basics.identity.trim().length > 0
      ? `Identity: ${input.character.basics.identity.trim()}`
      : "",
    input.character.basics.race_or_type.trim().length > 0
      ? `Race or type: ${input.character.basics.race_or_type.trim()}`
      : "",
    input.character.basics.origin_region_id
      ? `Origin region: ${resolveEntityName(input.character.basics.origin_region_id, input.references) ?? input.character.basics.origin_region_id}`
      : ""
  ]
    .filter((value) => value.length > 0)
    .join(". ");

  if (identityText.length > 0) {
    outputs.push({
      label: "Identity profile",
      source: "judgment-tool:identity-knowledge",
      text: identityText,
      score: 0,
      tags: uniqueTokens(identityText).slice(0, 16),
      aspect_scores: {}
    });
  }

  input.roleplayContext.resolvedKnowledgeBindings
    .filter((binding) => binding.scope === "identity")
    .slice(0, 2)
    .forEach((binding) => {
      outputs.push({
        label: `Identity knowledge: ${binding.title}`,
        source: "judgment-tool:identity-knowledge",
        text: binding.summary,
        score: 0,
        tags: binding.tags,
        aspect_scores: {}
      });
    });

  return {
    tool_name: "identity-knowledge",
    status: "executed",
    reason: "Check social identity, origin, and identity-bound knowledge that shape self-concept.",
    query: input.userMessageText,
    inputs: {
      tags: focusTags,
      entity_ids: input.roleplayContext.resolvedKnowledgeBindings
        .filter((binding) => binding.scope === "identity")
        .flatMap((binding) => binding.entity_ids),
      attribute_ids: [],
      skill_ids: []
    },
    outputs: outputs.filter((output) => output.text.trim().length > 0).slice(0, 3)
  };
}

function runCommonSenseKnowledgeTool(
  input: {
    character: CharacterProfile;
    userMessageText: string;
    metadata: CompanionDialogueMetadata;
    references: RoleplayReferenceData;
    roleplayContext: RoleplayContext;
  },
  focusTags: string[]
): CompanionJudgmentToolCall {
  const knowledge = input.roleplayContext.resolvedKnowledgeBindings
    .filter(
      (binding) =>
        binding.scope !== "identity" &&
        (!binding.card ||
          !["rule", "faction", "world", "region", "map-region", "settlement", "resource-site"].includes(
            binding.card.type
          ))
    )
    .map((binding) => {
      const overlap = focusTags.filter((tag) => binding.tags.includes(tag));
      const score = overlap.length * 6 + (binding.scope === "common-sense" ? 3 : 1);

      return {
        binding,
        score
      };
    })
    .filter((entry) => entry.score > 0)
    .sort((left, right) => right.score - left.score)
    .slice(0, 3);

  return {
    tool_name: "common-sense-knowledge",
    status: "executed",
    reason: "Check bound common-sense, worldview, and specialized knowledge outside of factions, places, and hard rules.",
    query: input.userMessageText,
    inputs: {
      tags: focusTags,
      entity_ids: knowledge.flatMap((entry) => entry.binding.entity_ids),
      attribute_ids: [],
      skill_ids: []
    },
    outputs: knowledge.map((entry) => ({
      label: `${KNOWLEDGE_SCOPE_LABELS[entry.binding.scope]}: ${entry.binding.title}`,
      source: `judgment-tool:common-sense-knowledge:${entry.binding.scope}`,
      text: entry.binding.summary,
      score: 0,
      tags: entry.binding.tags,
      aspect_scores: {}
    }))
  };
}

function runRelationshipJudgmentTool(
  input: {
    character: CharacterProfile;
    userMessageText: string;
    metadata: CompanionDialogueMetadata;
    references: RoleplayReferenceData;
    roleplayContext: RoleplayContext;
  },
  focusTags: string[]
): CompanionJudgmentToolCall {
  const participantEntityIds = new Set(input.metadata.references.map((reference) => reference.entity_id));
  const relationships = input.roleplayContext.relationshipFacts
    .map((fact) => {
      const overlap = focusTags.filter((tag) => fact.tags.includes(tag));
      const score = overlap.length * 6 + (participantEntityIds.has(fact.entity_id) ? 4 : 0);

      return {
        fact,
        overlap,
        score
      };
    })
    .filter((entry) => entry.score > 0)
    .sort((left, right) => right.score - left.score)
    .slice(0, 2);

  return {
    tool_name: "relationship-judgment",
    status: "executed",
    reason: "Check whether current participants or named entities should change the character's stance.",
    query: input.userMessageText,
    inputs: {
      tags: focusTags,
      entity_ids: relationships.map((entry) => entry.fact.entity_id),
      attribute_ids: [],
      skill_ids: []
    },
    outputs: relationships.map((entry) => ({
      label: `Relationship stance: ${resolveEntityName(entry.fact.entity_id, input.references) ?? entry.fact.entity_id}`,
      source: "judgment-tool:relationship-judgment",
      text: entry.fact.text,
      score: 0,
      tags: entry.fact.tags,
      aspect_scores: {}
    }))
  };
}

function dedupeCardsById(cards: WorldCard[]): WorldCard[] {
  const next = new Map<string, WorldCard>();
  cards.forEach((card) => next.set(card.id, card));
  return [...next.values()];
}

function isWorldCardOfType(
  card: WorldCard | undefined,
  type: WorldCard["type"]
): card is WorldCard {
  return card !== undefined && card.type === type;
}

function resolveKnowledgeBinding(
  entry: CharacterProfile["grid_inventory"]["entries"][number],
  character: CharacterProfile,
  references: RoleplayReferenceData
): ResolvedKnowledgeBinding | null {
  if (entry.source.kind === "card") {
    const card = references.cardsById.get(entry.source.card_id);

    if (!card) {
      return null;
    }

    const scope = entry.knowledge_scope ?? "worldview";
    const summary = summarizeCardKnowledgeBinding(
      {
        scope,
        label: entry.title,
        note: entry.note
      },
      card,
      references
    );
    const tags = uniqueTokens(
      [
        entry.id,
        entry.title,
        entry.summary,
        entry.note,
        ...entry.tags,
        card.id,
        card.title,
        card.summary,
        ...card.tags,
        ...card.references.map((reference) => reference.target_id)
      ].join(" ")
    ).slice(0, 24);

    return {
      entry,
      scope,
      title: entry.title.trim().length > 0 ? entry.title.trim() : card.title,
      summary,
      tags,
      source: `knowledge-grid:card:${scope}:${card.id}`,
      card,
      entity_ids: [card.id, ...card.references.map((reference) => reference.target_id)]
    };
  }

  if (entry.source.kind === "profile") {
    const resolved = resolveProfileKnowledgeField(character, entry.source.profile_field, references);

    if (!resolved || resolved.text.trim().length === 0) {
      return null;
    }

    const scope = entry.knowledge_scope ?? resolved.scope;
    const tags = uniqueTokens(
      [
        entry.id,
        entry.title,
        entry.summary,
        entry.note,
        ...entry.tags,
        resolved.label,
        resolved.text,
        ...resolved.tags
      ].join(" ")
    ).slice(0, 24);

    return {
      entry,
      scope,
      title: entry.title.trim().length > 0 ? entry.title.trim() : resolved.label,
      summary: [
        `${KNOWLEDGE_SCOPE_LABELS[scope]} from ${resolved.label}.`,
        resolved.text,
        entry.note.trim().length > 0 ? `Character note: ${entry.note.trim()}` : ""
      ]
        .filter((value) => value.length > 0)
        .join(" "),
      tags,
      source: `knowledge-grid:profile:${scope}:${entry.source.profile_field}`,
      entity_ids: resolved.entity_ids
    };
  }

  if (entry.source.kind === "entity") {
    const title = entry.title.trim().length > 0 ? entry.title.trim() : entry.source.entity_id;
    const summaryText = [entry.summary.trim(), entry.note.trim()].filter((value) => value.length > 0).join(" ");
    const scope = entry.knowledge_scope ?? inferKnowledgeScopeFromEntityKind(entry.source.entity_kind);

    if (title.length === 0 && summaryText.length === 0) {
      return null;
    }

    const tags = uniqueTokens(
      [
        entry.id,
        title,
        summaryText,
        entry.source.entity_id,
        entry.source.entity_kind,
        ...entry.tags
      ].join(" ")
    ).slice(0, 24);

    return {
      entry,
      scope,
      title,
      summary: [
        `${KNOWLEDGE_SCOPE_LABELS[scope]} reference from ${entry.source.entity_kind}.`,
        summaryText
      ]
        .filter((value) => value.length > 0)
        .join(" "),
      tags,
      source: `knowledge-grid:entity:${scope}:${entry.source.entity_kind}:${entry.source.entity_id}`,
      entity_ids: [entry.source.entity_id]
    };
  }

  const textBody = [entry.summary.trim(), entry.note.trim()].filter((value) => value.length > 0).join(" ");
  const title = entry.title.trim().length > 0 ? entry.title.trim() : "Freeform knowledge";
  const scope = entry.knowledge_scope ?? "specialized";

  if (title.length === 0 && textBody.length === 0) {
    return null;
  }

  const tags = uniqueTokens(
    [entry.id, title, textBody, ...entry.tags].join(" ")
  ).slice(0, 24);

  return {
    entry,
    scope,
    title,
    summary: [
      `${KNOWLEDGE_SCOPE_LABELS[scope]} note.`,
      title !== "Freeform knowledge" ? `Title: ${title}.` : "",
      textBody
    ]
      .filter((value) => value.length > 0)
      .join(" "),
    tags,
    source: `knowledge-grid:text:${scope}:${entry.id}`,
    entity_ids: []
  };
}

function inferKnowledgeScopeFromEntityKind(
  entityKind: CharacterProfile["grid_inventory"]["entries"][number]["source"] extends infer Source
    ? Source extends { kind: "entity"; entity_kind: infer Kind }
      ? Kind
      : never
    : never
): CharacterKnowledgeBinding["scope"] {
  switch (entityKind) {
    case "character":
      return "identity";
    case "rule":
      return "common-sense";
    case "character-skill":
    case "ai-skill":
      return "specialized";
    default:
      return "worldview";
  }
}

function resolveProfileKnowledgeField(
  character: CharacterProfile,
  profileField: CharacterGridProfileField,
  references: RoleplayReferenceData
): {
  label: string;
  text: string;
  scope: CharacterKnowledgeBinding["scope"];
  tags: string[];
  entity_ids: string[];
} | null {
  switch (profileField) {
    case "basics.identity":
      return buildProfileKnowledgeValue("Identity", character.basics.identity, "identity");
    case "basics.race_or_type":
      return buildProfileKnowledgeValue("Race or type", character.basics.race_or_type, "identity");
    case "basics.origin_region_id": {
      const entityId = character.basics.origin_region_id;
      const label = resolveEntityName(entityId, references) ?? entityId ?? "";
      return buildProfileKnowledgeValue("Origin region", label, "identity", entityId ? [entityId] : []);
    }
    case "background.history":
      return buildProfileKnowledgeValue("Background history", character.background.history, "worldview");
    case "background.key_events":
      return buildProfileKnowledgeValue(
        "Key events",
        character.background.key_events.join("; "),
        "worldview"
      );
    case "background.trauma_or_turning_points":
      return buildProfileKnowledgeValue(
        "Turning points",
        character.background.trauma_or_turning_points.join("; "),
        "worldview"
      );
    case "background.current_position_origin":
      return buildProfileKnowledgeValue(
        "Current position origin",
        character.background.current_position_origin,
        "worldview"
      );
    case "personality.belief":
      return buildProfileKnowledgeValue("Belief", character.personality.belief, "worldview");
    case "personality.core_desire":
      return buildProfileKnowledgeValue("Core desire", character.personality.core_desire, "worldview");
    case "personality.core_fear":
      return buildProfileKnowledgeValue("Core fear", character.personality.core_fear, "worldview");
    case "personality.weakness":
      return buildProfileKnowledgeValue("Weakness", character.personality.weakness, "specialized");
    case "personality.core_conflict":
      return buildProfileKnowledgeValue(
        "Core conflict",
        character.personality.core_conflict,
        "specialized"
      );
    case "current_state.current_situation":
      return buildProfileKnowledgeValue(
        "Current situation",
        character.current_state.current_situation,
        "specialized"
      );
    case "current_state.mental_state":
      return buildProfileKnowledgeValue("Mental state", character.current_state.mental_state, "specialized");
    case "current_state.physical_state":
      return buildProfileKnowledgeValue(
        "Physical state",
        character.current_state.physical_state,
        "specialized"
      );
    case "appearance.description":
      return buildProfileKnowledgeValue(
        "Appearance description",
        character.appearance.description,
        "specialized"
      );
    case "appearance.outfit":
      return buildProfileKnowledgeValue("Usual outfit", character.appearance.outfit, "specialized");
    case "appearance.signature_items":
      return buildProfileKnowledgeValue(
        "Signature items",
        character.appearance.signature_items.join(", "),
        "specialized"
      );
    default:
      return null;
  }
}

function buildProfileKnowledgeValue(
  label: string,
  rawText: string,
  scope: CharacterKnowledgeBinding["scope"],
  entityIds: string[] = []
): {
  label: string;
  text: string;
  scope: CharacterKnowledgeBinding["scope"];
  tags: string[];
  entity_ids: string[];
} | null {
  const text = rawText.trim();

  if (text.length === 0) {
    return null;
  }

  return {
    label,
    text,
    scope,
    tags: uniqueTokens([label, text].join(" ")).slice(0, 24),
    entity_ids: entityIds.filter((value): value is string => typeof value === "string" && value.length > 0)
  };
}

function describeAttributeLevel(value: number): string {
  if (value >= 9) {
    return "exceptional";
  }

  if (value >= 7) {
    return "strong";
  }

  if (value >= 5) {
    return "reliable";
  }

  if (value >= 3) {
    return "limited";
  }

  return "weak";
}

function describeAttributeBehavior(attributeId: CharacterAttributeId, value: number): string {
  const level = describeAttributeLevel(value);

  switch (attributeId) {
    case "strength":
      return level === "weak"
        ? "Physical force, endurance, and direct pressure are not this character's first answer."
        : "Physical force, endurance, and holding ground are believable options in a tense scene.";
    case "constitution":
      return level === "weak"
        ? "Endurance, recovery, and resisting injury or exhaustion are not reliable strengths for this character."
        : "Endurance, resilience, recovery, and surviving attrition are credible strengths in this turn.";
    case "technique":
      return level === "weak"
        ? "Fine control, stealth, and precise execution are risky for this character."
        : "Precision, stealth, and controlled execution are realistic ways this character may act.";
    case "intelligence":
      return level === "weak"
        ? "This character is less likely to solve the turn through layered deduction."
        : "This character is likely to test contradictions, analyze details, and judge claims carefully.";
    case "faith":
      return level === "weak"
        ? "Oaths, sacred duty, and spiritual resolve are not strong anchors here."
        : "Belief, vows, ritual logic, and spiritual conviction can meaningfully guide judgment.";
    case "charisma":
      return level === "weak"
        ? "Winning the moment through command or persuasion is difficult for this character."
        : "Persuasion, command presence, and social pressure are credible responses in this turn.";
    default:
      return "";
  }
}

function summarizeSceneCard(card: WorldCard, references: RoleplayReferenceData): string {
  const snippets = collectCardKnowledgeSnippets(card).slice(0, 4);
  const linked = card.references
    .slice(0, 3)
    .map((reference) => {
      const targetName = resolveEntityName(reference.target_id, references);
      return targetName ? `${reference.relation}: ${targetName}` : `${reference.relation}: ${reference.target_id}`;
    });

  return [
    `${card.title} (${card.type}).`,
    card.summary.trim(),
    snippets.length > 0 ? `Details: ${snippets.join(" | ")}` : "",
    linked.length > 0 ? `Links: ${linked.join(" | ")}` : ""
  ]
    .filter((value) => value.length > 0)
    .join(" ");
}

function summarizeCardKnowledgeBinding(
  binding: Pick<CharacterKnowledgeBinding, "scope" | "label" | "note">,
  card: WorldCard,
  references: RoleplayReferenceData
): string {
  const cardSnippets = collectCardKnowledgeSnippets(card).slice(0, 5);
  const cardReferenceNotes = card.references
    .slice(0, 4)
    .map((reference) => {
      const targetName = resolveEntityName(reference.target_id, references);
      return targetName ? `${reference.relation}: ${targetName}` : `${reference.relation}: ${reference.target_id}`;
    });

  return [
    `${KNOWLEDGE_SCOPE_LABELS[binding.scope]} from ${card.title}.`,
    binding.label.trim().length > 0 ? `Binding label: ${binding.label.trim()}.` : "",
    card.summary.trim().length > 0 ? card.summary.trim() : "",
    cardSnippets.length > 0 ? `Key details: ${cardSnippets.join(" | ")}` : "",
    cardReferenceNotes.length > 0 ? `Linked entities: ${cardReferenceNotes.join(" | ")}` : "",
    binding.note.trim().length > 0 ? `Character note: ${binding.note.trim()}` : ""
  ]
    .filter((value) => value.length > 0)
    .join(" ");
}

function collectCardKnowledgeSnippets(card: WorldCard): string[] {
  const snippets: string[] = [];

  if (card.tags.length > 0) {
    snippets.push(`Tags: ${card.tags.join(", ")}`);
  }

  collectNestedText(card.fields, snippets);
  return snippets.slice(0, 6);
}

function collectNestedText(value: unknown, snippets: string[], trail: string[] = []): void {
  if (snippets.length >= 8 || value === null || value === undefined) {
    return;
  }

  if (typeof value === "string") {
    const trimmed = value.trim();

    if (trimmed.length === 0) {
      return;
    }

    const label = trail.length > 0 ? `${trail.join(" > ")}: ` : "";
    snippets.push(`${label}${trimmed}`);
    return;
  }

  if (typeof value === "number" || typeof value === "boolean") {
    const label = trail.length > 0 ? `${trail.join(" > ")}: ` : "";
    snippets.push(`${label}${String(value)}`);
    return;
  }

  if (Array.isArray(value)) {
    value.forEach((entry) => collectNestedText(entry, snippets, trail));
    return;
  }

  if (typeof value === "object") {
    Object.entries(value).forEach(([key, entry]) =>
      collectNestedText(entry, snippets, [...trail, humanizeKey(key)])
    );
  }
}

function humanizeKey(value: string): string {
  return value.replace(/[_-]+/g, " ").trim();
}

function buildAttributesSummary(character: CharacterProfile): string {
  return `Attributes: Strength ${character.attributes.strength}/10, Constitution ${character.attributes.constitution}/10, Technique ${character.attributes.technique}/10, Intelligence ${character.attributes.intelligence}/10, Faith ${character.attributes.faith}/10, Charisma ${character.attributes.charisma}/10.`;
}

function buildSkillsSummary(
  character: CharacterProfile,
  references: RoleplayReferenceData
): string {
  if (character.skills.length === 0) {
    return "";
  }

  return `Skills: ${character.skills
    .map((skill) => {
      const name = references.skillsById.get(skill.skill_id)?.name ?? skill.skill_id;
      const description = skill.description.trim();
      return description.length > 0
        ? `${name} ${skill.value}/10 (${description})`
        : `${name} ${skill.value}/10`;
    })
    .join("; ")}.`;
}

function buildInventorySummary(
  character: CharacterProfile,
  references: RoleplayReferenceData
): string {
  if (character.inventory.length === 0) {
    return "";
  }

  return `Inventory: ${character.inventory
    .map((item) => {
      const name = references.cardsById.get(item.item_id)?.title ?? item.item_id;
      const note = item.note.trim();
      return note.length > 0
        ? `${item.quantity} x ${name} (${note})`
        : `${item.quantity} x ${name}`;
    })
    .join("; ")}.`;
}

function buildVitalsSummary(character: CharacterProfile): string {
  return `Vitals: HP ${character.vitals.hp_current}/${character.vitals.hp_max}, MP ${character.vitals.mp_current}/${character.vitals.mp_max}.`;
}

function describeRelationship(
  relationship: CharacterProfile["relationships"][number],
  references: RoleplayReferenceData
): string {
  const targetName = resolveEntityName(relationship.target_entity_id, references);

  return [
    relationship.relation_type.trim().length > 0
      ? `${relationship.relation_type.trim()} with ${targetName ?? relationship.target_entity_id}`
      : targetName ?? relationship.target_entity_id,
    relationship.attitude.trim().length > 0 ? `Attitude: ${relationship.attitude.trim()}` : "",
    relationship.description.trim().length > 0
      ? `Details: ${relationship.description.trim()}`
      : ""
  ]
    .filter((value) => value.length > 0)
    .join(". ");
}

function resolveEntityName(
  entityId: string | null | undefined,
  references: RoleplayReferenceData
): string | null {
  if (!entityId) {
    return null;
  }

  return (
    references.charactersById.get(entityId)?.name ??
    references.cardsById.get(entityId)?.title ??
    references.skillsById.get(entityId)?.name ??
    null
  );
}

function normalizeTurnPart(value: {
  action?: string;
  speech?: string;
}): CompanionTurnPart {
  return companionTurnPartSchema.parse({
    action: typeof value.action === "string" ? value.action.trim() : "",
    speech: typeof value.speech === "string" ? value.speech.trim() : ""
  });
}

function buildUtteranceText(part: CompanionTurnPart): string {
  return [part.action.trim(), part.speech.trim()].filter((value) => value.length > 0).join(" ");
}

function serializeTurnForMemory(label: string, part: CompanionTurnPart): string {
  const lines: string[] = [];

  if (part.action.trim().length > 0) {
    lines.push(`${label} action: ${part.action.trim()}`);
  }

  if (part.speech.trim().length > 0) {
    lines.push(`${label} speech: ${part.speech.trim()}`);
  }

  return lines.join("\n");
}

function serializeTurnForModel(message: CompanionMessage): string {
  const parts: string[] = [];

  if (message.action.trim().length > 0) {
    parts.push(`[Action]\n${message.action.trim()}`);
  }

  if (message.speech.trim().length > 0) {
    parts.push(`[Speech]\n${message.speech.trim()}`);
  }

  return parts.join("\n\n");
}

function parseStructuredReplyContent(content: string | undefined): CompanionTurnPart | null {
  if (!content) {
    return null;
  }

  const raw = content.trim();
  const cleaned = raw
    .replace(/^```json\s*/i, "")
    .replace(/^```\s*/i, "")
    .replace(/```$/i, "")
    .trim();

  try {
    const parsed = JSON.parse(cleaned) as {
      action?: unknown;
      speech?: unknown;
    };

    return normalizeTurnPart({
      action: typeof parsed.action === "string" ? parsed.action : "",
      speech: typeof parsed.speech === "string" ? parsed.speech : ""
    });
  } catch {
    const speech = cleaned.replace(/^"|"$/g, "").trim();

    if (speech.length === 0) {
      return null;
    }

    return normalizeTurnPart({
      speech
    });
  }
}
