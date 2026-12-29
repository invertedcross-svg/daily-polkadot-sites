import { defineConfig } from "vite";

// A relative base, because the site is served from a content address and from more than one host.
export default defineConfig({
  base: "./",
  build: { outDir: "dist", target: "es2022", chunkSizeWarningLimit: 900 },
});
