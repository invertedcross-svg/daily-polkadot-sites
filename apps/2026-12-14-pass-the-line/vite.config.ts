import { defineConfig } from "vite";

export default defineConfig({
  base: "./",
  define: { "import.meta.vitest": "undefined" },
  build: { outDir: "dist", target: "es2022" },
});
