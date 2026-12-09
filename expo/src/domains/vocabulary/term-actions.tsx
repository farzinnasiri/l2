import { useRef, useState } from "react";
import { Platform, Pressable, StyleSheet, View } from "react-native";
import { useMutation } from "convex/react";
import type { LucideIcon } from "lucide-react-native";
import { api } from "@backend/_generated/api";
import type { Doc } from "@backend/_generated/dataModel";
import { Button, Label, useColors } from "@/components/ui";
import { Sheet } from "@/components/sheet";
import { dismissCoachSurface, useCoachSurface } from "@/domains/coaching/surface-handoff";
import { ContextualCompanionFace } from "@/domains/coaching/contextual-companion-face";
import { useInteractionSound } from "@/platform/audio/interaction-sound";
import type { L2Expression } from "@shared/sensory/model";

export function TermIconAction({ icon: Icon, label, onPress, color, background, disabled, selected, expanded }: {
  icon: LucideIcon;
  label: string;
  onPress: () => void;
  color?: string;
  background?: string;
  disabled?: boolean;
  selected?: boolean;
  expanded?: boolean;
}) {
  const p = useColors();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled, selected, expanded }}
      onPress={onPress} hitSlop={2} disabled={disabled} style={({ pressed }) => [styles.icon, background && styles.buttonIcon, {
        backgroundColor: background ?? (pressed ? p.mutedSurface : "transparent"),
        opacity: disabled ? 0.5 : 1,
      }]}>
      <Icon size={16} color={color ?? p.text} fill={selected ? color : "none"} />
    </Pressable>
  );
}

export function TermCompanion({ label, onPress, expression = "neutral", disabled, lower, suspended }: {
  label: string; onPress: () => void; expression?: L2Expression; disabled?: boolean; lower?: boolean; suspended?: boolean;
}) {
  const surface = useCoachSurface();
  const showingCoach = surface?.open && surface.request.surface.kind === (lower ? "term" : "term_library");
  // A term's own page has an Ask L2 button; on iPhone a face floating over its words would only repeat it.
  if (lower && Platform.OS !== "web") return null;
  return <ContextualCompanionFace label={label} expression={expression} open={!!showingCoach}
    onPress={onPress} onClose={() => { if (showingCoach) dismissCoachSurface(); }}
    docked={!lower} disabled={disabled} suspended={suspended} mobilePlacement={lower ? "lower" : "upper"} mobileSize={60} />;
}

export function TermDeleteSheet({ term, open, onClose, onRemoved }: {
  term: Pick<Doc<"terms">, "_id" | "term" | "catalogTrack"> | null;
  open: boolean;
  onClose: () => void;
  onRemoved: (message: string) => void;
}) {
  const colors = useColors();
  const remove = useMutation(api.domains.vocabulary.interface.remove);
  const play = useInteractionSound();
  const lock = useRef(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const journey = term?.catalogTrack === "everyday_1000";
  const title = term ? `${journey ? "Remove" : "Delete"} “${term.term}”?` : "Delete this Term?";

  function close() {
    if (lock.current) return;
    setError(false);
    onClose();
  }

  async function confirm() {
    if (!term || lock.current) return;
    lock.current = true;
    setBusy(true);
    setError(false);
    try {
      await remove({ id: term._id });
    } catch {
      setError(true);
      play("notification.error");
      return;
    } finally {
      lock.current = false;
      setBusy(false);
    }
    onClose();
    onRemoved(journey ? "Removed from your Library" : "Term deleted");
    play("notification.success");
  }

  return (
    <Sheet open={open} onClose={close} title={title} variant="dialog" maxWidth={512} dismissible={!busy}>
      <Label variant="muted">
        {journey
          ? "It leaves your Library. Your Everyday 1000 progress is kept."
          : "Its meanings, notes and review history are deleted. This can’t be undone."}
      </Label>
      {error && <View accessibilityRole="alert"><Label color={colors.danger}>Couldn’t delete this Term. Try again.</Label></View>}
      <View style={styles.footer}>
        <Button label="Cancel" variant="secondary" disabled={busy} onPress={close} />
        <Pressable accessibilityRole="button" accessibilityState={{ disabled: busy, busy }} disabled={busy}
          style={({ pressed }) => [styles.confirm, { backgroundColor: colors.danger, opacity: pressed || busy ? 0.75 : 1 }]}
          onPress={() => void confirm()}>
          <Label color={colors.onAccent}>{busy ? "Removing…" : journey ? "Remove" : "Delete"}</Label>
        </Pressable>
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  icon: { width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center" },
  buttonIcon: { width: 36, height: 36, borderRadius: 8 },
  footer: { flexDirection: "row", justifyContent: "flex-end", gap: 8 },
  confirm: { minHeight: 44, borderRadius: 12, paddingHorizontal: 16, justifyContent: "center", alignItems: "center" },
});
