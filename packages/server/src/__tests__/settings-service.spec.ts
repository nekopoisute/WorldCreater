import { mkdtemp, rm } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { afterEach, describe, expect, it } from "vitest";
import { loadSettings, saveSettings } from "../settings-service";

describe("settings service", () => {
  const tempDirs: string[] = [];

  afterEach(async () => {
    await Promise.all(tempDirs.map((dir) => rm(dir, { recursive: true, force: true })));
    tempDirs.length = 0;
  });

  it("persists and reloads app settings under the data root", async () => {
    const dataRoot = await mkdtemp(join(tmpdir(), "world-settings-"));
    tempDirs.push(dataRoot);

    const saved = await saveSettings(dataRoot, {
      provider: "openai-compatible",
      baseUrl: "https://gateway.example/v1",
      model: "deepseek-chat",
      apiKey: "secret",
      preset: "crazyrouter"
    });

    expect(saved.updated_at).toMatch(/2026|20\\d\\d/);
    await expect(loadSettings(dataRoot)).resolves.toEqual(saved);
  });
});
