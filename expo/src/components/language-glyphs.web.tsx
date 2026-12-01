import { LanguageGlyphBackground } from "@l2/components/language-glyph-background";
import { useColors } from "./ui";

export function LanguageGlyphs() {
  const colors = useColors();
  return <LanguageGlyphBackground color={colors.text} dark={colors.dark} />;
}
