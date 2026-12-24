import { emptyLearnerPortraitNotes } from "../convex/domains/coaching/learner_portrait";
import type { Outside, Tape } from "./engine/outside";

const THINGS = ["mare", "pizza", "gatti", "estate", "cinema", "gelato", "treno", "caffè", "mattina", "città", "musica", "montagna",
  "pasta", "cani", "inverno", "libri", "torta", "aereo", "tè", "sera", "campagna", "silenzio", "birra", "pane"];

let written = 0;

/** Zone's writer doing what the prompt asks: a new question each time, carrying the phrase this turn teaches. */
function zoneWriter(prompt: string) {
  const [a, b] = [THINGS[written % THINGS.length]!, THINGS[(written * 7 + 5) % THINGS.length]!];
  written += 1;
  const introduced = /This turn, bring in “([^”]+)”/.exec(prompt)?.[1];
  const practised = /contains “([^”]+)”/.exec(prompt)?.[1];
  const reply = (text: string, word: string) => ({
    reply: text, meaning: `(${text})`, word, wordInEnglish: `(${word})`, wrongWords: ["sempre", "forse"], voice: "plain",
    reaction: `${word}, ci sta`, reactionInEnglish: `(${word}, fair enough)`, reactionFace: "happy",
  });
  const message = introduced ? `${a} e ${b}, ${introduced}` : `meglio ${a} o ${b}?`;
  return {
    message, messageInEnglish: `(${message})`, face: "playful",
    replies: [practised ? reply(practised, practised) : reply(`${a}, dai`, a), reply(`${b}, direi`, b), reply("mah, un po’ e un po’", "un po’")],
  };
}

const zoneReply = () => ({
  understood: true, language: "target", mistakes: [], better: "", why: "", usedWord: true,
  reply: "ci sta, raccontami", replyInEnglish: "Fair enough, tell me", face: "happy", learned: [],
});

let chatted = 0;

const chatReply = () => ({
  move: { kind: "react", note: "" }, bubbles: [`risposta ${chatted += 1}`, "e tu?"].slice(0, 1 + chatted % 2), expression: null, reaction: null, suggestions: null,
});

const learnerPortrait = () => ({ notes: emptyLearnerPortraitNotes(), recentConversations: [] });

const CANNED: Record<string, (prompt: string) => unknown> = { zone_writer: zoneWriter, zone_reply: zoneReply, respond: chatReply, learner_portrait: learnerPortrait };

type ChatRequest = {
  messages: { content: unknown }[];
  tools?: { function: { name: string } }[];
  response_format?: { json_schema?: { name: string } };
};

const asksFor = ({ tools = [], response_format: format }: ChatRequest) => [...tools.map((tool) => tool.function.name), format?.json_schema?.name ?? ""].filter(Boolean);

function chatCompletion(request: ChatRequest) {
  const name = asksFor(request).find((asked) => asked in CANNED);
  if (!name) return undefined;
  const content = JSON.stringify(CANNED[name]!(JSON.stringify(request.messages)));
  return {
    id: "headless", object: "chat.completion", created: 0, model: "headless",
    choices: [{ index: 0, finish_reason: "stop", message: request.tools
      ? { role: "assistant", content: "", tool_calls: [{ id: "call", type: "function", function: { name, arguments: content } }] }
      : { role: "assistant", content } }],
    usage: { prompt_tokens: 1, completion_tokens: 1, total_tokens: 2 },
  };
}

const embedding = () => ({ object: "list", model: "headless", data: [{ object: "embedding", index: 0, embedding: Array(1536).fill(0.1) }], usage: { prompt_tokens: 1, total_tokens: 1 } });

const TAKES_MS = { well: 1_200, slow: 25_000, down: 5_000 };
type AiHealth = keyof typeof TAKES_MS;
let health: AiHealth = "well";
export const setAiHealth = (next: AiHealth) => { health = next; };

const failing = (message: string) => Response.json({ error: { message } }, { status: 503 });
const ENDPOINTS: Record<string, (body: never) => unknown> = { "/chat/completions": chatCompletion, "/embeddings": embedding, "/images": () => failing("Nothing is drawn headless") };
const endpoint = (url: URL) => url.hostname === "openrouter.ai" ? ENDPOINTS[url.pathname.replace("/api/v1", "")] : undefined;
const LIVE_PATHS = /\/(chat\/completions|embeddings)$/;
const LIVE_CAP_USD = 0.05;

/** The only things headless L2 fakes: the AI provider, and nothing else on the network is allowed. */
export function outside(tape?: Tape): Outside {
  written = 0;
  chatted = 0;
  health = "well";
  return {
    async answer(url, body) {
      if (url.hostname !== "openrouter.ai") return undefined;
      await new Promise((resolve) => { setTimeout(resolve, TAKES_MS[health]); });
      if (health === "down") return failing("The AI is down");
      return endpoint(url)?.(body as never);
    },
    purpose: (body) => asksFor(body as ChatRequest).join(" "),
    ...(tape ? { live: {
      tape, capUsd: LIVE_CAP_USD, allows: (url) => url.hostname === "openrouter.ai" && LIVE_PATHS.test(url.pathname) && health === "well",
      usd: (response) => (response as { usage?: { cost?: number } }).usage?.cost ?? 0,
    } } : {}),
  };
}
