import { mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { moduleSchema, type WorldModule } from "../../domain/src/index";

const MODULE_FOLDER_BY_TYPE = {
  rule: "modules/rules",
  geography: "modules/geography",
  civilization: "modules/civilizations",
  "derived-faction": "derived/factions",
  "derived-character": "derived/characters",
  "derived-event": "derived/events"
} as const;

type ModuleType = keyof typeof MODULE_FOLDER_BY_TYPE;

export function getModulePath(
  projectRoot: string,
  type: ModuleType,
  id: string
): string {
  return join(projectRoot, MODULE_FOLDER_BY_TYPE[type], `${id}.json`);
}

export async function saveModule(
  projectRoot: string,
  input: WorldModule
): Promise<WorldModule> {
  const module = moduleSchema.parse(input);
  const modulePath = getModulePath(projectRoot, module.type, module.id);

  await mkdir(dirname(modulePath), { recursive: true });
  await writeFile(modulePath, JSON.stringify(module, null, 2));

  return module;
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
