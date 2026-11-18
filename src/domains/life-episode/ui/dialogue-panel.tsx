"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { motion } from "framer-motion";
import { ArrowRight, Check, CornerDownLeft, HelpCircle } from "lucide-react";
import { AdaptiveProductionDock } from "@/domains/coaching/ui/adaptive-production-dock";
import { ConversationComposer } from "@/domains/coaching/ui/conversation-composer";
import { ConversationDockSurface } from "@/domains/coaching/ui/conversation-dock";
import { ProductionTemplateField } from "@/domains/coaching/ui/production-template-field";
import { composeProductionTemplateDraft, productionTemplateSlotValue, type ProductionDraftTemplate } from "@/domains/coaching/production-assistance";
import type { Id } from "../../../../convex/_generated/dataModel";
import { interpolate, missionFor, missionHelp, type EpisodePack, type RepairMove } from "../episode-pack";
import type { LifeEpisodeGame } from "../client/use-life-episode";
import styles from "./life-game.module.css";

const callMoves: RepairMove[] = ["answer_call", "ask_identity", "ask_wait", "ask_slower", "ask_repeat", "not_understood", "defer_callback"];
const faceToFaceMoves: RepairMove[] = ["ask_wait", "ask_slower", "ask_repeat", "not_understood"];

function outcomeLabel(game: LifeEpisodeGame) {
  const run = game.state.board.find(r => r.id === game.state.encounter?.runId);
  return run?.status === "completed" ? `Done${run.spentCents ? ` · €${(run.spentCents / 100).toFixed(2)}` : ""} · a little more familiar.` : "An unfinished conversation. You can try another mission.";
}

/** Fixed L2 coaching and composer; the NPC line lives at its world anchor. */
export function DialoguePanel({ game, pack, learningProfileId }: { game: LifeEpisodeGame; pack: EpisodePack; learningProfileId: Id<"learningProfiles"> | null }) {
  const { state } = game;
  const draft = useSyncExternalStore(game.draftStore.subscribe, game.draftStore.get, game.draftStore.get);
  const e = state.encounter!;
  const resolved = state.phase === "resolved";
  const call = missionFor(pack, e.missionId)?.kind === "event";
  const person = pack.cast[missionFor(pack, e.missionId)!.characterId];
  const mission = missionFor(pack, e.missionId)!;
  const run = state.board.find(r => r.id === e.runId)!;
  const help = missionHelp(pack, state);
  const textarea = useRef<HTMLTextAreaElement>(null);
  const slot = useRef<HTMLInputElement>(null);
  const [template, setTemplate] = useState<ProductionDraftTemplate | null>(null);
  const [blocked, setBlocked] = useState(false);
  const moves = (call ? callMoves : faceToFaceMoves).filter(move => !(move === "answer_call" && e.beat !== "hello") && !(move === "ask_identity" && e.identityKnown));
  const { setWorking } = game;
  useEffect(() => () => setWorking(false), [setWorking]);
  useEffect(() => {
    if (resolved || window.matchMedia("(pointer: coarse)").matches) return;
    const t = setTimeout(() => textarea.current?.focus(), 250);
    return () => clearTimeout(t);
  }, [resolved, e.id, e.beat]);

  function focus(selection?: { start: number; end: number }) {
    requestAnimationFrame(() => {
      const input = textarea.current ?? slot.current;
      input?.focus();
      if (selection) input?.setSelectionRange(selection.start, selection.end);
    });
  }
  function replace(text: string, selection?: { start: number; end: number }) { game.setDraft(text); focus(selection ?? { start: text.length, end: text.length }); }
  function insert(character: string) {
    const editor = template ? slot.current : textarea.current;
    const current = template ? productionTemplateSlotValue(template, draft) : draft;
    const start = editor?.selectionStart ?? current.length, end = editor?.selectionEnd ?? start;
    const next = current.slice(0, start) + character + current.slice(end);
    game.setDraft(template ? composeProductionTemplateDraft(template.fixedDraft, next) : next);
    focus({ start: start + character.length, end: start + character.length });
  }
  function send() { if (blocked || game.busy || game.recording || game.needsReload) return; void game.send(); setTemplate(null); }

  const cue = call && e.beat === "hello" ? `Try «${pack.repairLabels.answer_call}»` : e.nudged && e.help === 0 ? `Buy a moment: «${pack.repairLabels.ask_wait}»` : undefined;
  const context = [
    `${person.name}, ${person.role}. Learner: ${state.name}.`,
    `Mission: ${interpolate(mission.goal, run.parameters, state.name)}`,
    `Current goal: ${interpolate(mission.stages.find(stage => stage.id === e.beat)!.goal, run.parameters, state.name)}`,
    `Complication: ${interpolate(mission.complications.find(c => c.id === run.complication)!.text, run.parameters, state.name)}`,
    ...e.lines.slice(-3).map(l => `${l.speaker === "learner" ? "Learner" : pack.cast[l.speaker].name}: ${l.text.slice(0, 140)}`),
  ].join("\n").slice(0, 1200);

  const momentPanel = <div className={styles.moment}>
    <p>{help.nudge}</p>
    <div className={styles.phrases}>
      {[...help.chunks, ...moves.map(move => pack.repairLabels[move])].filter((t, i, all) => all.indexOf(t) === i).map(phrase =>
        <button key={phrase} type="button" lang={pack.language} onClick={() => replace(phrase)}>{phrase}</button>)}
    </div>
    {e.help >= 3 ? <button type="button" className={styles.suggested} lang={pack.language} onClick={() => replace(help.reply)}>{help.reply}<CornerDownLeft size={14} /></button>
      : <button type="button" className={styles.moreHelp} onClick={game.help}>Show a whole line</button>}
  </div>;

  const composer = <ConversationComposer embedded id="life-reply" label={`Your ${pack.languageName} reply`} value={draft} onChange={game.setDraft} onSend={send}
    inputRef={textarea} language={pack.language} direction={pack.direction} maxLength={600} placeholder={call ? "Say something…" : "What would you say?"} onInsertCharacter={insert}
    sending={game.busy} sendBlocked={blocked || game.needsReload} isRecording={game.recording} audioStream={game.audioStream} duration={game.recordingDuration}
    onVoice={() => { setTemplate(null); void game.toggleRecording(); }} onCancelRecording={game.cancelRecording}
    templateEditor={template ? <ProductionTemplateField template={template} draft={draft} inputRef={slot} disabled={game.busy}
      onSlotChange={value => game.setDraft(composeProductionTemplateDraft(template.fixedDraft, value))}
      onTakeOver={() => { setTemplate(null); focus(); }} onComplete={() => { setTemplate(null); focus(); }} onHintsShown={() => {}} onSend={send} /> : undefined} />;

  return <motion.section data-life-dock className={styles.dialogue} data-call={call} initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 16 }} transition={{ type: "spring", stiffness: 320, damping: 32 }}
    aria-label={call ? "Phone call" : `Talking with ${person.name}`}
    onFocusCapture={() => setWorking(true)} onBlurCapture={event => { if (!event.currentTarget.contains(event.relatedTarget)) setWorking(false); }}>
    <ConversationDockSurface ariaLabel="Reply with L2 by your side" className={styles.dock}>
      {game.error && <div className={styles.error} role="status"><p>{game.error}</p>{game.needsReload && <button type="button" className={styles.ghostButton} onClick={game.reload}>Reload saved day</button>}</div>}
      {resolved ? <div className={styles.outcome}>
        <span className={styles.outcomeBadge}><Check size={15} strokeWidth={3} /></span>
        <p>{outcomeLabel(game)}</p>
        <button type="button" className={styles.primaryButton} autoFocus onClick={() => game.dispatch({ type: "continue" })}>Continue <ArrowRight size={16} /></button>
      </div> : <>
        {learningProfileId && <AdaptiveProductionDock learningProfileId={learningProfileId} surface="life_episode" expression={game.busy ? "thinking" : "neutral"}
          conversationContext={context} conversationCue={cue} targetLabel={interpolate(mission.title, run.parameters, state.name)} draft={draft} isWaiting={game.busy} disabled={game.busy || game.paused || game.recording}
          activeTemplate={template} onReplaceDraft={replace} onActiveTemplateChange={setTemplate} onSendBlockedChange={setBlocked}
          additionalAction={{ label: "This moment", icon: HelpCircle, loading: false, onOpen: game.help, panel: momentPanel }} />}
        {composer}
      </>}
    </ConversationDockSurface>
  </motion.section>;
}
