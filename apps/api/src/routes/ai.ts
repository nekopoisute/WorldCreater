import { join } from "node:path";
import type { FastifyInstance } from "fastify";
import {
  createEmptyAiSuggestionResult,
  createProviderRegistry,
  fakeAdapter
} from "@world/llm";
import { listModules, validateModules } from "@world/server";
import type { AppConfig } from "../config";

type ProjectParams = {
  projectId: string;
};

type ProjectModuleParams = ProjectParams & {
  moduleId: string;
};

const registry = createProviderRegistry({ fake: fakeAdapter });

export function registerAiRoutes(app: FastifyInstance, config: AppConfig): void {
  app.post<{ Params: ProjectParams }>(
    "/api/projects/:projectId/review",
    async (request) => {
      const projectRoot = join(config.data_root, request.params.projectId);
      const modules = await listModules(projectRoot);
      return validateModules(modules);
    }
  );

  app.post<{ Params: ProjectModuleParams }>(
    "/api/projects/:projectId/ai/complete/:moduleId",
    async (request) => {
      const module = await findModule(
        config.data_root,
        request.params.projectId,
        request.params.moduleId
      );

      if (!module) {
        return createEmptyAiSuggestionResult();
      }

      return registry.completeModule("fake", {
        module: {
          id: module.id,
          type: module.type,
          title: module.title
        }
      });
    }
  );

  app.post<{ Params: ProjectModuleParams }>(
    "/api/projects/:projectId/ai/derive/:moduleId",
    async (request) => {
      const module = await findModule(
        config.data_root,
        request.params.projectId,
        request.params.moduleId
      );

      if (!module) {
        return createEmptyAiSuggestionResult();
      }

      return registry.deriveModules("fake", {
        module: {
          id: module.id,
          type: module.type,
          title: module.title
        }
      });
    }
  );
}

async function findModule(
  dataRoot: string,
  projectId: string,
  moduleId: string
) {
  const projectRoot = join(dataRoot, projectId);
  const modules = await listModules(projectRoot);
  return modules.find((entry) => entry.id === moduleId) ?? null;
}
