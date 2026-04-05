import { mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import {
  projectManifestSchema,
  type ProjectManifest
} from "../../domain/src/index";

export type CreateProjectInput = {
  title: string;
  summary?: string;
  default_language: string;
};

const PROJECT_SUBDIRECTORIES = [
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
  const rootDir = join(dataRoot, id);

  await mkdir(rootDir, { recursive: true });
  for (const directory of PROJECT_SUBDIRECTORIES) {
    await mkdir(join(rootDir, directory), { recursive: true });
  }

  const manifest = projectManifestSchema.parse({
    id,
    title: input.title,
    summary: input.summary ?? "",
    default_language: input.default_language,
    schema_version: 1,
    created_at: now,
    updated_at: now
  });

  await writeFile(join(rootDir, "project.json"), JSON.stringify(manifest, null, 2));

  return {
    ...manifest,
    root_dir: rootDir
  };
}

export async function listProjects(dataRoot: string): Promise<ProjectManifest[]> {
  const entries = await readdir(dataRoot, { withFileTypes: true });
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
