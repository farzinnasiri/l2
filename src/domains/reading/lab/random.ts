export function stableHash(input: string) {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

export function stableScore(seed: string, value: string) {
  return stableHash(`${seed}:${value}`);
}

export function seededRandom(seed: string) {
  return stableScore("l2", seed) / 0xffffffff;
}

export function shuffleWithSeed<T>(items: T[], seed: string): T[] {
  const shuffled = [...items];
  for (let index = shuffled.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(seededRandom(`${seed}:${index}`) * (index + 1));
    [shuffled[index], shuffled[swapIndex]] = [shuffled[swapIndex], shuffled[index]];
  }
  return shuffled;
}
