import { createServer, createServerModuleRunner } from "vite";

process.env.NODE_ENV = "test";
const server = await createServer({
  configFile: "vitest.config.ts", logLevel: "error", appType: "custom", optimizeDeps: { noDiscovery: true },
  server: { middlewareMode: true, watch: null, hmr: false, ws: false },
});
try {
  const runner = createServerModuleRunner(server.environments.ssr, { hmr: false });
  const { run } = await runner.import("/headless/engine/cli.ts");
  await run(await runner.import("/headless/project.ts"), process.argv.slice(2));
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
} finally {
  await server.close();
}
process.exit();
