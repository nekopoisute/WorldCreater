import { mkdir, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import {
  characterProfileSchema,
  normalizeCharacterProfileCollections,
  type CharacterProfile
} from "@world/domain";
import { deleteCard, listCards } from "./card-repository";
import { migrateCharacterCard } from "./character-migration";

const CHARACTER_DIRECTORY = "characters";

type SaveCharacterInput = Omit<CharacterProfile, "updated_at">;

function getCharacterPath(projectRoot: string, characterId: string): string {
  return join(projectRoot, CHARACTER_DIRECTORY, `${characterId}.json`);
}

export async function saveCharacter(
  projectRoot: string,
  input: SaveCharacterInput
): Promise<CharacterProfile> {
  const character = normalizeCharacterProfileCollections(
    characterProfileSchema.parse({
      ...input,
      updated_at: new Date().toISOString()
    })
  );
  const filePath = getCharacterPath(projectRoot, character.id);

  await mkdir(dirname(filePath), { recursive: true });
  await writeFile(filePath, JSON.stringify(character, null, 2));

  return character;
}

export async function listCharacters(projectRoot: string): Promise<CharacterProfile[]> {
  const characters = new Map<string, CharacterProfile>();
  let files: string[];

  try {
    files = await readdir(join(projectRoot, CHARACTER_DIRECTORY));
  } catch {
    files = [];
  }

  for (const file of files) {
    if (!file.endsWith(".json")) {
      continue;
    }

    try {
      const raw = await readFile(join(projectRoot, CHARACTER_DIRECTORY, file), "utf-8");
      const character = normalizeCharacterProfileCollections(
        characterProfileSchema.parse(JSON.parse(raw))
      );
      characters.set(character.id, character);
    } catch {
      // Ignore invalid character files.
    }
  }

  for (const card of await listCards(projectRoot)) {
    if (card.type !== "character" || characters.has(card.id)) {
      continue;
    }

    characters.set(card.id, migrateCharacterCard(card));
  }

  return [...characters.values()].sort((left, right) =>
    left.name.localeCompare(right.name, "zh-CN")
  );
}

export async function deleteCharacter(projectRoot: string, characterId: string): Promise<void> {
  await Promise.all([
    rm(getCharacterPath(projectRoot, characterId), { force: true }),
    deleteCard(projectRoot, "character", characterId)
  ]);
}
