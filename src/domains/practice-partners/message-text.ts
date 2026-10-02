export function partnerMessageText(content: string) {
  return content.replace(/^\[[^\]\n]{4,80}\]\s*/, "");
}
