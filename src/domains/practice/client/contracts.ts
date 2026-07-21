import type { FunctionReturnType } from "convex/server";
import type { api } from "../../../../convex/_generated/api";

export type PracticeTermResult = FunctionReturnType<typeof api.domains.practice.interface.recordResult>;
