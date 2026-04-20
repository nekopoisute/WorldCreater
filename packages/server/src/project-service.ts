import { mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import {
  projectManifestSchema,
  type ProjectManifest
} from "@world/domain";

export type CreateProjectInput = {
  title: string;
  summary?: string;
  default_language: string;
};

const PROJECT_SUBDIRECTORIES = [
  "modules/characters",
  "modules/rules",
  "modules/geography",
  "modules/civilizations",
  "derived/factions",
  "derived/characters",
  "derived/events",
  "indexes",
  "assets"
] as const;

function slugifyTitle(title: string): string {
  const slug = title
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

  return slug.length > 0 ? slug : "project";
}

export async function createProject(
  dataRoot: string,
  input: CreateProjectInput
): Promise<ProjectManifest & { root_dir: string }> {
  const now = new Date().toISOString();
  const id = slugifyTitle(input.title);

  const manifest = projectManifestSchema.parse({
    id,
    title: input.title,
    summary: input.summary ?? "",
    default_language: input.default_language,
    schema_version: 1,
    created_at: now,
    updated_at: now
  });

  const rootDir = join(dataRoot, id);
  await mkdir(dataRoot, { recursive: true });
  await mkdir(rootDir, { recursive: false });
  for (const directory of PROJECT_SUBDIRECTORIES) {
    await mkdir(join(rootDir, directory), { recursive: true });
  }

  await writeFile(join(rootDir, "project.json"), JSON.stringify(manifest, null, 2));

  return {
    ...manifest,
    root_dir: rootDir
  };
}

export async function getProject(
  dataRoot: string,
  projectId: string
): Promise<(ProjectManifest & { root_dir: string }) | null> {
  try {
    const rootDir = join(dataRoot, projectId);
    const raw = await readFile(join(rootDir, "project.json"), "utf-8");
    const parsed = projectManifestSchema.parse(JSON.parse(raw));
    return { ...parsed, root_dir: rootDir };
  } catch (error) {
    if (isMissingDirectoryError(error)) {
      return null;
    }

    throw error;
  }
}

export async function updateProject(
  dataRoot: string,
  projectId: string,
  patch:
    | Pick<ProjectManifest, "workspace">
    | Partial<Pick<ProjectManifest, "title" | "summary">>
): Promise<ProjectManifest> {
  const existing = await getProject(dataRoot, projectId);

  if (!existing) {
    throw new Error(`Unknown project: ${projectId}`);
  }

  const next = projectManifestSchema.parse({
    ...existing,
    ...patch,
    workspace:
      "workspace" in patch ? patch.workspace : existing.workspace,
    updated_at: new Date().toISOString()
  });

  await writeFile(join(existing.root_dir, "project.json"), JSON.stringify(next, null, 2));
  return next;
}

export async function listProjects(dataRoot: string): Promise<ProjectManifest[]> {
  let entries;

  try {
    entries = await readdir(dataRoot, { withFileTypes: true });
  } catch (error) {
    if (isMissingDirectoryError(error)) {
      return [];
    }

    throw error;
  }

  const projects: ProjectManifest[] = [];

  for (const entry of entries) {
    if (!entry.isDirectory()) {
      continue;
    }

    try {
      const raw = await readFile(join(dataRoot, entry.name, "project.json"), "utf-8");
      const parsed = projectManifestSchema.parse(JSON.parse(raw));
      projects.push(parsed);
    } catch {
      // Ignore invalid or missing manifests.
    }
  }

  projects.sort(
    (left, right) =>
      Date.parse(right.updated_at) - Date.parse(left.updated_at)
  );

  return projects;
}

function isMissingDirectoryError(error: unknown): error is NodeJS.ErrnoException {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === "ENOENT"
  );
}
