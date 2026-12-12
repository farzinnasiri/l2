/** Models join clauses with dashes whatever the prompt says, and L2 doesn't write that way. Hyphens and ranges stay. */
export function withoutDashes(text: string) {
  return text.replace(/[ \t]+[—–][ \t]+/g, ", ");
}

/** For text shown as it is, where a stray tag or asterisk would be visible. */
export function withoutMarkup(text: string) {
  return withoutDashes(text.replace(/<\/?[a-z]+>|\*+/gi, ""));
}
