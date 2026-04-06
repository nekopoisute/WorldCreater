import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { appSettingsSchema, type AppSettings } from "@world/domain";

const SETTINGS_PATH = ["_app", "settings.json"] as const;

function getSettingsPath(dataRoot: string): string {
  return join(dataRoot, ...SETTINGS_PATH);
}

export async function loadSettings(dataRoot: string): Promise<AppSettings | null> {
  try {
    const raw = await readFile(getSettingsPath(dataRoot), "utf-8");
    return appSettingsSchema.parse(JSON.parse(raw));
  } catch (error) {
    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === "ENOENT"
    ) {
      return null;
    }

    throw error;
  }
}

export async function saveSettings(
  dataRoot: string,
  input: Omit<AppSettings, "updated_at">
): Promise<AppSettings> {
  const settings = appSettingsSchema.parse({
    ...input,
    updated_at: new Date().toISOString()
  });

  const filePath = getSettingsPath(dataRoot);
  await mkdir(join(dataRoot, "_app"), { recursive: true });
  await writeFile(filePath, JSON.stringify(settings, null, 2));
  return settings;
}
