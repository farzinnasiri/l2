import { createElement, useState } from "react";
import { Platform, Pressable, StyleSheet, View, useWindowDimensions } from "react-native";
import { ArrowRight, ChevronDown, ChevronRight } from "lucide-react-native";
import Slider from "@expo/ui/community/slider";
import { Sheet } from "@/components/sheet";
import { Button, Card, Label, Screen, useColors } from "@/components/ui";
import { proficiencyDefinition } from "@shared/learning-profile/proficiency";
import type { ExamReport, ExamResponse, ExaminationApplication, PublicExamTask } from "@backend/domains/assessment/model";
import { useExaminationPlayback } from "./examination-playback";
import { displayDate, sectionIcons, sectionLabel } from "./examination-model";

export function ExaminationReport({ report, application, tasks, responses, busy, error, onChooseLower, onDone }: {
  report: ExamReport;
  application: ExaminationApplication | null;
  tasks: PublicExamTask[];
  responses: ExamResponse[];
  busy: boolean;
  error: string;
  onChooseLower: (accept: boolean) => void;
  onDone: () => void;
}) {
  const colors = useColors();
  const { width } = useWindowDimensions();
  const wide = width >= 640;
  const [expanded, setExpanded] = useState(false);
  const [reviewing, setReviewing] = useState(false);
  const [openTasks, setOpenTasks] = useState(() => new Set<string>());
  const [about, setAbout] = useState(false);
  const playback = useExaminationPlayback();
  const [confirmLower, setConfirmLower] = useState(false);
  const assessed = report.sections.reduce((sum, section) => sum + section.assessedTasks, 0);
  const total = report.sections.reduce((sum, section) => sum + section.totalTasks, 0);
  const recommended = proficiencyDefinition(report.assessedLevel);
  const starting = proficiencyDefinition(report.startingLevel);
  const applied = application ? proficiencyDefinition(application.level) : null;
  const showScore = report.score != null && (report.complete || total > 0 && assessed / total >= 0.5);

  return (
    <Screen>
      <View style={styles.report}>
        <View style={styles.head}>
          <View style={styles.dateAndTitle}>
            <Label variant="caption">{displayDate(report.completedAt)}</Label>
            <Label variant="title">{report.complete ? "Your result" : "Partial result"}</Label>
          </View>
          <View style={styles.total}>
            {report.complete ? <Label variant="title" style={styles.score}>{report.score ?? "—"}<Label variant="caption"> /100</Label></Label>
              : <>
                <Label variant="heading" style={styles.score}>{assessed} of {total}</Label>
                <Label variant="caption">tasks assessed</Label>
              </>}
          </View>
        </View>
        {!report.complete && <Label variant="muted">
          {showScore ? `On the tasks you completed you scored ${report.score}/100. `
            : "There isn’t enough evidence yet for an overall score. "}
          Your level and progress stay unchanged.
        </Label>}
        <View accessibilityLabel="Skill scores" style={[styles.skills, { borderColor: colors.border }]}>
          {report.sections.map((section) => {
            const Icon = sectionIcons[section.section];
            return (
              <View key={section.section} style={[styles.skill, { flexBasis: wide ? "17%" : "46%" }]}>
                <View style={styles.skillHeading}>
                  <Icon color={colors.muted} size={15} />
                  <Label variant="caption" style={{ flex: 1 }}>{sectionLabel(section.section)}</Label>
                  <Label variant="caption" color={colors.text} style={styles.score}>{section.score ?? "—"}</Label>
                </View>
                <View style={[styles.bar, { backgroundColor: colors.mutedSurface }]}>
                  <View style={[styles.bar, { width: `${section.score ?? 0}%`, backgroundColor: colors.accent }]} />
                </View>
                {section.assessedTasks < section.totalTasks && <Label variant="caption">{section.assessedTasks}/{section.totalTasks} assessed</Label>}
              </View>
            );
          })}
        </View>
        {application && applied && (
          <Card style={{ backgroundColor: colors.mutedSurface, borderWidth: 0, borderRadius: 12 }}>
            <View style={styles.application}>
              <Label style={{ flexShrink: 1, fontSize: 14, fontFamily: "Inter-SemiBold" }}>
                {application.applied
                  ? `${application.level !== report.startingLevel ? starting.band + " → " : ""}${applied.band} · ${applied.title}`
                  : "Level and progress unchanged"}
              </Label>
              <Label variant="caption" style={styles.score}>
                {application.progress}%
                {application.applied && application.level === report.startingLevel
                  ? ` · ${report.progression.progressDelta > 0 ? "+" : ""}${report.progression.progressDelta} points` : ""}
              </Label>
            </View>
            {application.reason === "profile_changed" && (
              <Label variant="caption">Your profile level changed during this check, so this result was not applied.</Label>
            )}
            {application.lowerChoice === "pending" && <>
              <Label variant="caption">Prefer a gentler starting point?</Label>
              <View style={styles.application}>
                <Button label={`Keep ${starting.band}`} variant="secondary" disabled={busy} onPress={() => onChooseLower(false)} />
                <Button label={`Move to ${recommended.band}`} variant="secondary" disabled={busy} onPress={() => setConfirmLower(true)} />
              </View>
            </>}
          </Card>
        )}
        <Label variant="muted">{report.feedback}</Label>
        {error ? <Label color={colors.danger} accessibilityLiveRegion="polite">{error}</Label> : null}
        <Disclosure label="Strengths and next steps" expanded={expanded} onPress={() => setExpanded(!expanded)} />
        {expanded && <View style={[styles.details, wide && { flexDirection: "row" }]}>
          {[{ name: "Strengths", items: report.strengths }, { name: "Next steps", items: report.priorities }]
            .filter(({ items }) => items.length > 0).map(({ name, items }) => (
              <View key={name} style={{ flex: wide ? 1 : undefined, gap: 6 }}>
                <Label variant="caption" style={styles.groupTitle}>{name}</Label>
                {items.map((text, index) => <Label key={index} style={styles.small}>{text}</Label>)}
              </View>
            ))}
        </View>}
        <Disclosure label="Review answers" expanded={reviewing} onPress={() => {
          playback.stop();
          setReviewing(!reviewing);
        }} />
        {reviewing && tasks.map((task) => {
          const result = report.tasks.find((item) => item.taskId === task.id);
          const response = responses.find((item) => item.taskId === task.id);
          const open = openTasks.has(task.id);
          const questions = task.kind === "comprehension" ? task.questions
            : task.kind === "choice" ? [{ prompt: task.prompt, options: task.options }] : [];
          const recordings = [
            { key: `${task.id}:answer`, url: response?.audioUrl, label: "your recorded answer" },
            { key: `${task.id}:passage`, url: response?.listeningAudioUrl, label: "the listening passage" },
          ];
          return (
            <View key={task.id} style={{ gap: 8 }}>
              <Disclosure label={task.title} expanded={open} detail={result?.score == null ? "Not assessed" : `${result.score}/100`}
                onPress={() => {
                  if (open && recordings.some(({ key }) => key === playback.clip)) playback.stop();
                  setOpenTasks(current => {
                    const next = new Set(current);
                    if (next.has(task.id)) next.delete(task.id);
                    else next.add(task.id);
                    return next;
                  });
                }} />
              {open && <View style={styles.answer}>
                {result?.feedback ? <Label variant="muted">{result.feedback}</Label> : null}
                {result?.evidence && result.evidence.trim() !== response?.text.trim() && questions.length === 0
                  ? <Label variant="muted">{result.evidence}</Label> : null}
                {response?.text ? <Label accessibilityLanguage="it" style={[styles.quote, { borderColor: colors.border }]}>{response.text}</Label> : null}
                {questions.map((question, index) => (
                  <View key={index} style={{ gap: 4 }}>
                    <Label variant="muted">{question.prompt}</Label>
                    <Label>{question.options[response?.choices[index] ?? -1] ?? "Unanswered"}</Label>
                  </View>
                ))}
                {recordings.map(({ key, url, label }) => {
                  if (!url) return null;
                  if (Platform.OS === "web") {
                    return createElement("audio", {
                      key, controls: true, preload: "none", src: url,
                      "aria-label": `${label} for ${task.title}`,
                      style: { width: "100%", height: 40 },
                    });
                  }
                  const active = playback.clip === key;
                  const ready = active && !playback.loading && !playback.error && playback.duration > 0;
                  return (
                    <View key={key} style={{ gap: 4 }}>
                      <Button
                        label={active && playback.loading ? "Preparing audio…" : active && playback.playing
                          ? `Pause ${label}` : `Play ${label}`}
                        variant="secondary" disabled={playback.loading}
                        onPress={() => {
                          if (!ready) void playback.toggle({ key, url });
                          else if (playback.playing) playback.pause();
                          else void playback.resume().catch(() => {});
                        }}
                      />
                      {ready && <Slider minimumValue={0} maximumValue={playback.duration} value={playback.position}
                        accessibilityLabel={`Seek ${label}`} onValueChange={(seconds) => void playback.seek(seconds)} />}
                      {active && playback.error ? (
                        <View accessibilityLiveRegion="polite"><Label color={colors.danger}>Could not play this recording. Try again.</Label></View>
                      ) : null}
                    </View>
                  );
                })}
              </View>}
            </View>
          );
        })}
        {report.progression.nextAvailableAt > 0 && <Label variant="caption">Next check · {displayDate(report.progression.nextAvailableAt)}</Label>}
        <View style={[styles.reportFooter, { borderColor: colors.border }]}>
          <View style={{ flex: 1, minWidth: 160, gap: 8 }}>
            <Disclosure label="About this check" expanded={about} onPress={() => setAbout(!about)} />
            {about && <Label variant="muted">Speaking measures communicated content. This short check does not certify a CEFR level. Scores still need calibration against human ratings.</Label>}
          </View>
          <Pressable accessibilityRole="button" disabled={busy} onPress={onDone}
            style={[styles.done, { backgroundColor: colors.accent, opacity: busy ? 0.45 : 1 }]}>
            <Label color={colors.onAccent}>Done</Label>
            <ArrowRight size={16} color={colors.onAccent} />
          </Pressable>
        </View>
      </View>
      <Sheet open={confirmLower && application?.lowerChoice === "pending"} title={`Move to ${recommended.band}?`}
        onClose={() => setConfirmLower(false)} variant="adaptive" dismissible={!busy}>
        <Label variant="muted">Your progress will start at 0% in {recommended.band}. Your Examination Report stays saved.</Label>
        {error ? <Label color={colors.danger} accessibilityLiveRegion="polite">{error}</Label> : null}
        <Button label={`Move to ${recommended.band}`} disabled={busy} onPress={() => onChooseLower(true)} />
        <Button label="Cancel" variant="ghost" disabled={busy} onPress={() => setConfirmLower(false)} />
      </Sheet>
    </Screen>
  );
}

function Disclosure({ label, detail, expanded, onPress }: { label: string; detail?: string; expanded: boolean; onPress: () => void }) {
  const colors = useColors();
  const Icon = expanded ? ChevronDown : ChevronRight;
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ expanded }} onPress={onPress}
      style={({ pressed }) => [styles.disclosure, { borderColor: colors.border, opacity: pressed ? 0.7 : 1 }]}>
      <Icon size={16} color={colors.muted} />
      <Label style={[styles.small, { flex: 1, fontFamily: "Inter-SemiBold" }]}>{label}</Label>
      {!!detail && <Label variant="caption">{detail}</Label>}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  reportFooter: { flexDirection: "row", flexWrap: "wrap", alignItems: "flex-start", justifyContent: "space-between", gap: 16, borderTopWidth: 1, paddingTop: 16 },
  done: { minHeight: 44, borderRadius: 12, paddingHorizontal: 16, flexDirection: "row", alignItems: "center", gap: 8 },
  report: { gap: 12 },
  head: { flexDirection: "row", alignItems: "flex-end", justifyContent: "space-between", gap: 10, flexWrap: "wrap" },
  dateAndTitle: { gap: 2 },
  total: { alignItems: "flex-end" },
  score: { fontVariant: ["tabular-nums"], fontFamily: "Inter-SemiBold" },
  skills: { flexDirection: "row", flexWrap: "wrap", columnGap: 16, rowGap: 12, paddingVertical: 14, borderTopWidth: 1, borderBottomWidth: 1 },
  skill: { gap: 5, flexGrow: 1 },
  skillHeading: { flexDirection: "row", alignItems: "center", gap: 5 },
  bar: { height: 4, borderRadius: 2 },
  application: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 8 },
  disclosure: { minHeight: 44, flexDirection: "row", alignItems: "center", borderTopWidth: 1, gap: 6 },
  details: { gap: 16, paddingBottom: 8 },
  groupTitle: { fontFamily: "Inter-SemiBold" },
  small: { fontSize: 14, lineHeight: 20 },
  answer: { gap: 8, paddingHorizontal: 8, paddingBottom: 10 },
  quote: { fontSize: 14, borderLeftWidth: 2, paddingLeft: 10 },
});
