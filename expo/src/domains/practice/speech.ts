export function toPracticeSpeechText(text: string): string {
  return text
    .normalize("NFKC")
    .replace(/[^\p{L}\p{N}\p{M}'’\s-]+/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}
