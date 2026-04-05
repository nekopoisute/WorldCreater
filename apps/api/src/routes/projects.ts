import {
  createProject,
  listProjects,
  type CreateProjectInput
} from "@world/server";
import type { FastifyInstance } from "fastify";
import type { AppConfig } from "../config";

export function registerProjectRoutes(app: FastifyInstance, config: AppConfig): void {
  app.get("/api/projects", async () => {
    return listProjects(config.data_root);
  });

  app.post<{ Body: CreateProjectInput }>("/api/projects", async (request, reply) => {
    const project = await createProject(config.data_root, request.body);
    return reply.code(201).send(project);
  });
}
