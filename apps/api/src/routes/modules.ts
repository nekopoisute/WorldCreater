import { join } from "node:path";
import { listModules, saveModule } from "@world/server";
import type { WorldModule } from "@world/domain";
import type { FastifyInstance } from "fastify";
import type { AppConfig } from "../config";

type ProjectParams = {
  projectId: string;
};

type SaveModuleInput = Omit<WorldModule, "updated_at">;

function getProjectRoot(config: AppConfig, projectId: string): string {
  return join(config.data_root, projectId);
}

export function registerModuleRoutes(app: FastifyInstance, config: AppConfig): void {
  app.get<{ Params: ProjectParams }>("/api/projects/:projectId/modules", async (request) => {
    const projectRoot = getProjectRoot(config, request.params.projectId);
    return listModules(projectRoot);
  });

  app.post<{ Params: ProjectParams; Body: SaveModuleInput }>(
    "/api/projects/:projectId/modules",
    async (request, reply) => {
      const projectRoot = getProjectRoot(config, request.params.projectId);
      const module = await saveModule(projectRoot, request.body);
      return reply.code(201).send(module);
    }
  );
}
