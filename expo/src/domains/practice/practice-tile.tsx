import type { ComponentProps } from "react";
import { Pressable, View } from "react-native";
import { Check, X } from "lucide-react-native";
import { Label, useColors } from "@/components/ui";

export function PracticeTile({ label, accessibilityLabel, selected = false, tone, disabled, dimmed, choice, largeChoice, shortcut, raised, onPress, onKeyDown }: {
  label: string;
  accessibilityLabel?: string;
  selected?: boolean;
  tone?: "success" | "warning" | "placed";
  disabled: boolean;
  dimmed?: boolean;
  choice?: boolean;
  largeChoice?: boolean;
  shortcut?: number;
  raised?: boolean;
  onPress: () => void;
  onKeyDown?: ComponentProps<typeof Pressable>["onKeyDown"];
}) {
  const colors = useColors();
  const color = tone === "success" ? colors.onSuccessSoft : tone === "warning" ? colors.onWarningSoft
    : colors.text;
  const background = tone === "success" ? colors.successSoft : tone === "warning" ? colors.warningSoft
    : selected ? colors.accentSoft : colors.card;
  const border = tone === "success" ? colors.success : tone === "warning" ? colors.warning
    : selected ? colors.accent : colors.border;
  const ResultIcon = tone === "success" ? Check : tone === "warning" ? X : null;
  return (
    <Pressable
      onKeyDown={onKeyDown}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? (choice && ResultIcon ? `${label}, ${tone === "success" ? "correct" : "incorrect"}` : label)}
      accessibilityState={{ selected, disabled }}
      onPress={onPress}
      disabled={disabled}
      style={({ pressed, ...state }) => {
        const highlighted = choice && !disabled && 'hovered' in state && state.hovered;
        return {
          minHeight: choice ? 56 : 44,
          minWidth: 44,
          maxWidth: "100%",
          justifyContent: "center",
          paddingHorizontal: shortcut ? 42 : 12,
          paddingVertical: 8,
          borderRadius: choice ? 12 : 10,
          borderWidth: selected && tone === "placed" ? 2 : 1,
          borderBottomWidth: raised ? 3 : undefined,
          backgroundColor: highlighted ? colors.mutedSurface : background,
          borderColor: highlighted ? colors.muted : border,
          opacity: dimmed ? 0.55 : pressed ? 0.72 : 1,
        };
      }}
    >
      {shortcut && <Label variant="caption" style={{ position: "absolute", left: 16 }}>{shortcut}</Label>}
      <View style={{ flexDirection: "row", justifyContent: "center", alignItems: "center", gap: 6 }}>
        <Label color={color} style={{ textAlign: "center", flexShrink: 1, fontSize: largeChoice ? 18 : undefined,
          fontFamily: choice ? "Inter-Medium" : raised || tone === "placed" ? "Inter-SemiBold" : undefined }}>{label}</Label>
        {ResultIcon && choice && <ResultIcon size={17} color={color} />}
      </View>
    </Pressable>
  );
}
