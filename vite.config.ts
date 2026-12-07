import { resolve } from "node:path";
import { defineConfig, type Plugin } from "vitest/config";
import { injectPrecache } from "./build/precache";

// Warehouse-inventory-api sends no CORS headers, so the browser talks to it through this
// same-origin proxy in development. In production, serve the build behind the same origin.
const api = process.env.INVENTORY_API_URL ?? "http://localhost:8000";

// Fills dist/sw.js with the list of built files once the build is written.
function precache(): Plugin {
  let outDir = "dist";
  return {
    name: "stock-count-precache",
    apply: "build",
    configResolved(config) {
      outDir = resolve(config.root, config.build.outDir);
    },
    closeBundle() {
      injectPrecache(outDir);
    },
  };
}

export default defineConfig({
  plugins: [precache()],
  server: { host: true, proxy: { "/api": api } },
  preview: { host: true, proxy: { "/api": api } },
  test: { environment: "jsdom", include: ["tests/**/*.test.ts"] },
});
