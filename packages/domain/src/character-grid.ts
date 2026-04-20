import type {
  CharacterKnowledgeBinding,
  CharacterKnowledgeBindingScope,
  CharacterProfile
} from "./schemas";

export const CHARACTER_GRID_PROFILE_FIELD_DEFINITIONS = [
  {
    id: "basics.identity",
    label: "Identity",
    scope: "identity"
  },
  {
    id: "basics.race_or_type",
    label: "Race or Type",
    scope: "identity"
  },
  {
    id: "basics.origin_region_id",
    label: "Origin Region",
    scope: "identity"
  },
  {
    id: "background.history",
    label: "Background History",
    scope: "worldview"
  },
  {
    id: "background.key_events",
    label: "Key Events",
    scope: "worldview"
  },
  {
    id: "background.trauma_or_turning_points",
    label: "Turning Points",
    scope: "worldview"
  },
  {
    id: "background.current_position_origin",
    label: "Current Position Origin",
    scope: "worldview"
  },
  {
    id: "personality.belief",
    label: "Belief",
    scope: "worldview"
  },
  {
    id: "personality.core_desire",
    label: "Core Desire",
    scope: "worldview"
  },
  {
    id: "personality.core_fear",
    label: "Core Fear",
    scope: "worldview"
  },
  {
    id: "personality.weakness",
    label: "Weakness",
    scope: "specialized"
  },
  {
    id: "personality.core_conflict",
    label: "Core Conflict",
    scope: "specialized"
  },
  {
    id: "current_state.current_situation",
    label: "Current Situation",
    scope: "specialized"
  },
  {
    id: "current_state.mental_state",
    label: "Mental State",
    scope: "specialized"
  },
  {
    id: "current_state.physical_state",
    label: "Physical State",
    scope: "specialized"
  },
  {
    id: "appearance.description",
    label: "Appearance Description",
    scope: "specialized"
  },
  {
    id: "appearance.outfit",
    label: "Usual Outfit",
    scope: "specialized"
  },
  {
    id: "appearance.signature_items",
    label: "Signature Items",
    scope: "specialized"
  }
] as const satisfies ReadonlyArray<{
  id: string;
  label: string;
  scope: CharacterKnowledgeBindingScope;
}>;

export type CharacterGridProfileFieldId =
  (typeof CHARACTER_GRID_PROFILE_FIELD_DEFINITIONS)[number]["id"];

type CharacterGridContainer = CharacterProfile["grid_inventory"]["containers"][number];
type CharacterGridEntry = CharacterProfile["grid_inventory"]["entries"][number];

const DEFAULT_CONTAINERS: CharacterGridContainer[] = [
  {
    id: "field-kit",
    title: "Field Kit",
    kind: "items",
    columns: 8,
    rows: 6,
    note: "Physical items, tools, consumables, and carried equipment."
  },
  {
    id: "knowledge-archive",
    title: "Knowledge Archive",
    kind: "knowledge",
    columns: 10,
    rows: 10,
    note: "Bound knowledge, profile fragments, and custom notes."
  }
];

export function createDefaultCharacterGridInventory(): CharacterProfile["grid_inventory"] {
  return {
    version: 1,
    containers: DEFAULT_CONTAINERS.map((container) => ({ ...container })),
    entries: []
  };
}

export function ensureCharacterGridInventory(
  gridInventory: CharacterProfile["grid_inventory"] | undefined
): CharacterProfile["grid_inventory"] {
  const provided = gridInventory ?? createDefaultCharacterGridInventory();
  const containersById = new Map(
    provided.containers.map((container) => [container.id, container] as const)
  );

  for (const container of DEFAULT_CONTAINERS) {
    if (!containersById.has(container.id)) {
      containersById.set(container.id, { ...container });
    }
  }

  return {
    version: 1,
    containers: [...containersById.values()],
    entries: [...provided.entries]
  };
}

export function normalizeCharacterProfileCollections(
  character: CharacterProfile
): CharacterProfile {
  const gridInventory = migrateLegacyCollectionsToGrid(character);

  return {
    ...character,
    grid_inventory: gridInventory,
    inventory: deriveLegacyInventoryFromGrid(gridInventory),
    knowledge_bindings: deriveLegacyKnowledgeBindingsFromGrid(gridInventory)
  };
}

export function migrateLegacyCollectionsToGrid(
  character: Pick<CharacterProfile, "inventory" | "knowledge_bindings" | "grid_inventory">
): CharacterProfile["grid_inventory"] {
  const gridInventory = ensureCharacterGridInventory(character.grid_inventory);
  const entriesBySignature = new Map<string, CharacterGridEntry>();

  for (const entry of gridInventory.entries) {
    entriesBySignature.set(buildEntrySignature(entry), entry);
  }

  character.inventory.forEach((item, index) => {
    const legacyEntry: CharacterGridEntry = {
      id: `legacy-item-${item.item_id}-${index + 1}`,
      entry_type: "item",
      container_id: "field-kit",
      x: index % 8,
      y: Math.floor(index / 8),
      width: 1,
      height: 1,
      title: "",
      summary: "",
      note: item.note,
      tags: [],
      quantity: item.quantity,
      knowledge_scope: undefined,
      source: {
        kind: "card",
        card_id: item.item_id
      }
    };
    const signature = buildEntrySignature(legacyEntry);

    if (!entriesBySignature.has(signature)) {
      entriesBySignature.set(signature, legacyEntry);
    }
  });

  character.knowledge_bindings.forEach((binding, index) => {
    const legacyEntry: CharacterGridEntry = {
      id: `legacy-knowledge-${binding.card_id}-${index + 1}`,
      entry_type: "knowledge",
      container_id: "knowledge-archive",
      x: index % 10,
      y: Math.floor(index / 10),
      width: 1,
      height: 1,
      title: binding.label,
      summary: "",
      note: binding.note,
      tags: [],
      quantity: 1,
      knowledge_scope: binding.scope,
      source: {
        kind: "card",
        card_id: binding.card_id
      }
    };
    const signature = buildEntrySignature(legacyEntry);

    if (!entriesBySignature.has(signature)) {
      entriesBySignature.set(signature, legacyEntry);
    }
  });

  return {
    ...gridInventory,
    entries: [...entriesBySignature.values()].sort((left, right) =>
      left.id.localeCompare(right.id, "en")
    )
  };
}

export function deriveLegacyInventoryFromGrid(
  gridInventory: CharacterProfile["grid_inventory"]
): CharacterProfile["inventory"] {
  return gridInventory.entries
    .filter(
      (entry): entry is CharacterGridEntry & { source: { kind: "card"; card_id: string } } =>
        entry.entry_type === "item" && entry.source.kind === "card"
    )
    .map((entry) => ({
      item_id: entry.source.card_id,
      quantity: entry.quantity,
      note: entry.note
    }));
}

export function deriveLegacyKnowledgeBindingsFromGrid(
  gridInventory: CharacterProfile["grid_inventory"]
): CharacterKnowledgeBinding[] {
  return gridInventory.entries
    .filter(
      (entry): entry is CharacterGridEntry & {
        source: { kind: "card"; card_id: string };
        knowledge_scope: CharacterKnowledgeBindingScope;
      } =>
        entry.entry_type === "knowledge" &&
        entry.source.kind === "card" &&
        typeof entry.knowledge_scope === "string"
    )
    .map((entry) => ({
      card_id: entry.source.card_id,
      scope: entry.knowledge_scope,
      label: entry.title,
      note: entry.note
    }));
}

export function buildEntrySignature(entry: CharacterGridEntry): string {
  if (entry.source.kind === "card") {
    return `${entry.entry_type}:card:${entry.source.card_id}`;
  }

  if (entry.source.kind === "entity") {
    return `${entry.entry_type}:entity:${entry.source.entity_kind}:${entry.source.entity_id}`;
  }

  if (entry.source.kind === "profile") {
    return `${entry.entry_type}:profile:${entry.source.profile_field}`;
  }

  return `${entry.entry_type}:text:${entry.id}`;
}
