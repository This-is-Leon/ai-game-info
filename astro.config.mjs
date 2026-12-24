import { defineConfig } from "astro/config";
import react from "@astrojs/react";
const url = new URL(process.env.SITE_URL || "http://localhost:4321/");
export default defineConfig({
  site: url.origin,
  base: url.pathname,
  trailingSlash: "always",
  integrations: [react()],
  devToolbar: { enabled: false },
  build: { format: "directory" },
});
