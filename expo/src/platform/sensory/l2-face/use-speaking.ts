import { useEffect, useState } from 'react';

const SHORTEST_MS = 900;
const LONGEST_MS = 3_200;

/** True from the moment a line arrives until about when it has been said. */
export function useSpeaking(line: string | undefined) {
  const [said, setSaid] = useState<string>();
  useEffect(() => {
    if (!line) return;
    const timer = setTimeout(() => setSaid(line), Math.min(LONGEST_MS, SHORTEST_MS + line.length * 30));
    return () => clearTimeout(timer);
  }, [line]);
  return Boolean(line) && said !== line;
}
