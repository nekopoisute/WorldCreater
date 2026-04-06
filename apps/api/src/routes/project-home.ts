import {
  buildProjectHomeSnapshot,
  getProject,
  listModules,
  validateModules
} from "@world/server";
import type { FastifyInstance } from "fastify";
import type { AppConfig } from "../config";

type ProjectParams = {
  projectId: string;
};

export function registerProjectHomeRoutes(
  app: FastifyInstance,
  config: AppConfig
): void {
  app.get<{ Params: ProjectParams }>(
    "/api/projects/:projectId/home",
    async (request, reply) => {
      const project = await getProject(config.data_root, request.params.projectId);

      if (!project) {
        return reply.code(404).send({ message: "Project not found" });
      }

      const modules = await listModules(project.root_dir);
      const issues = validateModules(modules);
      return buildProjectHomeSnapshot(project, modules, issues);
    }
  );
}
