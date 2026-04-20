import { mkdir, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { isAbsolute, join, relative, resolve } from "node:path";
import { worldManifestSchema, type WorldManifest } from "@world/domain";

export type CreateWorldInput = {
  title: string;
  summary?: string;
  default_language: string;
};

const WORLD_SUBDIRECTORIES = [
  "cards/world",
  "cards/regions",
  "cards/map-regions",
  "cards/factions",
  "cards/characters",
  "cards/settlements",
  "cards/resource-sites",
  "cards/events",
  "cards/rules",
  "cards/abilities",
  "cards/custom",
  "cards/items",
  "cards/flora",
  "dimensions",
  "maps",
  "packs",
  "skills",
  "generations",
  "assets"
] as const;

function slugifyTitle(title: string): string {
  const slug = title
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

  return slug.length > 0 ? slug : "world";
}

export async function createWorld(
  dataRoot: string,
  input: CreateWorldInput
): Promise<WorldManifest & { root_dir: string }> {
  const now = new Date().toISOString();
  const id = slugifyTitle(input.title);
  const manifest = worldManifestSchema.parse({
    id,
    title: input.title,
    summary: input.summary ?? "",
    default_language: input.default_language,
    schema_version: 2,
    created_at: now,
    updated_at: now
  });

  const rootDir = join(dataRoot, id);
  await mkdir(dataRoot, { recursive: true });
  await mkdir(rootDir, { recursive: false });

  for (const directory of WORLD_SUBDIRECTORIES) {
    await mkdir(join(rootDir, directory), { recursive: true });
  }

  await writeFile(join(rootDir, "world.json"), JSON.stringify(manifest, null, 2));

  return {
    ...manifest,
    root_dir: rootDir
  };
}

export async function getWorld(
  dataRoot: string,
  worldId: string
): Promise<(WorldManifest & { root_dir: string }) | null> {
  try {
    const rootDir = join(dataRoot, worldId);
    const raw = await readFile(join(rootDir, "world.json"), "utf-8");
    const manifest = worldManifestSchema.parse(JSON.parse(raw));
    return {
      ...manifest,
      root_dir: rootDir
    };
  } catch (error) {
    if (isMissingDirectoryError(error)) {
      return null;
    }

    throw error;
  }
}

export async function listWorlds(dataRoot: string): Promise<WorldManifest[]> {
  let entries;

  try {
    entries = await readdir(dataRoot, { withFileTypes: true });
  } catch (error) {
    if (isMissingDirectoryError(error)) {
      return [];
    }

    throw error;
  }

  const worlds: WorldManifest[] = [];

  for (const entry of entries) {
    if (!entry.isDirectory()) {
      continue;
    }

    try {
      const raw = await readFile(join(dataRoot, entry.name, "world.json"), "utf-8");
      worlds.push(worldManifestSchema.parse(JSON.parse(raw)));
    } catch {
      // Ignore invalid or missing world manifests.
    }
  }

  worlds.sort(
    (left, right) => Date.parse(right.updated_at) - Date.parse(left.updated_at)
  );

  return worlds;
}

export async function deleteWorld(
  dataRoot: string,
  worldId: string
): Promise<{ deleted_id: string } | null> {
  const rootDir = resolveWorldDirectory(dataRoot, worldId);

  if (!rootDir) {
    return null;
  }

  const world = await getWorld(dataRoot, worldId);

  if (!world) {
    return null;
  }

  await rm(rootDir, { recursive: true });

  return { deleted_id: world.id };
}

function resolveWorldDirectory(dataRoot: string, worldId: string): string | null {
  const root = resolve(dataRoot);
  const directory = resolve(root, worldId);
  const relativeDirectory = relative(root, directory);

  if (
    relativeDirectory.length === 0 ||
    relativeDirectory.startsWith("..") ||
    isAbsolute(relativeDirectory)
  ) {
    return null;
  }

  return directory;
}

function isMissingDirectoryError(error: unknown): error is NodeJS.ErrnoException {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === "ENOENT"
  );
}
