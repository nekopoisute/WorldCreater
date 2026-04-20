import cors from "@fastify/cors";
import Fastify, { type FastifyInstance } from "fastify";
import type { AppConfig } from "./config";
import { registerAiRoutes } from "./routes/ai";
import { registerProjectHomeRoutes } from "./routes/project-home";
import { registerProjectRoutes } from "./routes/projects";
import { registerSettingsRoutes } from "./routes/settings";
import { registerModuleRoutes } from "./routes/modules";
import { registerWorldRoutes } from "./routes/worlds";

const localDevOriginPattern = /^http:\/\/(?:localhost|127\.0\.0\.1):\d+$/;

function isAllowedOrigin(origin: string | undefined): boolean {
  if (origin === undefined) {
    return true;
  }

  return localDevOriginPattern.test(origin);
}

export function buildApp(config: AppConfig): FastifyInstance {
  const app = Fastify();
  app.register(cors, {
    origin(origin, callback) {
      if (isAllowedOrigin(origin)) {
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
  registerWorldRoutes(app, config);
  return app;
}
