/** Models join clauses with dashes whatever the prompt says, and L2 doesn't write that way. Hyphens and ranges stay. */
export function withoutDashes(text: string) {
  return text.replace(/[ \t]+[—–][ \t]+/g, ", ");
}

/** For text shown as it is, where a stray tag or asterisk would be visible. */
export function withoutMarkup(text: string) {
  return withoutDashes(text.replace(/<\/?[a-z]+>|\*+/gi, ""));
}

const QUOTE_PAIRS = [['"', '"'], ["'", "'"], ["“", "”"], ["„", "“"], ["‘", "’"], ["«", "»"], ["»", "«"]] as const;

function quotedBy(text: string) {
  return QUOTE_PAIRS.find(([open, close]) => {
    if (text.length < 2 || !text.startsWith(open) || !text.endsWith(close)) return false;
    const inner = text.slice(open.length, -close.length);
    return !inner.includes(open) && !inner.includes(close);
  });
}

/** Translation models echo the quotes the prompt put around the text. A source that was itself quoted keeps them. */
export function withoutEchoedQuotes(translation: string, source: string) {
  const text = translation.trim();
  const pair = quotedBy(text);
  if (!pair || quotedBy(source.trim())) return text;
  return text.slice(pair[0].length, -pair[1].length).trim();
}
