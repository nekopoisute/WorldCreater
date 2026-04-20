import type { CardType, EntityIndexEntry } from "@world/domain";
import { deleteAiSkill } from "./ai-skill-repository";
import { deleteCard } from "./card-repository";
import { deleteCharacter, listCharacters, saveCharacter } from "./character-repository";
import { deleteCharacterSkill } from "./character-skill-repository";

export type DeleteEntityInput = {
  kind: EntityIndexEntry["kind"];
  id: string;
};

export type DeleteEntityResult = {
  deleted_id: string;
  deleted_kind: EntityIndexEntry["kind"];
  cleaned_relationship_rows: number;
  cleaned_skill_rows: number;
};

const CARD_TYPE_BY_ENTITY_KIND = {
  region: "region",
  faction: "faction",
  event: "event",
  rule: "rule"
} as const satisfies Partial<Record<EntityIndexEntry["kind"], CardType>>;

function isCardBackedEntityKind(
  kind: EntityIndexEntry["kind"]
): kind is keyof typeof CARD_TYPE_BY_ENTITY_KIND {
  return kind in CARD_TYPE_BY_ENTITY_KIND;
}

async function deleteIndexedEntity(
  projectRoot: string,
  input: DeleteEntityInput
): Promise<void> {
  if (input.kind === "character") {
    await deleteCharacter(projectRoot, input.id);
    return;
  }

  if (!isCardBackedEntityKind(input.kind)) {
    throw new Error(`Unsupported entity kind: ${input.kind}`);
  }

  const cardType = CARD_TYPE_BY_ENTITY_KIND[input.kind];
  await deleteCard(projectRoot, cardType, input.id);
}

export async function deleteEntity(
  projectRoot: string,
  input: DeleteEntityInput
): Promise<DeleteEntityResult> {
  if (input.kind === "character-skill") {
    await deleteCharacterSkill(projectRoot, input.id);
  } else if (input.kind === "ai-skill") {
    await deleteAiSkill(projectRoot, input.id);
  } else {
    await deleteIndexedEntity(projectRoot, input);
  }

  const characters = await listCharacters(projectRoot);
  let cleanedRelationshipRows = 0;
  let cleanedSkillRows = 0;

  for (const character of characters) {
    const nextRelationships = character.relationships.filter((row) => {
      const keep = row.target_entity_id !== input.id;
      if (!keep) {
        cleanedRelationshipRows += 1;
      }
      return keep;
    });

    const nextSkills = character.skills.filter((row) => {
      const keep = !(input.kind === "character-skill" && row.skill_id === input.id);
      if (!keep) {
        cleanedSkillRows += 1;
      }
      return keep;
    });

    if (
      nextRelationships.length !== character.relationships.length ||
      nextSkills.length !== character.skills.length
    ) {
      await saveCharacter(projectRoot, {
        ...character,
        relationships: nextRelationships,
        skills: nextSkills
      });
    }
  }

  return {
    deleted_id: input.id,
    deleted_kind: input.kind,
    cleaned_relationship_rows: cleanedRelationshipRows,
    cleaned_skill_rows: cleanedSkillRows
  };
}
