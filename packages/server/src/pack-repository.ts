import { readFile, readdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import {
  cardPackSchema,
  worldManifestSchema,
  type CardPack
} from "@world/domain";

type SavePackInput = Omit<CardPack, "updated_at">;

function getWorldManifestPath(worldRoot: string): string {
  return join(worldRoot, "world.json");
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

export async function savePack(
  worldRoot: string,
  input: SavePackInput
): Promise<CardPack> {
  const pack = cardPackSchema.parse({
    ...input,
    updated_at: new Date().toISOString()
  });
  const packPath = join(worldRoot, "packs", `${pack.id}.json`);

  await writeFile(packPath, JSON.stringify(pack, null, 2));
  await touchWorldManifest(worldRoot, pack.updated_at);

  return pack;
}

export async function listPacks(worldRoot: string): Promise<CardPack[]> {
  const packs: CardPack[] = [];
  let files: string[];

  try {
    files = await readdir(join(worldRoot, "packs"));
  } catch {
    return packs;
  }

  for (const file of files) {
    if (!file.endsWith(".json")) {
      continue;
    }

    try {
      const raw = await readFile(join(worldRoot, "packs", file), "utf-8");
      packs.push(cardPackSchema.parse(JSON.parse(raw)));
    } catch {
      // Ignore invalid pack files.
    }
  }

  packs.sort(
    (left, right) => Date.parse(right.updated_at) - Date.parse(left.updated_at)
  );

  return packs;
}
