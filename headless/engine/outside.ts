import { createHash } from "node:crypto";
import { realPause } from "./clock";

const realWork = new Set<Promise<unknown>>();

/** Marks work that takes real time, such as a live request, so settling waits for it to finish. */
export function takesRealTime<T>(work: Promise<T>) {
  realWork.add(work);
  const done = () => { realWork.delete(work); };
  work.then(done, done);
  return work;
}

const HELD_BY_THE_CLOCK_MS = 3;

/** Waits for work to finish. Returns false when nothing real is happening, so it can only be waiting for the held clock to move. */
export async function finishedOrHeld(work: Promise<unknown>) {
  let finished = false;
  const done = work.then(() => { finished = true; }, () => { finished = true; });
  while (!finished) {
    if (realWork.size) await Promise.race([done, Promise.allSettled([...realWork])]);
    else {
      await Promise.race([done, realPause(HELD_BY_THE_CLOCK_MS)]);
      if (!finished && !realWork.size) return false;
    }
  }
  return true;
}

export function seeded(seed: number) {
  let state = seed | 0;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let mixed = Math.imul(state ^ (state >>> 15), 1 | state);
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4_294_967_296;
  };
}

/** Makes every random choice repeat for the same seed. */
export function seedChance(seed: number) {
  const random = Math.random;
  const next = seeded(seed);
  const hex = (length: number) => Array.from({ length }, () => Math.floor(next() * 16).toString(16)).join("");
  Math.random = next;
  crypto.randomUUID = () => `${hex(8)}-${hex(4)}-4${hex(3)}-8${hex(3)}-${hex(12)}`;
  return () => {
    Math.random = random;
    Reflect.deleteProperty(crypto, "randomUUID");
  };
}

export type Tape = Record<string, { status: number; body: string; usd: number }>;
export type Outside = {
  /** Answers a request without the network, now or later on the held clock. Returns undefined to block it. */
  answer: (url: URL, body: unknown) => unknown;
  /** What a blocked request was for, when the address alone does not say. */
  purpose?: (body: unknown) => string;
  live?: { allows: (url: URL) => boolean; tape: Tape; usd: (response: unknown) => number; capUsd: number };
};

const spent = (tape: Tape) => Object.values(tape).reduce((total, call) => total + call.usd, 0);

function unlessAborted(signal: AbortSignal, answer: unknown) {
  return Promise.race([answer, new Promise<never>((_, reject) => {
    signal.addEventListener("abort", () => reject(signal.reason), { once: true });
  })]);
}

/** Nothing leaves the process unless `outside` answers it. Live calls are taped, so replaying a session is free. */
export function fenceNetwork(outside: Outside) {
  const realFetch = globalThis.fetch;
  const blocked: string[] = [];
  const asked = new Map<string, number>();

  async function taped(request: Request, sent: string, live: NonNullable<Outside["live"]>) {
    const question = createHash("sha256").update(request.url + sent).digest("hex");
    const time = (asked.get(question) ?? 0) + 1;
    asked.set(question, time);
    const key = `${question}-${time}`;
    if (!live.tape[key]) {
      if (spent(live.tape) >= live.capUsd) throw new Error(`This session reached its $${live.capUsd} cap`);
      const response = await takesRealTime(realFetch(request.url, { method: request.method, headers: request.headers, body: sent }));
      const body = await takesRealTime(response.text());
      live.tape[key] = { status: response.status, body, usd: response.ok ? live.usd(JSON.parse(body)) : 0 };
    }
    const { status, body } = live.tape[key];
    return new Response(body, { status, headers: { "content-type": "application/json" } });
  }

  globalThis.fetch = async (input, init) => {
    const request = new Request(input, init);
    const sent = await request.text();
    const url = new URL(request.url);
    if (outside.live?.allows(url)) return await taped(request, sent, outside.live);
    const body: unknown = sent.startsWith("{") ? JSON.parse(sent) : sent;
    const answer = await unlessAborted(request.signal, outside.answer(url, body));
    if (answer === undefined) {
      blocked.push(`Blocked ${request.method} ${url.origin}${url.pathname} ${outside.purpose?.(body) ?? ""}: headless/edges.ts has no answer for it`);
      throw new TypeError("fetch failed");
    }
    return answer instanceof Response ? answer : Response.json(answer);
  };
  return { blocked, release: () => { globalThis.fetch = realFetch; } };
}
