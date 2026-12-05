import { useIsFocused } from "expo-router";
import type { Id } from "@backend/_generated/dataModel";
import { coachSurfaceScopeKey, type CoachSurfaceRef, type OmnipresentCoachPrompt } from "@backend/domains/coaching/presence/model";
import { useEffect, useMemo, useRef, useState, type ComponentRef } from "react";
import { StyleSheet, View } from "react-native";
import { X } from "lucide-react-native";
import { Label, useColors } from "@/components/ui";
import { ContextualCompanionFace } from "@/domains/coaching/contextual-companion-face";
import { ContextualCoachPanel } from "@/domains/coaching/surface-coach";
import { FEATURES } from "@backend/platform/features";
import { openCoachSurface, type SurfaceRequest } from "@/domains/coaching/surface-handoff";
import { ReadingIcon } from "./reading-tile";

export function readingCoach(learningProfileId: Id<"learningProfiles">) {
  if (!FEATURES.CONVERSATION_FOCUS_ENABLED || !FEATURES.OMNIPRESENT_COACH_AI_ENABLED) return undefined;
  return (request: Parameters<typeof openCoachSurface>[1]) => openCoachSurface(learningProfileId, request);
}

export const readingDiscussionPrompts = [
  { label: "Main idea", message: "What is the main idea of this Reading?", quickAction: "main_idea" },
  { label: "Useful vocabulary", message: "Which vocabulary in this Reading is most useful for me?", quickAction: "vocabulary" },
  { label: "Explain the grammar", message: "Explain the most useful grammar pattern in this Reading.", quickAction: "grammar" },
] satisfies readonly OmnipresentCoachPrompt[];

type ReadingSurface = Extract<CoachSurfaceRef, { kind: "reading" | "reading_list" | "reading_lab" | "reading_lab_list" }>;
export type ReadingDiscussion = { selection?: { text: string; context: string }; completed?: boolean };

export function ReadingCompanion({ learningProfileId, surface, request, suspended = false, docked = false, onOpen, onOpenChange }: {
  learningProfileId: Id<"learningProfiles">; surface: ReadingSurface; request?: ReadingDiscussion;
  suspended?: boolean; docked?: boolean; onOpen?: () => void; onOpenChange?: (open: boolean) => void;
}) {
  if (!FEATURES.CONVERSATION_FOCUS_ENABLED || !FEATURES.OMNIPRESENT_COACH_AI_ENABLED) return null;
  return <ReadingCoachPanel key={coachSurfaceScopeKey(surface)} {...{ learningProfileId, surface, request, suspended, docked, onOpen, onOpenChange }} />;
}

function ReadingCoachPanel({ learningProfileId, surface, request, suspended, docked, onOpen, onOpenChange }: {
  learningProfileId: Id<"learningProfiles">; surface: ReadingSurface; request?: ReadingDiscussion;
  suspended: boolean; docked: boolean; onOpen?: () => void; onOpenChange?: (open: boolean) => void;
}) {
  const colors = useColors();
  const focused = useIsFocused();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [selection, setSelection] = useState<ReadingDiscussion["selection"]>();
  const [entry, setEntry] = useState<Pick<SurfaceRequest, "message" | "quickAction" | "sendOnOpen">>();
  const trigger = useRef<ComponentRef<typeof View>>(null);
  const seenRequest = useRef<ReadingDiscussion | undefined>(undefined);
  const readingList = surface.kind === "reading_list" || surface.kind === "reading_lab_list";
  const lab = surface.kind === "reading_lab" || surface.kind === "reading_lab_list";
  const context = lab ? "Reading Lab" : readingList ? "Readings" : "Reading";
  const panelRequest = useMemo<SurfaceRequest>(() => ({
    surface: selection && (surface.kind === "reading" || surface.kind === "reading_lab")
      ? { ...surface, selectedText: selection.text, contextSentence: selection.context } : surface,
    contextLabel: context,
    placeholder: readingList ? lab ? "Ask about your Reading Lab texts…" : "Ask about your readings…" : "Ask about this reading…",
    prompts: selection ? [{ label: "Explain this passage", message: "Explain this passage.", quickAction: "reading_selection_explain" }]
      : readingList ? [
        { label: "What should I read?", message: lab ? "Which of these Reading Lab texts should I read or revisit now, and why?" : "Which of these Readings should I read now, and why?", quickAction: "reading_recommend" },
        { label: "Pick the shortest", message: lab ? "Which visible Reading Lab text is the quickest useful one to finish?" : "Which visible Reading is the quickest useful one to finish?", quickAction: "reading_shortest" },
      ] : readingDiscussionPrompts,
    ...entry,
  }), [context, entry, lab, readingList, selection, surface]);

  useEffect(() => { onOpenChange?.(open); }, [onOpenChange, open]);
  useEffect(() => {
    if (!request || seenRequest.current === request) return;
    seenRequest.current = request;
    setSelection(request.selection);
    setEntry(request.selection
      ? { message: "Explain what this selected passage means in this Reading.", quickAction: "reading_selection_explain", sendOnOpen: true }
      : request.completed ? { message: "Help me reflect on the main idea of this Reading.", quickAction: "reading_reflect", sendOnOpen: true }
        : {});
    setOpen(true);
  }, [request]);

  return <ContextualCompanionFace label={`Ask L2 about ${context.toLowerCase()}`}
    trigger={trigger} expression={busy || !readingList ? "thinking" : "neutral"} open={open} docked={docked} suspended={suspended}
    onPress={() => { onOpen?.(); setOpen(true); }} onClose={() => setOpen(false)}>
    {anchor => <ContextualCoachPanel learningProfileId={learningProfileId} open={open && !suspended && focused} docked={docked}
      onClose={() => setOpen(false)} request={panelRequest} entryKey={entry ?? null} onBusyChange={setBusy}
      anchor={anchor} trigger={trigger}
      selectedPassage={selection && <View style={[styles.selection, { backgroundColor: colors.accentSoft }]}>
        <Label variant="caption" color={colors.accent} numberOfLines={3} style={styles.selectionText}>{selection.text}</Label>
        <ReadingIcon label="Clear selected passage" Icon={X} onPress={() => {
          setSelection(undefined);
          setEntry({});
        }} />
      </View>} />}
  </ContextualCompanionFace>;
}

const styles = StyleSheet.create({
  selection: { marginHorizontal: 12, marginTop: 8, borderRadius: 8, paddingLeft: 10, flexDirection: "row", alignItems: "center" },
  selectionText: { flex: 1 },
});
