import path from "node:path";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: {
      "@shared": path.resolve(__dirname, "shared"),
      "@backend": path.resolve(__dirname, "convex"),
      "@": path.resolve(__dirname, "expo/src"),
    },
    // Expo has its own React version; hook tests must share the renderer's copy.
    dedupe: ["react", "react-dom"],
  },
  test: {
    environment: "node",
    testTimeout: 20_000,
  },
});
