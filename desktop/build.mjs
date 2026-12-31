import { rm } from "node:fs/promises";
import { builtinModules } from "node:module";
import { fileURLToPath } from "node:url";
import { build } from "vite";

const at = (path) => fileURLToPath(new URL(path, import.meta.url));
const shared = { configFile: false, logLevel: "warn", resolve: { alias: { "@": at("../src") } } };
const external = ["electron", ...builtinModules, /^node:/];

await rm(at("dist"), { recursive: true, force: true });
await Promise.all([
  build({
    ...shared,
    // Everything is bundled, so the installed app carries no node_modules.
    ssr: { noExternal: true },
    build: {
      ssr: true,
      target: "node24",
      outDir: at("dist/main"),
      rollupOptions: { external, input: { main: at("src/main/main.ts"), "scan-worker": at("src/main/scan-worker.ts") }, output: { format: "es", entryFileNames: "[name].js" } },
    },
  }),
  build({
    ...shared,
    ssr: { noExternal: true },
    build: {
      ssr: true,
      outDir: at("dist/preload"),
      // Sandboxed preload scripts have to be CommonJS.
      rollupOptions: { external, input: at("src/preload/preload.ts"), output: { format: "cjs", entryFileNames: "preload.cjs" } },
    },
  }),
  build({
    ...shared,
    root: at("src/renderer"),
    oxc: { jsx: { runtime: "automatic" } },
    build: { emptyOutDir: true, target: "chrome140", outDir: at("dist/renderer"), assetsInlineLimit: 0, modulePreload: { polyfill: false } },
  }),
]);
