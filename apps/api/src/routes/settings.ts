import type { AppSettings } from "@world/domain";
import { loadSettings, saveSettings } from "@world/server";
import type { FastifyInstance } from "fastify";
import type { AppConfig } from "../config";

type SettingsInput = Omit<AppSettings, "updated_at">;

export function registerSettingsRoutes(app: FastifyInstance, config: AppConfig): void {
  app.get("/api/settings", async () => {
    return (await loadSettings(config.data_root)) ?? null;
  });

  app.put<{ Body: SettingsInput }>("/api/settings", async (request) => {
    return saveSettings(config.data_root, request.body);
  });
}
