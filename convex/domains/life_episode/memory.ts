export type MemoryFact = { text: string; evidence: string; salience: number; at: number };
/** Most salient plus most recent: frequent meetings cannot evict every important fact. */
export function boundedMemories(facts: MemoryFact[], limit = 18) {
  const unique = [...new Map(facts.map(f => [f.text.toLocaleLowerCase(), f])).values()];
  const recent = [...unique].sort((a, b) => b.at - a.at).slice(0, Math.min(6, limit));
  const salient = [...unique].sort((a, b) => b.salience - a.salience || b.at - a.at);
  return [...new Map([...recent, ...salient].map(f => [f.text, f])).values()].slice(0, limit);
}
export function familiarity(meetings: number): "stranger" | "recognized" | "regular" | "friend" {
  return meetings >= 8 ? "friend" : meetings >= 3 ? "regular" : meetings >= 1 ? "recognized" : "stranger";
}
