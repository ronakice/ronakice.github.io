import { defineConfig } from "astro/config"

export default defineConfig({
  site: "https://ronakice.github.io",
  build: { inlineStylesheets: "always" },
  devToolbar: { enabled: false },
})
