import { join } from "node:path";
import type { WorldModule } from "@world/domain";
import type { FastifyInstance } from "fastify";
import {
  createEmptyAiSuggestionResult,
  createOpenAiCompatibleAdapter,
  createProviderRegistry,
  fakeAdapter,
  type ModuleDescriptor
} from "@world/llm";
import {
  getProject,
  listModules,
  loadSettings,
  validateModules
} from "@world/server";
import type { AppConfig } from "../config";

type ProjectParams = {
  projectId: string;
};

type ProjectModuleParams = ProjectParams & {
  moduleId: string;
};

export function registerAiRoutes(app: FastifyInstance, config: AppConfig): void {
  app.post<{ Params: ProjectParams }>(
    "/api/projects/:projectId/review",
    async (request) => {
      const project = await getProject(config.data_root, request.params.projectId);

      if (!project) {
        return [];
      }

      const modules = await listModules(project.root_dir);
      const deterministic = validateModules(modules);
      const settings = await loadSettings(config.data_root);

      if (!settings) {
        return deterministic;
      }

      const registry = createRegistry(settings);
      const semantic = await registry.reviewProject(settings.provider, {
        project: {
          id: project.id,
          title: project.title,
          summary: project.summary
        },
        modules: modules.map(toModuleDescriptor)
      });

      return [
        ...deterministic,
        ...semantic.issues.map((issue) => ({
          ...issue,
          source: "ai" as const
        }))
      ];
    }
  );

  app.post<{ Params: ProjectModuleParams }>(
    "/api/projects/:projectId/ai/complete/:moduleId",
    async (request, reply) => {
      const module = await findModule(
        config.data_root,
        request.params.projectId,
        request.params.moduleId
      );

      if (!module) {
        return createEmptyAiSuggestionResult();
      }

      const settings = await loadSettings(config.data_root);

      if (!settings) {
        return reply
          .code(400)
          .send({ message: "Configure an AI provider in Settings first." });
      }

      const registry = createRegistry(settings);

      return registry.completeModule(settings.provider, {
        module: toModuleDescriptor(module)
      });
    }
  );

  app.post<{ Params: ProjectModuleParams }>(
    "/api/projects/:projectId/ai/derive/:moduleId",
    async (request, reply) => {
      const module = await findModule(
        config.data_root,
        request.params.projectId,
        request.params.moduleId
      );

      if (!module) {
        return createEmptyAiSuggestionResult();
      }

      const settings = await loadSettings(config.data_root);

      if (!settings) {
        return reply
          .code(400)
          .send({ message: "Configure an AI provider in Settings first." });
      }

      const registry = createRegistry(settings);

      return registry.deriveModules(settings.provider, {
        module: toModuleDescriptor(module)
      });
    }
  );
}

function createRegistry(settings: NonNullable<Awaited<ReturnType<typeof loadSettings>>>) {
  if (settings.provider === "openai-compatible") {
    return createProviderRegistry({
      fake: fakeAdapter,
      "openai-compatible": createOpenAiCompatibleAdapter(settings)
    });
  }

  return createProviderRegistry({
    fake: fakeAdapter
  });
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

function toModuleDescriptor(module: WorldModule): ModuleDescriptor {
  return {
    id: module.id,
    type: module.type,
    title: module.title,
    summary: module.summary,
    content: module.content,
    references: module.references,
    parent_id: module.parent_id,
    status: module.status
  };
}
