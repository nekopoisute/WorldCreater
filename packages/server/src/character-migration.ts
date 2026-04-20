import {
  characterProfileSchema,
  normalizeCharacterProfileCollections,
  type CharacterProfile,
  type WorldCard
} from "@world/domain";

export function migrateCharacterCard(card: WorldCard): CharacterProfile {
  const basics =
    typeof card.fields.basics === "object" && card.fields.basics !== null
      ? (card.fields.basics as Record<string, unknown>)
      : {};
  const name =
    typeof basics.name === "string" && basics.name.trim().length > 0
      ? basics.name.trim()
      : card.title;

  return normalizeCharacterProfileCollections(characterProfileSchema.parse({
    id: card.id,
    kind: "character",
    name,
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
    inventory: [],
    created_at: card.source.created_at,
    updated_at: card.updated_at
  }));
}
