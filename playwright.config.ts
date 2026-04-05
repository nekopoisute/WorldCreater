import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./tests/e2e",
  use: {
    baseURL: "http://127.0.0.1:5173"
  },
  webServer: [
    {
      command: "npm run dev --workspace @world/api",
      port: 3001,
      reuseExistingServer: true
    },
    {
      command: "npm run dev --workspace @world/web",
      port: 5173,
      reuseExistingServer: true
    }
  ]
});
