import path from "node:path";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "src"),
      "@l2": path.resolve(__dirname, "src"),
      "@backend": path.resolve(__dirname, "convex"),
    },
    // Expo has its own React version; hook tests must share the renderer's copy.
    dedupe: ["react", "react-dom"],
  },
  test: {
    environment: "node",
  },
});
