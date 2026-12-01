"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState, type FormEvent } from "react";
import { useAction, usePaginatedQuery, useQuery } from "convex/react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ArrowLeft, ArrowUp, ChevronRight, Loader2, Mic, Pencil, Plus, Square } from "lucide-react";
import type { Id } from "../../../../convex/_generated/dataModel";
import { api } from "../../../../convex/_generated/api";
import { Button } from "@/components/ui/button";
import { SURFACE_CARD } from "@/constants/ui";
import { CoachMessageBubble } from "@/domains/coaching/ui/coach-message";
import { MessageScroller, MessageScrollerButton, MessageScrollerContent, MessageScrollerItem, MessageScrollerProvider, MessageScrollerViewport } from "@/components/ui/message-scroller";
import { AdaptiveProductionDock } from "@/domains/coaching/ui/adaptive-production-dock";
import { SessionSetupStatus } from "@/domains/coaching/ui/session-setup";
import { ConversationDockSurface } from "@/domains/coaching/ui/conversation-dock";
import { useConversationScroll } from "@/domains/coaching/ui/use-conversation-scroll";
import { composeProductionTemplateDraft, type ProductionDraftTemplate } from "@/domains/coaching/production-assistance";
import { ProductionTemplateField } from "@/domains/coaching/ui/production-template-field";
import { COMPOSER_MIC_CLASS, COMPOSER_SEND_CLASS, COMPOSER_EMBEDDED_SURFACE_CLASS, ComposerLanguageCharacters, ComposerSendReveal } from "@/domains/coaching/ui/composer-parts";
import { ReadingSelectionPopover } from "@/domains/reading/ui/selection-popover";
import { clearSelectionHighlight } from "@/domains/reading/ui/selection-highlight";
import type { ReadingSelection } from "@/domains/reading/model";
import { PARTNERS_ENABLED } from "@/domains/practice-partners/feature";
import { LANGUAGES, useLanguage } from "@/domains/learning-profile/ui/language-context";
import { useTTS } from "@/platform/audio/tts-context";
import { useAudioRecorder } from "@/platform/audio/use-audio-recorder";
import { convertBlobToBase64 } from "@/platform/audio/encoding";
import { LiveWaveform } from "@/platform/audio/live-waveform";
import { nextPartnerProposal } from "@/domains/practice-partners/model";
import { partnerMessageText } from "@/domains/practice-partners/message-text";
import { useSoundEffects } from "@/platform/sensory/sound-effects";
import { PartnerMeetingFlow, type MeetingDraft } from "./partner-meeting-flow";
import { PartnerPortrait } from "./partner-portrait";
import styles from "./partners.module.css";
import { MOTION_EASE_OUT } from "@/platform/sensory/motion";

type View = "overview" | "thread" | "edit" | "create" | "setup";

function PartnerThread({ partner, onBack }: {
  partner: NonNullable<ReturnType<typeof useQuery<typeof api.domains.practice_partners.interface.list>>>["partners"][number];
  onBack: () => void;
}) {
  const { playSound } = useSoundEffects();
  const send = useAction(api.domains.practice_partners.actions_interface.send);
  const translate = useAction(api.platform.ai.interface.translateCoachText);
  const transcribe = useAction(api.platform.ai.interface.transcribe);
  const { play: playTTS, stop: stopTTS, isPlaying: isTTSPlaying, currentText: currentTTSText } = useTTS();
  const { isRecording, audioStream, duration, startRecording, stopRecording, cancelRecording } = useAudioRecorder();
  const { results, status, loadMore } = usePaginatedQuery(api.domains.practice_partners.interface.messages,
    { partnerId: partner._id }, { initialNumItems: 40 });
  const [draft, setDraft] = useState("");
  const [pending, setPending] = useState(false);
  const [submittedTurn, setSubmittedTurn] = useState<{
    clientTurnId: string; content: string; createdAt: number; failed: boolean;
  } | null>(null);
  const [error, setError] = useState("");
  const [template, setTemplate] = useState<ProductionDraftTemplate | null>(null);
  const [sendBlocked, setSendBlocked] = useState(false);
  const [transcribing, setTranscribing] = useState(false);
  const [textSelection, setTextSelection] = useState<ReadingSelection | null>(null);
  const templateInputRef = useRef<HTMLInputElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const { setMessageViewport, followLatestMessagesRef, scrollMessagesToLatest, handleMessageScroll } = useConversationScroll();
  const ordered: { _id: string; role: "partner" | "learner"; content: string; createdAt: number; clientTurnId?: string }[] = [...results].reverse();
  if (submittedTurn && !submittedTurn.failed && !results.some((message) => message.clientTurnId === submittedTurn.clientTurnId)) {
    ordered.push({ ...submittedTurn, _id: submittedTurn.clientTurnId, role: "learner" });
  }
  const lastPartnerMessage = ordered.findLast((message) => message.role === "partner");
  const isWaiting = pending || partner.isReplying || transcribing || isRecording;
  const replyVisible = submittedTurn && results.some((message) => message.responseTo === submittedTurn.clientTurnId);
  const isReplying = partner.isReplying || pending && !replyVisible;
  const latestMessage = ordered.at(-1);

  useLayoutEffect(() => {
    if (!followLatestMessagesRef.current) return;
    const frame = window.requestAnimationFrame(() => scrollMessagesToLatest());
    return () => window.cancelAnimationFrame(frame);
  }, [latestMessage?._id, latestMessage?.content, isWaiting, status, followLatestMessagesRef, scrollMessagesToLatest]);

  useLayoutEffect(() => {
    const textarea = textareaRef.current;
    if (!textarea) return;
    textarea.style.height = "0px";
    textarea.style.height = `${Math.min(textarea.scrollHeight, 200)}px`;
    textarea.style.overflowY = textarea.scrollHeight > 200 ? "auto" : "hidden";
  }, [draft, template]);

  const replaceDraft = useCallback((text: string, selection?: { start: number; end: number }) => {
    setDraft(text);
    window.setTimeout(() => {
      textareaRef.current?.focus();
      textareaRef.current?.setSelectionRange(selection?.start ?? text.length, selection?.end ?? text.length);
    }, 0);
  }, []);

  function clearTextSelection() {
    clearSelectionHighlight();
    setTextSelection(null);
    window.getSelection()?.removeAllRanges();
  }

  async function toggleRecording() {
    if (isRecording) {
      setTranscribing(true);
      try {
        const blob = await stopRecording();
        if (blob) {
          const text = await transcribe({ base64Audio: await convertBlobToBase64(blob), mimeType: blob.type });
          setDraft((current) => current.trim() ? `${current.trimEnd()} ${text}` : text);
          textareaRef.current?.focus();
        }
      } catch (cause) {
        setError(cause instanceof Error ? cause.message : "Could not transcribe that recording.");
      } finally { setTranscribing(false); }
    } else {
      try { await startRecording(); }
      catch (cause) { setError(cause instanceof Error ? cause.message : "Could not start recording."); }
    }
  }

  async function sendMessage(event: FormEvent) {
    event.preventDefault();
    const content = draft.trim();
    if (!content || isWaiting || sendBlocked) return;
    followLatestMessagesRef.current = true;
    // Retry a saved turn with its original identity rather than sending it twice.
    const clientTurnId = submittedTurn?.failed && submittedTurn.content === content
      ? submittedTurn.clientTurnId : crypto.randomUUID();
    setSubmittedTurn({ clientTurnId, content, createdAt: Date.now(), failed: false });
    setDraft(""); setTemplate(null); setPending(true); setError("");
    playSound("interaction.confirm");
    try {
      await send({ partnerId: partner._id, clientTurnId, content,
        timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone });
      if (!partner.muted) playSound("notification.companion");
    } catch (cause) {
      setSubmittedTurn((current) => current ? { ...current, failed: true } : null);
      setError(cause instanceof Error ? cause.message : "Could not send that message. Try again.");
      setDraft((current) => current.trim() ? current : content);
      playSound("notification.error");
    } finally { setPending(false); }
  }

  return <section className={styles.thread}>
    <header className={styles.topbar}>
      <button type="button" className={styles.iconButton} aria-label="Back to Partners" onClick={onBack}><ArrowLeft size={20} /></button>
      <h1 className={styles.threadTitle}>{partner.name}</h1>
    </header>
    <MessageScrollerProvider autoScroll defaultScrollPosition="end" scrollEdgeThreshold={32}>
      <MessageScroller className={styles.messageArea}>
        <MessageScrollerViewport ref={setMessageViewport} onScroll={handleMessageScroll} className="scrollbar-none" aria-label={`Conversation with ${partner.name}`}>
          <MessageScrollerContent className={`${styles.messageContent} mx-auto min-h-full max-w-3xl gap-5 px-3 pt-4 sm:px-6 before:block before:min-h-0 before:flex-1 before:content-['']`}>
            {status === "CanLoadMore" && <MessageScrollerItem><button type="button" className={styles.loadOlder} onClick={() => loadMore(40)}>Load older messages</button></MessageScrollerItem>}
            {ordered.map((message, index) => {
              const content = message.role === "partner" ? partnerMessageText(message.content) : message.content;
              const day = new Date(message.createdAt).toLocaleDateString(undefined, { year: "numeric", month: "long", day: "numeric" });
              const previous = ordered[index - 1];
              const previousDay = previous && new Date(previous.createdAt).toLocaleDateString(undefined, { year: "numeric", month: "long", day: "numeric" });
              return <MessageScrollerItem key={message.clientTurnId ?? message._id} messageId={message.clientTurnId ?? message._id}>
                {day !== previousDay && <div className={styles.dayLabel}>{day}</div>}
                <div className={`relative flex ${message.role === "learner" ? "justify-end" : "justify-start"}`}>
                  <div className="flex max-w-[90%] flex-col gap-1 sm:max-w-[85%]">
                    <CoachMessageBubble content={content} role={message.role === "learner" ? "user" : "ai"}
                      onSpeak={message.role === "partner" ? (text) => playTTS(text, { languageOverride: LANGUAGES[partner.language].label }) : undefined}
                      onStopSpeak={message.role === "partner" ? stopTTS : undefined}
                      onTranslate={message.role === "partner" ? async (text) => translate({ text }) : undefined}
                      isSpeaking={message.role === "partner" && isTTSPlaying && currentTTSText === content}
                      onTextSelection={setTextSelection}
                      selectionContext={ordered.slice(Math.max(0, index - 1), index + 1).map((item) => `${item.role === "learner" ? "Learner" : partner.name}: ${partnerMessageText(item.content)}`).join("\n")} />
                    <time className={styles.messageTime} dateTime={new Date(message.createdAt).toISOString()}>{new Date(message.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</time>
                  </div>
                </div>
              </MessageScrollerItem>;
            })}
            {isReplying && <MessageScrollerItem messageId="partner-reply-pending">
              <div className="flex justify-start" role="status" aria-label={`${partner.name} is replying`}>
                <CoachMessageBubble content="" role="ai" isLoading />
              </div>
            </MessageScrollerItem>}
          </MessageScrollerContent>
        </MessageScrollerViewport>
        <MessageScrollerButton className="!bottom-4" onClick={() => {
          followLatestMessagesRef.current = true;
          window.requestAnimationFrame(() => scrollMessagesToLatest());
        }} />
      </MessageScroller>
    </MessageScrollerProvider>
    <div className={styles.composerWrap}>
      <div className={styles.conversationPortrait} aria-hidden="true"><PartnerPortrait {...partner} size="medium" /></div>
      {error && <p role="alert" className={styles.error}>{error}</p>}
      <ConversationDockSurface ariaLabel="Partner conversation" className={styles.partnerDock}>
        <AdaptiveProductionDock learningProfileId={partner.learningProfileId} surface="partner" expression="happy"
          conversationContext={lastPartnerMessage?.content} draft={draft} isWaiting={isWaiting} disabled={isWaiting}
          activeTemplate={template} onReplaceDraft={replaceDraft} onActiveTemplateChange={setTemplate}
          onSendBlockedChange={setSendBlocked} />
        <form ref={formRef} className={COMPOSER_EMBEDDED_SURFACE_CLASS} onSubmit={sendMessage}>
          {isRecording && audioStream ? <div className="flex h-[54px] flex-1 items-center self-center px-4"><LiveWaveform audioStream={audioStream}
            onStop={() => void toggleRecording()} onCancel={cancelRecording} duration={duration} /></div>
          : template ? <ProductionTemplateField template={template} draft={draft} inputRef={templateInputRef} disabled={isWaiting}
            onSlotChange={(slot) => setDraft(composeProductionTemplateDraft(template.fixedDraft, slot))}
            onTakeOver={() => { setTemplate(null); setSendBlocked(false); window.setTimeout(() => textareaRef.current?.focus(), 0); }}
            onComplete={() => { setTemplate(null); setSendBlocked(false); window.setTimeout(() => textareaRef.current?.focus(), 0); }}
            onHintsShown={() => {}} onSend={() => formRef.current?.requestSubmit()} />
          : <textarea ref={textareaRef} className={styles.composerTextarea} value={draft} onChange={(event) => setDraft(event.target.value)}
            onKeyDown={(event) => { if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) { event.preventDefault(); event.currentTarget.form?.requestSubmit(); } }}
            rows={1} maxLength={2000} placeholder={`Message ${partner.name}…`} aria-label={`Message ${partner.name}`} />}
          <div className={styles.composerActions}>
            <ComposerLanguageCharacters language={partner.language} onInsert={(character) => {
              const field = template ? templateInputRef.current : textareaRef.current;
              const value = field?.value ?? draft;
              const start = field?.selectionStart ?? value.length;
              const end = field?.selectionEnd ?? start;
              const text = value.slice(0, start) + character + value.slice(end);
              if (template) {
                setDraft(composeProductionTemplateDraft(template.fixedDraft, text));
                window.setTimeout(() => { field?.focus(); field?.setSelectionRange(start + character.length, start + character.length); }, 0);
              } else replaceDraft(text, { start: start + character.length, end: start + character.length });
            }} />
            <Button type="button" size="icon" variant={isRecording ? "default" : "ghost"} className={COMPOSER_MIC_CLASS}
              aria-label={isRecording ? "Stop dictating" : "Dictate a message"} disabled={pending || transcribing} onClick={() => void toggleRecording()}>
              {transcribing ? <Loader2 className="size-5 animate-spin" /> : isRecording ? <Square className="size-4 fill-current" /> : <Mic className="size-5" />}
            </Button>
            <ComposerSendReveal visible={Boolean(draft.trim())}>
              <Button type="submit" size="icon" className={COMPOSER_SEND_CLASS} aria-label="Send message" disabled={isWaiting || sendBlocked}><ArrowUp className="size-6 stroke-[2.5px]" /></Button>
            </ComposerSendReveal>
          </div>
        </form>
      </ConversationDockSurface>
    </div>
    {textSelection && <ReadingSelectionPopover selectedText={textSelection.text} contextSentence={textSelection.context}
      position={textSelection.position} onClose={clearTextSelection} />}

  </section>;
}

export function PartnersExperience({ onExit }: { onExit: () => void }) {
  const reduceMotion = useReducedMotion();
  const { language, learningProfileId, loading: profileLoading, activateLearningProfile } = useLanguage();
  const { playSound } = useSoundEffects();
  const data = useQuery(api.domains.practice_partners.interface.list, learningProfileId ? { learningProfileId } : "skip");
  const create = useAction(api.domains.practice_partners.actions_interface.create);
  const retrySetup = useAction(api.domains.practice_partners.actions_interface.retrySetup);
  const edit = useAction(api.domains.practice_partners.actions_interface.edit);
  const [view, setView] = useState<View>("overview");
  const [selectedPartnerId, setSelectedPartnerId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [setupName, setSetupName] = useState("");
  const partners = data?.partners ?? [];
  const activePartner = partners.find((partner) => partner._id === selectedPartnerId) ?? partners[0];
  const proposal = nextPartnerProposal(language, partners.map((partner) => ({ name: partner.name, language: partner.language })));
  const isCreating = view === "create" || (view === "overview" && partners.length === 0);
  const isEditing = view === "edit" && Boolean(activePartner);
  const pendingPartner = partners.find((partner) => partner.status !== "ready");
  const setupPartner = partners.find((partner) => partner.name === setupName && partner.status === "pending");
  const setupStep = setupPartner?.setupStep === "opening" ? 2 : setupPartner?.setupStep === "generating" ? 1 : 0;

  useEffect(() => {
    if (view !== "thread" || !activePartner || activePartner.learningProfileId === learningProfileId) return;
    void activateLearningProfile(activePartner.learningProfileId)
      .then((profile) => { if (!profile) throw new Error("This Partner's learning profile is unavailable."); })
      .catch((cause) => {
        setError(cause instanceof Error ? cause.message : "Could not switch learning language.");
        setView("overview");
      });
  }, [view, activePartner, learningProfileId, activateLearningProfile]);

  async function createPartner(values: MeetingDraft) {
    if (!learningProfileId) return;
    setError(""); setSetupName(values.name); setView("setup");
    try {
      const id = await create({ learningProfileId, requestId: crypto.randomUUID(),
        timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone, values });
      setSelectedPartnerId(id); setView("thread"); playSound("notification.companion");
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Could not prepare this Partner."); setView("overview"); playSound("notification.error"); }
  }

  async function savePartner(values: MeetingDraft) {
    if (!activePartner) return;
    setError("");
    try { await edit({ partnerId: activePartner._id, values }); setView("thread"); playSound("interaction.confirm"); }
    catch (cause) { setError(cause instanceof Error ? cause.message : "Could not save these changes."); playSound("notification.error"); }
  }

  async function resumeSetup(partnerId: Id<"partners">, name: string) {
    setError(""); setSetupName(name); setView("setup");
    try { await retrySetup({ partnerId }); setSelectedPartnerId(partnerId); setView("thread"); playSound("notification.companion"); }
    catch (cause) { setError(cause instanceof Error ? cause.message : "Could not prepare this Partner."); setView("overview"); playSound("notification.error"); }
  }

  function leaveCurrentView() {
    if (isEditing) setView("overview");
    else if (isCreating && partners.length > 0) setView("overview");
    else if (view === "thread") setView("overview");
    else onExit();
    playSound("navigation.backward");
  }

  if (!PARTNERS_ENABLED) return null;
  const transition = reduceMotion ? { duration: 0 } : { duration: 0.22, ease: MOTION_EASE_OUT };
  return <main className={`${styles.page} ${view === "thread" ? styles.conversationPage : ""}`} data-partners-page=""><div className={styles.shell}>
    {view !== "thread" && <div className={styles.practiceNav}><button type="button" onClick={leaveCurrentView}><ArrowLeft size={18} />{isEditing ? "Back to Partners" : isCreating && partners.length > 0 ? "Back to Partners" : "Back to Home"}</button></div>}
    {error && view !== "thread" && <p role="alert" className={styles.error}>{error}</p>}
    <AnimatePresence mode="wait" initial={false}>
      {!profileLoading && !learningProfileId ? <p className={styles.empty} key="no-profile">Choose a learning language on Home first.</p>
      : data === undefined ? <div className={styles.loading} key="loading"><Loader2 className="animate-spin" /></div>
      : view === "setup" ? <section className={styles.setupPanel} key="setup" aria-live="polite">
          <PartnerPortrait look={setupPartner?.look ?? "sage"} accessory={setupPartner?.accessory ?? "none"} size="medium" />
          <SessionSetupStatus title={`Getting ${setupName} ready`} detail="Your conversation will open when setup finishes."
            steps={[{ id: "saving", label: "Saving your choices" }, { id: "generating", label: "Creating their story" }, { id: "opening", label: "Opening the conversation" }]}
            activeStep={setupStep} />
        </section>
      : isCreating ? <PartnerMeetingFlow key={`${language}:${proposal.name}`} language={language} proposal={proposal}
          availableKinds={data.remainingKinds} onComplete={(values) => void createPartner(values)} />
      : isEditing && activePartner ? <PartnerMeetingFlow key={`edit:${activePartner._id}`} language={activePartner.language}
          proposal={proposal} initialPartner={activePartner} onComplete={(values) => void savePartner(values)} />
      : view === "thread" && activePartner && activePartner.learningProfileId !== learningProfileId ? <div className={styles.loading} key="switching-language"><Loader2 className="animate-spin" /></div>
      : view === "thread" && activePartner && activePartner.status === "ready" ? <PartnerThread key={activePartner._id} partner={activePartner}
          onBack={leaveCurrentView} />
      : <motion.section key="overview" className={`${SURFACE_CARD} ${styles.overview}`} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={transition}>
          <div className={styles.overviewHeading}>
            <h1>Partners</h1>
            {data.unlocked && data.remainingKinds.length > 0 && !pendingPartner && <Button
              variant="outline" className={styles.meetPartnerButton} sound="navigation.forward"
              onClick={() => setView("create")} aria-label="Meet another Partner">
              <Plus size={16} aria-hidden="true" /><span>Meet another Partner</span>
            </Button>}
          </div>
          <div className={styles.partnerList}>{partners.map((partner) => <div key={partner._id} className={styles.partnerRow}>
            <button type="button" className={styles.partnerOpen}
              aria-label={partner.status === "ready" ? `Open conversation with ${partner.name}` : `Finish setting up ${partner.name}`}
              onClick={() => { if (partner.status !== "ready") void resumeSetup(partner._id, partner.name); else { setSelectedPartnerId(partner._id); setView("thread"); } }}>
              <span className={styles.partnerRowPortrait}><PartnerPortrait {...partner} size="small" /></span>
              <span className={styles.partnerRowCopy}>
                <strong>{partner.name}</strong>
                <span className={styles.partnerProperties}>
                  <span className={styles.partnerCategory}>{partner.kind === "buddy" ? "Buddy" : partner.kind === "romantic" ? "Romantic" : "Colleague"}</span>
                  {partner.personality && <span>{partner.personality}</span>}
                  <span>{LANGUAGES[partner.language].label}</span>
                  {partner.status !== "ready" && <span>{partner.status === "failed" ? "Finish setup" : "Setting up…"}</span>}
                </span>
              </span>
              <ChevronRight size={18} aria-hidden="true" />
            </button>
            {partner.status === "ready" && <Button type="button" variant="ghost" className={styles.partnerEdit}
              aria-label={`Edit ${partner.name}`} sound="navigation.forward"
              onClick={() => { setSelectedPartnerId(partner._id); setView("edit"); }}>
              <Pencil size={16} aria-hidden="true" /><span>Edit</span>
            </Button>}
          </div>)}</div>
          {(pendingPartner || !data.unlocked && data.remainingKinds.length > 0) && <div className={styles.previewControls}>
            {pendingPartner ? <p>Finish setting up {pendingPartner.name} to continue.</p>
            : <p>Next Partner unlocks {data.unlockDate ? `on ${new Date(`${data.unlockDate}T12:00:00`).toLocaleDateString()}` : "later"}, after activity on {data.requiredDays} different days. {data.activeDays}/{data.requiredDays} days so far.</p>}
          </div>}
        </motion.section>}
    </AnimatePresence>
  </div></main>;
}
