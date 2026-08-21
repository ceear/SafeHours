import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import { viteSingleFile } from "vite-plugin-singlefile";

// Build target: ONE self-contained index.html.
// No external requests at runtime (no fonts, no CDN, no analytics) - this is
// what makes the CSP in index.html enforceable and the page usable from file://.
export default defineConfig({
  base: "./",
  plugins: [react(), viteSingleFile()],
  build: {
    target: "es2020",
    assetsInlineLimit: 100_000_000,
    cssCodeSplit: false,
    reportCompressedSize: false,
    rollupOptions: { output: { inlineDynamicImports: true } },
  },
  test: {
    environment: "node",
    include: ["src/**/*.test.ts"],
  },
});
