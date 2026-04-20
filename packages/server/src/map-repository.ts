import { mkdir, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { isAbsolute, join, relative, resolve } from "node:path";
import { worldManifestSchema, worldMapSchema, type WorldMap } from "@world/domain";

type SaveMapInput = Omit<WorldMap, "updated_at">;

function getWorldManifestPath(worldRoot: string): string {
  return join(worldRoot, "world.json");
}

function getMapsDirectory(worldRoot: string): string {
  return join(worldRoot, "maps");
}

export function getMapPath(worldRoot: string, mapId: string): string {
  const mapsDirectory = resolve(getMapsDirectory(worldRoot));
  const filePath = resolve(mapsDirectory, `${mapId}.json`);
  const relativePath = relative(mapsDirectory, filePath);

  if (
    relativePath.length === 0 ||
    relativePath.startsWith("..") ||
    isAbsolute(relativePath)
  ) {
    throw new Error(`Invalid map id: ${mapId}`);
  }

  return filePath;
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

export async function saveMap(worldRoot: string, input: SaveMapInput): Promise<WorldMap> {
  const map = worldMapSchema.parse({
    ...input,
    updated_at: new Date().toISOString()
  });

  await mkdir(getMapsDirectory(worldRoot), { recursive: true });
  await writeFile(getMapPath(worldRoot, map.id), JSON.stringify(map, null, 2));
  await touchWorldManifest(worldRoot, map.updated_at);

  return map;
}

export async function getMap(worldRoot: string, mapId: string): Promise<WorldMap | null> {
  try {
    const raw = await readFile(getMapPath(worldRoot, mapId), "utf-8");
    return worldMapSchema.parse(JSON.parse(raw));
  } catch (error) {
    if (isMissingDirectoryError(error)) {
      return null;
    }

    throw error;
  }
}

export async function listMaps(worldRoot: string): Promise<WorldMap[]> {
  const maps: WorldMap[] = [];
  let files: string[];

  try {
    files = await readdir(getMapsDirectory(worldRoot));
  } catch (error) {
    if (isMissingDirectoryError(error)) {
      return maps;
    }

    throw error;
  }

  for (const file of files) {
    if (!file.endsWith(".json")) {
      continue;
    }

    try {
      const raw = await readFile(join(getMapsDirectory(worldRoot), file), "utf-8");
      maps.push(worldMapSchema.parse(JSON.parse(raw)));
    } catch {
      // Ignore invalid map files.
    }
  }

  maps.sort((left, right) => Date.parse(right.updated_at) - Date.parse(left.updated_at));

  return maps;
}

export async function deleteMap(
  worldRoot: string,
  mapId: string
): Promise<{ deleted_id: string } | null> {
  const existing = await getMap(worldRoot, mapId);

  if (!existing) {
    return null;
  }

  await rm(getMapPath(worldRoot, mapId), { force: true });
  await touchWorldManifest(worldRoot, new Date().toISOString());

  return {
    deleted_id: existing.id
  };
}

function isMissingDirectoryError(error: unknown): error is NodeJS.ErrnoException {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === "ENOENT"
  );
}
