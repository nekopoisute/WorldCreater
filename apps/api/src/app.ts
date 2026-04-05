import Fastify, { type FastifyInstance } from "fastify";
import type { AppConfig } from "./config";
import { registerProjectRoutes } from "./routes/projects";
import { registerModuleRoutes } from "./routes/modules";

export function buildApp(config: AppConfig): FastifyInstance {
  const app = Fastify();
  registerProjectRoutes(app, config);
  registerModuleRoutes(app, config);
  return app;
}
