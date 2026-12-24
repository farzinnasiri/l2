import { globSync } from "node:fs";
import path from "node:path";

/** Swaps each device module for the stand-in of the same name in `folder`, such as `react-native.ts`. */
export function nativeModules(folder: string) {
  return globSync("**/*.ts", { cwd: folder }).map((file) => ({
    find: new RegExp(`^${file.replace(/\.ts$/, "")}$`),
    replacement: path.join(folder, file),
  }));
}
