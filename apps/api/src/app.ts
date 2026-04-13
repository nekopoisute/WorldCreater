import cors from "@fastify/cors";
import Fastify, { type FastifyInstance } from "fastify";
import type { AppConfig } from "./config";
import { registerAiRoutes } from "./routes/ai";
import { registerProjectHomeRoutes } from "./routes/project-home";
import { registerProjectRoutes } from "./routes/projects";
import { registerSettingsRoutes } from "./routes/settings";
import { registerModuleRoutes } from "./routes/modules";

const allowedOrigins = new Set([
  "http://127.0.0.1:5173",
  "http://localhost:5173"
]);

export function buildApp(config: AppConfig): FastifyInstance {
  const app = Fastify();
  app.register(cors, {
    origin(origin, callback) {
      if (origin === undefined || allowedOrigins.has(origin)) {
        callback(null, true);
        return;
      }

      callback(null, false);
    }
  });
  registerProjectRoutes(app, config);
  registerProjectHomeRoutes(app, config);
  registerModuleRoutes(app, config);
  registerSettingsRoutes(app, config);
  registerAiRoutes(app, config);
  return app;
}
