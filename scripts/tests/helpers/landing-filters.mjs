import { fileURLToPath } from "node:url";
import { resolve } from "node:path";
import { createServer } from "vite";

const root = fileURLToPath(new URL("../../../", import.meta.url));

/** Load the real matcher before the build has generated the navigation index. */
export async function loadLandingFilters() {
  const server = await createServer({
    root,
    configFile: false,
    envFile: false,
    appType: "custom",
    server: { middlewareMode: true, hmr: false, ws: false, watch: null },
    logLevel: "error",
    resolve: { alias: { "@": resolve(root, "src") } },
  });
  try {
    const { matchesLandingFilters } = await server.ssrLoadModule("/src/data/seo/filters.ts");
    return matchesLandingFilters;
  } finally {
    await server.close();
  }
}
