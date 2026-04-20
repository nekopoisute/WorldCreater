import { readFile, readdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import {
  generationTaskSchema,
  worldManifestSchema,
  type GenerationTask
} from "@world/domain";

type SaveGenerationTaskInput = Omit<GenerationTask, "updated_at">;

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

export async function saveGenerationTask(
  worldRoot: string,
  input: SaveGenerationTaskInput
): Promise<GenerationTask> {
  const task = generationTaskSchema.parse({
    ...input,
    updated_at: new Date().toISOString()
  });
  const taskPath = join(worldRoot, "generations", `${task.id}.json`);

  await writeFile(taskPath, JSON.stringify(task, null, 2));
  await touchWorldManifest(worldRoot, task.updated_at);

  return task;
}

export async function listGenerationTasks(worldRoot: string): Promise<GenerationTask[]> {
  const tasks: GenerationTask[] = [];
  let files: string[];

  try {
    files = await readdir(join(worldRoot, "generations"));
  } catch {
    return tasks;
  }

  for (const file of files) {
    if (!file.endsWith(".json")) {
      continue;
    }

    try {
      const raw = await readFile(join(worldRoot, "generations", file), "utf-8");
      tasks.push(generationTaskSchema.parse(JSON.parse(raw)));
    } catch {
      // Ignore invalid generation files.
    }
  }

  tasks.sort(
    (left, right) => Date.parse(right.updated_at) - Date.parse(left.updated_at)
  );

  return tasks;
}
