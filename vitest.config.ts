import path from "node:path";
import { defineConfig } from "vitest/config";
import { nativeModules } from "./headless/engine/native-modules";

export default defineConfig({
  resolve: {
    alias: [
      ...nativeModules(path.resolve(__dirname, "headless/native")),
      { find: "@shared", replacement: path.resolve(__dirname, "shared") },
      { find: "@backend", replacement: path.resolve(__dirname, "convex") },
      { find: /^@\//, replacement: `${path.resolve(__dirname, "expo/src")}/` },
    ],
    // Expo has its own React and Convex versions; hook tests must share the renderer's copy.
    dedupe: ["react", "react-dom", "convex"],
  },
  test: {
    environment: "node",
    testTimeout: 20_000,
    maxWorkers: 3,
  },
});
