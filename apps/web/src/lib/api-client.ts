export type WorldSummary = {
  id: string;
  title: string;
  summary: string;
  updated_at?: string;
};

export type AppSettingsInput = {
  provider: "fake" | "openai-compatible";
  baseUrl: string;
  model: string;
  apiKey: string;
  preset: "custom" | "crazyrouter";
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

export type DimensionNoteRecord = {
  dimension_id: string;
  title: string;
  summary: string;
  linked_card_ids: string[];
  unresolved_questions: string[];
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
  created_at: string;
  updated_at: string;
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
};

export type DeleteEntityResult = {
  deleted_id: string;
  deleted_kind: EntityIndexEntryRecord["kind"];
  cleaned_relationship_rows: number;
  cleaned_skill_rows: number;
};

export type GenerationTaskRecord = {
  id: string;
  scope: "card" | "pack";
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
  getWorld(worldId: string): Promise<WorldSummary>;
  getWorldDashboard(worldId: string): Promise<WorldDashboardPayload>;
  listCards(worldId: string): Promise<WorldCardRecord[]>;
  getCard(worldId: string, cardId: string): Promise<WorldCardRecord>;
  saveCard(worldId: string, card: WorldCardRecord): Promise<void>;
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
  getCharacter(worldId: string, characterId: string): Promise<CharacterProfileRecord>;
  saveCharacter(worldId: string, character: CharacterProfileRecord): Promise<void>;
  listEntities(worldId: string): Promise<EntityIndexEntryRecord[]>;
  deleteEntity(
    worldId: string,
    kind: EntityIndexEntryRecord["kind"],
    entityId: string
  ): Promise<DeleteEntityResult>;
  listGenerations(worldId: string): Promise<GenerationTaskRecord[]>;
  listDimensions(worldId: string): Promise<DimensionNoteRecord[]>;
  saveDimension(
    worldId: string,
    dimensionId: string,
    note: Omit<DimensionNoteRecord, "updated_at" | "dimension_id">
  ): Promise<DimensionNoteRecord>;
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
    async getWorld(worldId) {
      const response = await fetch(`${baseUrl}/api/worlds/${worldId}`);
      return readJson<WorldSummary>(response);
    },
    async getWorldDashboard(worldId) {
      const response = await fetch(`${baseUrl}/api/worlds/${worldId}/dashboard`);
      return readJson<WorldDashboardPayload>(response);
    },
    async listCards(worldId) {
      const response = await fetch(`${baseUrl}/api/worlds/${worldId}/cards`);
      return readJson<WorldCardRecord[]>(response);
    },
    async getCard(worldId, cardId) {
      const response = await fetch(`${baseUrl}/api/worlds/${worldId}/cards/${cardId}`);
      return readJson<WorldCardRecord>(response);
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
    async getCharacter(worldId, characterId) {
      const response = await fetch(`${baseUrl}/api/worlds/${worldId}/characters`);
      const characters = await readJson<CharacterProfileRecord[]>(response);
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

      await readJson<CharacterProfileRecord>(response);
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
        readJson<CharacterProfileRecord[]>(characterResponse),
        readJson<WorldCardRecord[]>(cardResponse),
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
          status: card.status
        });
      }

      return [
        ...characters.map((character) => ({
          id: character.id,
          kind: character.kind,
          name: character.name,
          summary: character.summary,
          status: character.status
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
      return readJson<DimensionNoteRecord[]>(response);
    },
    async saveDimension(worldId, dimensionId, note) {
      const response = await fetch(`${baseUrl}/api/worlds/${worldId}/dimensions/${dimensionId}`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify(note)
      });

      return readJson<DimensionNoteRecord>(response);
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
