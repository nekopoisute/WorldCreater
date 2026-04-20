import { mkdir, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { dirname, join, relative, resolve } from "node:path";
import {
  worldCardSchema,
  worldManifestSchema,
  type CardType,
  type WorldCard
} from "@world/domain";

const CARD_FOLDER_BY_TYPE = {
  world: "cards/world",
  region: "cards/regions",
  "map-region": "cards/map-regions",
  faction: "cards/factions",
  character: "cards/characters",
  settlement: "cards/settlements",
  "resource-site": "cards/resource-sites",
  event: "cards/events",
  rule: "cards/rules",
  ability: "cards/abilities",
  custom: "cards/custom",
  item: "cards/items",
  flora: "cards/flora"
} as const satisfies Record<CardType, string>;

type SaveCardInput = Omit<WorldCard, "updated_at">;
const CARD_ID_PATTERN = /^[a-z0-9][a-z0-9-]*$/;

function assertSafeCardId(id: string): void {
  if (!CARD_ID_PATTERN.test(id)) {
    throw new Error(`Invalid card id: ${id}`);
  }
}

function getWorldManifestPath(worldRoot: string): string {
  return join(worldRoot, "world.json");
}

export function getCardPath(worldRoot: string, type: CardType, id: string): string {
  assertSafeCardId(id);

  const cardDirectory = resolve(worldRoot, CARD_FOLDER_BY_TYPE[type]);
  const cardPath = resolve(cardDirectory, `${id}.json`);
  const relativePath = relative(cardDirectory, cardPath);
  const isOutside =
    relativePath.startsWith("..") ||
    relativePath.includes("..\\") ||
    relativePath.includes("../");

  if (isOutside) {
    throw new Error(`Invalid card path for id: ${id}`);
  }

  return cardPath;
}

async function touchWorldManifest(worldRoot: string, updatedAt: string): Promise<void> {
  const manifestPath = getWorldManifestPath(worldRoot);
  const raw = await readFile(manifestPath, "utf-8");
  const manifest = worldManifestSchema.parse(JSON.parse(raw));

  await writeFile(
    manifestPath,
    JSON.stringify({ ...manifest, updated_at: updatedAt }, null, 2)
  );
}

export async function saveCard(
  worldRoot: string,
  input: SaveCardInput
): Promise<WorldCard> {
  const card = worldCardSchema.parse({
    ...input,
    updated_at: new Date().toISOString()
  });
  const cardPath = getCardPath(worldRoot, card.type, card.id);

  await mkdir(dirname(cardPath), { recursive: true });
  await writeFile(cardPath, JSON.stringify(card, null, 2));
  await touchWorldManifest(worldRoot, card.updated_at);

  return card;
}

export async function listCards(worldRoot: string): Promise<WorldCard[]> {
  const cards: WorldCard[] = [];

  for (const folder of Object.values(CARD_FOLDER_BY_TYPE)) {
    const absoluteFolder = join(worldRoot, folder);
    let files: string[];

    try {
      files = await readdir(absoluteFolder);
    } catch {
      continue;
    }

    for (const file of files) {
      if (!file.endsWith(".json")) {
        continue;
      }

      try {
        const raw = await readFile(join(absoluteFolder, file), "utf-8");
        cards.push(worldCardSchema.parse(JSON.parse(raw)));
      } catch {
        // Ignore invalid card files.
      }
    }
  }

  cards.sort(
    (left, right) => Date.parse(right.updated_at) - Date.parse(left.updated_at)
  );

  return cards;
}

export async function deleteCard(
  worldRoot: string,
  type: CardType,
  id: string
): Promise<void> {
  await rm(getCardPath(worldRoot, type, id), { force: true });
}

export { CARD_FOLDER_BY_TYPE };
