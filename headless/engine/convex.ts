import type { ConvexReactClient } from "convex/react";
import { getFunctionName, type FunctionArgs, type FunctionReference } from "convex/server";
import { convexToJson } from "convex/values";
import { finishedOrHeld } from "./outside";

type Query = FunctionReference<"query">;
type Caller = {
  query: (fn: Query, args: FunctionArgs<Query>) => Promise<unknown>;
  mutation: (fn: FunctionReference<"mutation">, args: Record<string, unknown>) => Promise<unknown>;
  action: (fn: FunctionReference<"action">, args: Record<string, unknown>) => Promise<unknown>;
};
type LiveQuery = { fn: Query; args: Record<string, unknown>; asOf?: number; seen?: string; value?: unknown; error?: Error; listeners: Set<() => void> };

type Registered = { isMutation?: boolean; _handler?: (...args: unknown[]) => Promise<unknown> };

/** The backend's modules, all loaded before anything is seeded so no run differs from the next, and counting every mutation. */
export async function watchedModules(modules: Record<string, () => Promise<unknown>>) {
  let writes = 0;
  const watched = (exported: Registered) => exported?.isMutation && exported._handler
    ? Object.create(exported, { _handler: { value: async (...args: unknown[]) => {
      try { return await exported._handler!(...args); } finally { writes += 1; }
    } } }) as Registered
    : exported;
  const backend = Object.entries(modules).filter(([path]) => !path.includes(".test."));
  const loaded = await Promise.all(backend.map(async ([path, load]) => {
    const module = await load().catch(() => null) as Record<string, Registered> | null;
    if (!module) return [path, load] as const;
    const exports = Object.fromEntries(Object.entries(module).map(([name, exported]) => [name, watched(exported)]));
    return [path, () => Promise.resolve(exports)] as const;
  }));
  return { modules: Object.fromEntries(loaded), writes: () => writes };
}

/** A live Convex client over convex-test. As in Convex, a query runs again only after a write, never because time passed. */
export function liveConvex(caller: Caller, { finishScheduled, writes }: { finishScheduled: () => Promise<unknown>; writes: () => number }) {
  const queries = new Map<string, LiveQuery>();
  const calls = new Set<Promise<unknown>>();
  let heldAt = "";
  let connected = true;
  let connection = Promise.resolve();
  let reconnect = () => {};
  const inFlight = new Set<(error: Error) => void>();
  const cutOff = new Set<(error: Error) => void>();
  const keyOf = (fn: Query, args: Record<string, unknown>) => getFunctionName(fn) + JSON.stringify(convexToJson(args as never));

  function onServer(work: Promise<unknown>) {
    calls.add(work);
    const done = () => { calls.delete(work); };
    work.then(done, done);
    return work;
  }

  /** As Convex does: a mutation is delivered once and answered when the connection is back. */
  async function mutation(fn: FunctionReference<"mutation">, args: Record<string, unknown> = {}) {
    if (!connected) await connection;
    try { return await onServer(caller.mutation(fn, args)); } finally { if (!connected) await connection; }
  }

  /** As Convex does: an action cut off by a lost connection fails once the connection is back, though the server finished it. */
  async function action(fn: FunctionReference<"action">, args: Record<string, unknown> = {}) {
    if (!connected) await connection;
    const { promise: lost, reject: fail } = Promise.withResolvers<never>();
    inFlight.add(fail);
    const answered = onServer(caller.action(fn, args)).finally(() => cutOff.has(fail) ? lost : undefined);
    try { return await Promise.race([answered, lost]); } finally { inFlight.delete(fail); }
  }

  const client = {
    watchQuery: (fn: Query, args: Record<string, unknown> = {}) => ({
      onUpdate(listener: () => void) {
        const key = keyOf(fn, args);
        const query = queries.get(key) ?? { fn, args, listeners: new Set() };
        queries.set(key, query);
        query.listeners.add(listener);
        return () => {
          query.listeners.delete(listener);
          if (!query.listeners.size) queries.delete(key);
        };
      },
      localQueryResult() {
        const query = queries.get(keyOf(fn, args));
        if (query?.error) throw query.error;
        return query?.value;
      },
      journal: () => undefined,
    }),
    mutation,
    action,
  };

  async function update(query: LiveQuery) {
    if (query.asOf === writes()) return false;
    query.asOf = writes();
    let value: unknown;
    let error: Error | undefined;
    try { value = await caller.query(query.fn, query.args); } catch (thrown) { error = thrown as Error; }
    const seen = error ? `error ${error.message}` : JSON.stringify(convexToJson(value as never));
    if (seen === query.seen) return false;
    Object.assign(query, { value, error, seen });
    for (const listener of [...query.listeners]) listener();
    return true;
  }

  return {
    client: client as unknown as ConvexReactClient,
    loseConnection() {
      if (!connected) return;
      connected = false;
      connection = new Promise((resolve) => { reconnect = resolve; });
      for (const fail of inFlight) cutOff.add(fail);
    },
    regainConnection() {
      connected = true;
      reconnect();
      for (const fail of cutOff) fail(new Error("Connection lost while action was in flight"));
      cutOff.clear();
    },
    async refresh() {
      const moment = `${Date.now()} ${writes()} ${calls.size} ${connected}`;
      if (moment !== heldAt) heldAt = await finishedOrHeld(Promise.allSettled([...calls, finishScheduled()])) ? "" : moment;
      let changed = false;
      if (!connected) return changed;
      for (const query of [...queries.values()]) changed = await update(query) || changed;
      return changed;
    },
  };
}
