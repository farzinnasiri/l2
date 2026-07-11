/* eslint-disable */
/**
 * Generated `api` utility.
 *
 * THIS CODE IS AUTOMATICALLY GENERATED.
 *
 * To regenerate, run `npx convex dev`.
 * @module
 */

import type * as ai from "../ai.js";
import type * as aiUsage from "../aiUsage.js";
import type * as chat from "../chat.js";
import type * as chatActions from "../chatActions.js";
import type * as crons from "../crons.js";
import type * as dashboard from "../dashboard.js";
import type * as digest from "../digest.js";
import type * as digestActions from "../digestActions.js";
import type * as digestScheduler from "../digestScheduler.js";
import type * as learningActions from "../learningActions.js";
import type * as lib_aiAccess from "../lib/aiAccess.js";
import type * as migrations from "../migrations.js";
import type * as practice from "../practice.js";
import type * as practiceActions from "../practiceActions.js";
import type * as readingLab from "../readingLab.js";
import type * as readingLabActions from "../readingLabActions.js";
import type * as readingLabSeeds from "../readingLabSeeds.js";
import type * as roleplay from "../roleplay.js";
import type * as roleplayActions from "../roleplayActions.js";
import type * as settings from "../settings.js";
import type * as terms from "../terms.js";
import type * as users from "../users.js";
import type * as validators from "../validators.js";

import type {
  ApiFromModules,
  FilterApi,
  FunctionReference,
} from "convex/server";

declare const fullApi: ApiFromModules<{
  ai: typeof ai;
  aiUsage: typeof aiUsage;
  chat: typeof chat;
  chatActions: typeof chatActions;
  crons: typeof crons;
  dashboard: typeof dashboard;
  digest: typeof digest;
  digestActions: typeof digestActions;
  digestScheduler: typeof digestScheduler;
  learningActions: typeof learningActions;
  "lib/aiAccess": typeof lib_aiAccess;
  migrations: typeof migrations;
  practice: typeof practice;
  practiceActions: typeof practiceActions;
  readingLab: typeof readingLab;
  readingLabActions: typeof readingLabActions;
  readingLabSeeds: typeof readingLabSeeds;
  roleplay: typeof roleplay;
  roleplayActions: typeof roleplayActions;
  settings: typeof settings;
  terms: typeof terms;
  users: typeof users;
  validators: typeof validators;
}>;

/**
 * A utility for referencing Convex functions in your app's public API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = api.myModule.myFunction;
 * ```
 */
export declare const api: FilterApi<
  typeof fullApi,
  FunctionReference<any, "public">
>;

/**
 * A utility for referencing Convex functions in your app's internal API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = internal.myModule.myFunction;
 * ```
 */
export declare const internal: FilterApi<
  typeof fullApi,
  FunctionReference<any, "internal">
>;

export declare const components: {
  migrations: import("@convex-dev/migrations/_generated/component.js").ComponentApi<"migrations">;
};
