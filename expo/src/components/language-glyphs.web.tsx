import { LanguageGlyphBackground } from "@l2/components/language-glyph-background";
import { useColors } from "./ui";

/**
 * The shared background positions its letters against the window. Here it
 * stays inside the screen beside the sidebar: `contain` makes this box the
 * reference for its fixed layers, and the margins are measured from this
 * box's width instead of the window's.
 */
const scoped = `[data-l2-glyphs] [class*="column"] { width: max(4rem, (100cqw - 48rem) / 2); }`;

export function LanguageGlyphs() {
  const colors = useColors();
  return <div data-l2-glyphs="" aria-hidden style={{
    position: 'absolute', inset: 0, overflow: 'hidden', pointerEvents: 'none', contain: 'paint', containerType: 'inline-size',
  }}>
    <style>{scoped}</style>
    <LanguageGlyphBackground color={colors.text} dark={colors.dark} />
  </div>;
}
