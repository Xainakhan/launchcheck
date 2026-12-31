import { fileURLToPath } from "node:url";
import { configDefaults, defineConfig } from "vitest/config";

const at = (path: string) => fileURLToPath(new URL(path, import.meta.url));

export default defineConfig({
  test: { exclude: [...configDefaults.exclude, "desktop/**"] },
  resolve: { alias: { "@": at("./src"), "server-only": at("./test/empty.ts") } },
});
