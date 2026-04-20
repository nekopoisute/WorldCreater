import { mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import { dirname, join, relative, resolve } from "node:path";
import {
  moduleSchema,
  projectManifestSchema,
  type WorldModule
} from "@world/domain";

const MODULE_FOLDER_BY_TYPE = {
  character: "modules/characters",
  rule: "modules/rules",
  geography: "modules/geography",
  civilization: "modules/civilizations",
  "derived-faction": "derived/factions",
  "derived-character": "derived/characters",
  "derived-event": "derived/events"
} as const;

type ModuleType = keyof typeof MODULE_FOLDER_BY_TYPE;
type SaveModuleInput = Omit<WorldModule, "updated_at">;
const MODULE_ID_PATTERN = /^[a-z0-9][a-z0-9-]*$/;

function assertSafeModuleId(id: string): void {
  if (!MODULE_ID_PATTERN.test(id)) {
    throw new Error(`Invalid module id: ${id}`);
  }
}

export function getModulePath(
  projectRoot: string,
  type: ModuleType,
  id: string
): string {
  assertSafeModuleId(id);

  const moduleDirectory = resolve(projectRoot, MODULE_FOLDER_BY_TYPE[type]);
  const modulePath = resolve(moduleDirectory, `${id}.json`);
  const relativePath = relative(moduleDirectory, modulePath);
  const isOutside =
    relativePath.startsWith("..") || relativePath.includes("..\\") || relativePath.includes("../");

  if (isOutside) {
    throw new Error(`Invalid module path for id: ${id}`);
  }

  return modulePath;
}

export async function saveModule(
  projectRoot: string,
  input: SaveModuleInput
): Promise<WorldModule> {
  const module = moduleSchema.parse({
    ...input,
    updated_at: new Date().toISOString()
  });
  const modulePath = getModulePath(projectRoot, module.type, module.id);

  await mkdir(dirname(modulePath), { recursive: true });
  await writeFile(modulePath, JSON.stringify(module, null, 2));
  await touchProjectManifest(projectRoot, module.updated_at);

  return module;
}

async function touchProjectManifest(projectRoot: string, updatedAt: string): Promise<void> {
  const manifestPath = join(projectRoot, "project.json");
  const raw = await readFile(manifestPath, "utf-8");
  const manifest = projectManifestSchema.parse(JSON.parse(raw));

  await writeFile(
    manifestPath,
    JSON.stringify({ ...manifest, updated_at: updatedAt }, null, 2)
  );
}

export async function listModules(projectRoot: string): Promise<WorldModule[]> {
  const modules: WorldModule[] = [];

  for (const folder of Object.values(MODULE_FOLDER_BY_TYPE)) {
    const absoluteFolder = join(projectRoot, folder);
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
        const module = moduleSchema.parse(JSON.parse(raw));
        modules.push(module);
      } catch {
        // Ignore invalid module files.
      }
    }
  }

  return modules;
}

export { MODULE_FOLDER_BY_TYPE };
