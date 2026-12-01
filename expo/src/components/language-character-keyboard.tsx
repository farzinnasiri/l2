import { useRef, useState, type ComponentRef } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { ArrowBigUp, Keyboard, X } from "lucide-react-native";
import { SPECIAL_CHARACTERS } from "@l2/domains/learning-profile/language-characters";
import type { LanguageCode } from "@l2/domains/learning-profile/languages";
import { IconButton, Label, useColors } from "./ui";
import { Sheet, type SheetAnchor } from "./sheet";

export function LanguageCharacterKeyboard({ language, disabled, onInsert }: {
  language: LanguageCode;
  disabled?: boolean;
  onInsert: (character: string) => void;
}) {
  const colors = useColors();
  const trigger = useRef<ComponentRef<typeof Pressable>>(null);
  const [anchor, setAnchor] = useState<SheetAnchor>();
  const [open, setOpen] = useState(false);
  const [uppercase, setUppercase] = useState(false);
  const { label, characters } = SPECIAL_CHARACTERS[language];

  return <>
    <Pressable ref={trigger} accessibilityRole="button" accessibilityLabel="Special characters"
      accessibilityState={{ expanded: open && !disabled }} disabled={disabled} style={styles.key}
      onPress={() => trigger.current?.measureInWindow((x, y, width, height) => {
        setAnchor({ x, y, width, height, align: "end", placement: "above" });
        setOpen(true);
      })}>
      <Keyboard size={20} color={colors.muted} />
    </Pressable>
    <Sheet title={label + " special characters"} anchor={anchor} anchorWidth={300} compact
      open={open && !disabled} onClose={() => setOpen(false)}
      onClosed={() => {
        setOpen(false);
        trigger.current?.focus();
      }}>
      <View style={styles.header}>
        <Label variant="caption" style={{ flex: 1 }}>{label}</Label>
        <IconButton icon={ArrowBigUp} label={uppercase ? "Lowercase" : "Uppercase"}
          selected={uppercase} onPress={() => setUppercase(!uppercase)} />
        <IconButton icon={X} label="Close special characters" onPress={() => setOpen(false)} />
      </View>
      <View style={styles.keys}>
        {characters.map((character) => {
          const glyph = uppercase && character !== "ß" ? character.toUpperCase() : character;
          return <Pressable key={character} accessibilityRole="button" accessibilityLanguage={language}
            style={({ pressed }) => [styles.key, styles.glyph, {
              borderColor: colors.border,
              backgroundColor: pressed ? colors.accentSoft : colors.card,
            }]} onPress={() => onInsert(glyph)}><Label>{glyph}</Label></Pressable>;
        })}
      </View>
    </Sheet>
  </>;
}

const styles = StyleSheet.create({
  header: { flexDirection: "row", alignItems: "center", paddingLeft: 12 },
  keys: { flexDirection: "row", flexWrap: "wrap", gap: 6, padding: 8 },
  glyph: { borderRadius: 12, borderWidth: 1 },
  key: { minWidth: 40, minHeight: 40, alignItems: "center", justifyContent: "center" },
});
