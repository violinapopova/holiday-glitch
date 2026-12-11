import { defineConfig } from "vite"

export default defineConfig(({ command, isPreview }) => ({
  // GitHub serves the built app under the repository name. Keep local dev at /.
  base: command === "build" || isPreview ? "/holiday-glitch/" : "/",
}))
