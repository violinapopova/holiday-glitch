import { env } from "node:process"
import { defineConfig } from "@playwright/test"

export default defineConfig({
  testDir: "./tests",
  fullyParallel: true,
  use: {
    baseURL: "http://127.0.0.1:4175",
    ...(env.PLAYWRIGHT_CHROME === "1" ? { channel: "chrome" } : {}),
  },
  webServer: {
    command: "npm run dev -- --host 127.0.0.1 --port 4175 --strictPort",
    url: "http://127.0.0.1:4175",
  },
})
