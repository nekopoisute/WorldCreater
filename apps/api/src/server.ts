import path from "node:path";
import { buildApp } from "./app";
import type { AppConfig } from "./config";

const config: AppConfig = {
  data_root: process.env.DATA_ROOT ?? path.resolve(process.cwd(), "data")
};

const app = buildApp(config);

await app.listen({
  host: "127.0.0.1",
  port: 3001
});
