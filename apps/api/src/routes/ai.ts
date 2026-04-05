import { join } from "node:path";
import type { FastifyInstance } from "fastify";
import { listModules, validateModules } from "@world/server";
import type { AppConfig } from "../config";

type ProjectParams = {
  projectId: string;
};

export function registerAiRoutes(app: FastifyInstance, config: AppConfig): void {
  app.post<{ Params: ProjectParams }>(
    "/api/projects/:projectId/review",
    async (request) => {
      const projectRoot = join(config.data_root, request.params.projectId);
      const modules = await listModules(projectRoot);
      return validateModules(modules);
    }
  );
}
