import { Platform, StyleSheet, View, type ViewStyle } from "react-native";
import { Slider } from "@expo/ui/community/slider";
import { Label, useColors } from "@/components/ui";
import { TERM_STATUSES, formatReviewCount, termStatusColor } from "./level-progress-ring";

type Level = 0 | 1 | 2 | 3 | 4;

export function LevelSlider({ value, onChange, disabled, reviewCount }: {
  value: Level; onChange: (level: Level) => void; disabled?: boolean; reviewCount?: number;
}) {
  const p = useColors();
  const color = termStatusColor(value, p);
  const web = Platform.OS === "web";
  const webColors = {
    "--term-level-color": color,
    "--term-level-track": p.border,
    "--term-level-thumb": p.card,
    "--term-level-focus": p.focus,
    "--term-level-fill": `${value * 25}%`,
  } as ViewStyle;
  return (
    <View style={styles.container}>
      <View accessibilityLiveRegion="polite" style={styles.caption}>
        <Label variant="caption">Status</Label>
        <Label color={color} style={styles.status}>{TERM_STATUSES[value]}</Label>
        {reviewCount !== undefined && <Label variant="caption">{formatReviewCount(reviewCount)}</Label>}
      </View>
      {web && <style href="term-level-slider" precedence="expo-ui">{webSliderCss}</style>}
      <View {...web && { dataSet: { termLevel: "" } }} style={web ? webColors : undefined}>
        <Slider accessibilityLabel={`Status: ${TERM_STATUSES[value]}`} minimumValue={0} maximumValue={4} step={1}
          value={value} onValueChange={level => onChange(level as Level)} disabled={disabled}
          minimumTrackTintColor={color} maximumTrackTintColor={p.border} thumbTintColor={color}
          style={web ? styles.webSlider : styles.nativeSlider} />
      </View>
      <View style={styles.ticks} aria-hidden>
        {TERM_STATUSES.map((status, index) => (
          <View key={status} style={[styles.tick, { backgroundColor: index <= value ? color : p.border }]} />
        ))}
      </View>
    </View>
  );
}

const webSliderCss = `
  [data-term-level] input {
    appearance: none;
    background: transparent;
    cursor: pointer;
  }
  [data-term-level] input:disabled { cursor: default; opacity: 0.5; }
  [data-term-level] input:focus-visible { outline: 2px solid var(--term-level-focus); outline-offset: 2px; border-radius: 8px; }
  [data-term-level] input::-webkit-slider-runnable-track {
    height: 8px;
    border-radius: 999px;
    background: linear-gradient(to right, var(--term-level-color) var(--term-level-fill), var(--term-level-track) var(--term-level-fill));
  }
  [data-term-level] input::-moz-range-track { height: 8px; border-radius: 999px; background: var(--term-level-track); }
  [data-term-level] input::-moz-range-progress { height: 8px; border-radius: 999px; background: var(--term-level-color); }
  [data-term-level] input::-webkit-slider-thumb {
    appearance: none;
    margin-top: -10px;
    width: 28px;
    height: 28px;
    border: 3px solid var(--term-level-color);
    border-radius: 50%;
    background: var(--term-level-thumb);
    box-shadow: 0 2px 8px #0d101326;
  }
  [data-term-level] input::-moz-range-thumb {
    width: 22px;
    height: 22px;
    border: 3px solid var(--term-level-color);
    border-radius: 50%;
    background: var(--term-level-thumb);
    box-shadow: 0 2px 8px #0d101326;
  }
`;

const styles = StyleSheet.create({
  container: { gap: 6 },
  caption: { alignItems: "center" },
  status: { fontFamily: "Inter-SemiBold", fontSize: 14, lineHeight: 20 },
  webSlider: { width: "100%", height: 36, margin: 0 },
  nativeSlider: { minHeight: 40 },
  ticks: { flexDirection: "row", justifyContent: "space-between", paddingHorizontal: 8 },
  tick: { width: 2, height: 8, borderRadius: 1 },
});
