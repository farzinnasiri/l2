import { useAction, useMutation, useQuery } from 'convex/react';
import { setStringAsync } from 'expo-clipboard';
import { Image } from 'expo-image';
import { useEffect, useEffectEvent, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { Bookmark, BookmarkCheck, Check, Copy, Languages, Sparkles } from 'lucide-react-native';
import { ActivityIndicator, Keyboard, Platform, Pressable, StyleSheet, Text, View, type ViewStyle } from 'react-native';
import Animated, { FadeIn, ZoomIn, useReducedMotion } from 'react-native-reanimated';
import { api } from '@backend/_generated/api';
import type { Id } from '@backend/_generated/dataModel';
import { Button, IconButton, Label, useColors } from '@/components/ui';
import type { PhrasePack } from '@shared/vocabulary/phrase_pack';
import { useInteractionSound } from '@/platform/audio/interaction-sound';
import { ImageViewer } from '@/components/image-viewer';
import { MessageMarkdown, Words, WordTouch } from './message-markdown';
import { L2Face } from '@/platform/sensory/l2-face/l2-face';
import type { CoachMessage, PendingTurn } from './use-coach-conversation';
import { useL2 } from '@/shell/l2-provider';
import { PronunciationButton } from '@/domains/vocabulary/pronunciation-button';
import { ReadingGloss, type ReadingWord } from '@/domains/reading/reading-gloss';
import { WordLookup, type LookupSource } from '@/domains/reading/word-lookup';
import { useSettledWebSelection } from '@/platform/browser/text-selection';
import type { LanguageCode } from '@shared/learning-profile/languages';
import type { TranslatedLine } from '@shared/coaching/reply_lines';
import { readingMarkdownToPlainText } from '@shared/reading/markdown';
import type { ReadingParagraph } from '@shared/reading/model';
import { readingWords } from '@/domains/reading/reader-model';
import { extractSelectionContext } from '@/domains/reading/selection';
import { ChatCardRenderer, type CoachCardActions } from './chat-card-renderer';
import { PlanChangeNote } from '@/domains/learning-plan/plan-change-note';
import { haptic } from '@/platform/haptics';

const phone = Platform.OS !== 'web';

export type CoachSelectionOptions = CoachCardActions & {
  language?: LanguageCode;
  selectionContext?: { speaker: 'Learner' | 'L2'; previous?: string };
  readingLabSessionId?: Id<'readingLabPieces'>;
  readingLabParagraphs?: ReadingParagraph[];
};

export function SelectableCoachText({ text, children, tapWords = true, language, selectionContext, readingLabSessionId, readingLabParagraphs }: {
  text: string; children: ReactNode; tapWords?: boolean;
} & CoachSelectionOptions) {
  const { learningProfileId, profile } = useL2();
  const host = useRef<ComponentRef<typeof View>>(null);
  const [word, setWord] = useState<{ word: ReadingWord; labId?: Id<'readingLabPieces'> } | null>(null);
  const [open, setOpen] = useState(false);
  const [lookingUp, setLookingUp] = useState(false);
  const [touched, setTouched] = useState<{ word?: string } | null>(null);
  const clearHighlight = useRef<(() => void) | null>(null);

  useEffect(() => () => clearHighlight.current?.(), []);

  function source(selected: string, fallbackContext = extractSelectionContext(readingMarkdownToPlainText(text), selected)): LookupSource {
    const sourceSentence = readingLabSessionId && readingLabParagraphs
      ?.flatMap(paragraph => paragraph.sentences)
      .find(sentence => sentence.text.replace(/\s+/g, ' ').toLocaleLowerCase().includes(selected.toLocaleLowerCase()));
    const sourceContext = sourceSentence ? extractSelectionContext(sourceSentence.text, selected) : null;
    const context = sourceContext
      ? sourceContext.length <= 1600 ? sourceContext : selected
      : attributedContext(text, fallbackContext, selectionContext);
    return { context, readingLabSessionId: sourceSentence ? readingLabSessionId : undefined };
  }

  useSettledWebSelection(Boolean(learningProfileId && !word), (range, selection) => {
    const element = host.current;
    if (!(element instanceof HTMLElement) || !element.contains(range.commonAncestorContainer)) return;
    if (!readingWords(selection).length) return;
    const { x, y, width, height } = range.getBoundingClientRect();
    if (typeof Highlight !== 'undefined') {
      const highlight = new Highlight(range.cloneRange());
      CSS.highlights.set('l2-coach-text', highlight);
      clearHighlight.current = () => {
        if (CSS.highlights.get('l2-coach-text') === highlight) CSS.highlights.delete('l2-coach-text');
      };
    }
    window.getSelection()?.removeAllRanges();
    const fallback = extractSelectionContext(element.textContent ?? text, selection);
    const { context, readingLabSessionId: labId } = source(selection, fallback.includes(selection) ? fallback : selection);
    setWord({ word: { sentence: context, wordIndex: 0, exact: { text: selection, context }, anchor: { x, y, width, height, align: 'center', placement: 'above' } }, labId });
    setOpen(true);
  });

  const [touch] = useState(() => {
    const open = (word?: string) => {
      haptic('light');
      Keyboard.dismiss();
      setTouched({ word });
      setLookingUp(true);
    };
    return { open, words: { tap: { open, tap: true }, hold: { open, tap: false } } };
  });

  return <>
    {phone && learningProfileId && text.trim()
      ? <WordTouch value={tapWords ? touch.words.tap : touch.words.hold}>
        <Pressable onPress={Keyboard.dismiss} onLongPress={() => touch.open()} delayLongPress={320}
          accessibilityHint={tapWords ? 'Tap a word to look it up' : 'Hold a word to look it up'}
          accessibilityActions={[{ name: 'longpress', label: 'Look up words' }]} onAccessibilityAction={() => touch.open()}>{children}</Pressable>
      </WordTouch>
      : <View ref={host}>{children}</View>}
    {touched && learningProfileId && <WordLookup key={touched.word} text={text} word={touched.word} open={lookingUp} learningProfileId={learningProfileId}
      language={language ?? profile?.learningLanguage ?? 'it'} source={selected => source(selected)}
      onClose={() => setLookingUp(false)} onClosed={() => setTouched(null)} />}
    {word && learningProfileId && <ReadingGloss word={word.word} open={open} learningProfileId={learningProfileId}
      language={language} readingLabSessionId={word.labId}
      onClose={() => setOpen(false)} onClosed={() => { clearHighlight.current?.(); setWord(null); }} />}
  </>;
}

function attributedContext(text: string, excerpt: string, context?: CoachSelectionOptions['selectionContext']) {
  if (!context) return excerpt.slice(0, 1600);
  const current = `${context.speaker}: ${text}`;
  const both = context.previous ? `${context.previous}\n${current}` : current;
  if (both.length <= 1600) return both;
  const currentExcerpt = `${context.speaker}: ${excerpt.slice(0, 1000)}`;
  return context.previous ? `${context.previous.slice(0, 1599 - currentExcerpt.length)}\n${currentExcerpt}` : currentExcerpt;
}

function ReactionBadge({ reaction, createdAt }: { reaction: string; createdAt: number }) {
  const colors = useColors();
  const reduced = useReducedMotion();
  const [fresh] = useState(() => Date.now() - createdAt < 15_000);
  return <Animated.View entering={fresh && !reduced ? ZoomIn.springify().damping(13).delay(120) : undefined}
    accessible accessibilityLabel={`L2 reacted ${reaction}`}
    style={[styles.reaction, { backgroundColor: colors.card, borderColor: colors.dark ? '#ffffff1a' : '#0000000d' }]}>
    <Text style={styles.reactionGlyph}>{reaction}</Text>
  </Animated.View>;
}

type ChatImage = NonNullable<PendingTurn['previews']>[number];

function ChatPhoto({ image, width, single, open }: {
  image: ChatImage; width: number; single: boolean; open: () => void;
}) {
  const colors = useColors();
  const [failed, setFailed] = useState(false);
  const height = Math.round(width * (single ? 0.75 : 1));
  return <Pressable accessibilityRole="button" accessibilityLabel={failed ? 'Retry loading photo' : `Enlarge ${image.name}`}
    onPress={failed ? () => setFailed(false) : open}
    style={[styles.imageTile, { width, height, backgroundColor: colors.mutedSurface }]}>
    {failed ? <Label color={colors.text}>Retry photo</Label> :
      <Image source={{ uri: image.uri }} alt={image.name} contentFit="cover" style={{ width, height }}
        onError={() => setFailed(true)} />}
  </Pressable>;
}

function ChatPhotos({ images }: { images: readonly ChatImage[] }) {
  const [active, setActive] = useState<ChatImage | null>(null);
  const [width, setWidth] = useState(230);
  const single = images.length === 1;
  return <View style={styles.imageGrid} onLayout={({ nativeEvent }) => setWidth(nativeEvent.layout.width)}>
    {images.map(image => <ChatPhoto key={image.id + image.uri} image={image} single={single}
      width={single ? width : Math.floor((width - 5) / 2)} open={() => setActive(image)} />)}
    {active && <ImageViewer uri={active.uri} alt={active.name} onClose={() => setActive(null)} />}
  </View>;
}

/** One idea a line, with its English right under it. The last line of a reply is the one to answer. */
export function ReplyLines({ lines, translated, mine, ask, compact }: {
  lines: readonly TranslatedLine[]; translated: boolean; mine?: boolean; ask?: boolean; compact?: boolean;
}) {
  const colors = useColors();
  const muted = mine ? colors.onAccent + 'cc' : colors.muted;
  return <View style={translated ? styles.linesTranslated : styles.lines}>
    {lines.map(({ text, translation }, index) => {
      const asking = ask && lines.length > 1 && index === lines.length - 1;
      return <View key={index} style={[styles.linePair, asking && [styles.ask, { backgroundColor: colors.accentSoft }]]}>
        {mine ? <Text style={[styles.text, phone && styles.phoneText, { color: colors.onAccent }]}><Words>{text}</Words></Text>
          : <MessageMarkdown text={text} compact={compact} textStyle={asking && styles.askText} />}
        {translated && !!translation && <Animated.View entering={translationEnter}>
          <MessageMarkdown text={translation} textStyle={[styles.lineTranslation, { color: muted }]} />
        </Animated.View>}
      </View>;
    })}
  </View>;
}

export function TurnBubble({ mine, content, body, images, thinking, failed, hideAvatar, compact, waitingLabel = 'L2 is replying', trailing, reaction, children, ...selection }: {
  mine?: boolean; content?: string; body?: ReactNode; images?: PendingTurn['previews']; thinking?: boolean; failed?: boolean; hideAvatar?: boolean; compact?: boolean; waitingLabel?: string;
  trailing?: ReactNode; reaction?: ReactNode; children?: ReactNode;
} & CoachSelectionOptions) {
  const colors = useColors();
  const reduced = useReducedMotion();
  const plain = phone && !compact;
  const ink = (compact || plain) && mine ? colors.onAccent : colors.text;
  const text = body ?? (content ? mine
    ? <Text selectable={!phone} style={[styles.text, plain && styles.phoneText, compact && styles.compactText, { color: ink }]}><Words>{content}</Words></Text>
    : <MessageMarkdown text={content} compact={compact} /> : null);
  return <View style={[styles.row, mine ? styles.mineRow : styles.replyRow, plain && styles.phoneRow,
    compact && { maxWidth: mine ? '72%' : '78%' }, !!reaction && styles.reactedRow]}>
    {!mine && !hideAvatar && !compact && !plain && <View style={styles.avatar}><L2Face size={29} expression="neutral" doing={thinking ? 'thinking' : undefined} animated={!!thinking} /></View>}
    <View style={[styles.bubble, mine ? styles.mine : styles.reply, {
    backgroundColor: failed ? colors.danger + '14' : colors.dark
      ? `${colors.card}${mine ? 'e6' : ''}` : mine ? '#ffffffe6' : '#ffffff',
    borderColor: failed ? colors.danger + '40' : colors.dark ? '#ffffff1a' : mine ? '#ffffff80' : '#0000000d',
  }, plain && [styles.phoneBubble, mine ? styles.phoneMine : styles.phoneReply, {
    backgroundColor: failed ? colors.danger + '1a' : mine ? colors.accent : colors.text + (colors.dark ? '1f' : '0f'),
  }], compact && [styles.compactBubble, mine ? styles.mine : styles.compactReply, { backgroundColor: mine ? colors.accent : colors.mutedSurface }]]}>
    {!!images?.length && <ChatPhotos images={images} />}
    {trailing ? <View style={styles.trailingRow}>
      {!!content && <View style={styles.trailingText}><SelectableCoachText text={content} tapWords={!mine} {...selection}>{text}</SelectableCoachText></View>}
      {trailing}
    </View> : !!content && <SelectableCoachText text={content} tapWords={!mine} {...selection}>{text}</SelectableCoachText>}
    {thinking && <View accessible accessibilityRole="progressbar" accessibilityLabel={waitingLabel} accessibilityLiveRegion="polite"
      style={[styles.thinking, compact && styles.compactThinking]}>
      {[0, 1, 2].map(index => <Animated.View key={index} style={[styles.dot, { backgroundColor: colors.muted },
        !reduced && { animationName: thinkingPulse, animationDuration: '880ms', animationDelay: `${index * 115}ms`, animationIterationCount: 'infinite' }]} />)}
    </View>}
    {children}
    {reaction}
    </View>
  </View>;
}

type TranslationRequest = { always: boolean; request: number };

export function MessageBubble({ message, ask, hideAvatar, onTranslate, translationRequest, replyAction, onCardLaunch, onCardPrompt, ...selection }: {
  message: CoachMessage; ask?: boolean; hideAvatar?: boolean; replyAction?: ReactNode; translationRequest?: TranslationRequest; onTranslate?: () => void;
} & CoachSelectionOptions) {
  const colors = useColors();
  const { learningProfileId } = useL2();
  const mine = message.role === 'user';
  const translation = useReplyTranslation(message.content, message.lines, onTranslate, translationRequest);
  const ui = message.ui;
  const images = message.images?.map(image => ({ ...image, name: image.fileName, uri: image.url }));
  if (ui?.kind === 'card_v2' && learningProfileId) {
    const previous = selection.selectionContext?.previous;
    return <View style={styles.cardReply}>
      {(!!message.content.trim() || !!images?.length) && <TurnBubble content={message.content} hideAvatar={hideAvatar} images={images} {...selection} />}
      <ChatCardRenderer key={message._id} messageId={message._id} card={ui} learningProfileId={learningProfileId}
        retryPrompt={previous?.startsWith('Learner: ') ? previous.slice('Learner: '.length) : undefined}
        onCardLaunch={onCardLaunch} onCardPrompt={onCardPrompt} />
    </View>;
  }
  if (message.planChange) {
    return <View style={styles.cardReply}>
      <TurnBubble content={message.content} hideAvatar={hideAvatar} images={images} {...selection} />
      <View style={styles.partIndent}><PlanChangeNote change={message.planChange} /></View>
    </View>;
  }
  if (phone && !ui) {
    if (message.content.trim()) return <PhoneBubble replyAction={replyAction} translation={translation} ask={ask} mine={mine} message={message} images={images} {...selection} />;
    return <View style={mine ? styles.phoneMineTurn : styles.phoneTurn}>
      <TurnBubble mine={mine} content={message.content} {...selection} images={images}
        reaction={mine && message.reaction ? <ReactionBadge reaction={message.reaction} createdAt={message.createdAt} /> : undefined} />
    </View>;
  }
  const replyText = !mine && !ui ? message.content.trim() : '';
  const singleParagraph = !!replyText && !replyText.includes('\n') && !translation.open;
  const actions = !!replyText && <CoachReplyActions replyAction={replyAction} translation={translation} inline={singleParagraph} text={message.content}
    language={selection.language} />;
  return <TurnBubble mine={mine} content={message.content} body={mine ? undefined : translation.body(ask)} hideAvatar={hideAvatar} {...selection}
    images={images} trailing={singleParagraph ? actions : undefined}
    reaction={mine && message.reaction ? <ReactionBadge reaction={message.reaction} createdAt={message.createdAt} /> : undefined}>
    {ui?.kind === 'phrase_pack' && <PhrasePackCard messageId={message._id} pack={ui.pack} />}
    {ui?.kind === 'phrase_pack_gathering' && <View style={styles.loading} accessibilityLiveRegion="polite">
      <ActivityIndicator color={colors.accent} size="small" />
      <Label variant="muted">Gathering phrases for {ui.place}…</Label>
    </View>}
    {!singleParagraph && actions}
  </TurnBubble>;
}

export function useReplyTranslation(text: string, supplied?: readonly TranslatedLine[], onTranslate?: () => void, translationRequest?: TranslationRequest) {
  const translate = useAction(api.platform.ai.interface.translateLines);
  const [cached, setCached] = useState<{ text: string; lines: TranslatedLine[] }>();
  const [open, setOpen] = useState(false);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const lines = supplied ?? (cached?.text === text ? cached.lines : undefined);
  const available = supplied ? supplied.some(line => line.translation) : !!text.trim() && text.length <= 4000;

  async function toggle() {
    if (busy) return;
    if (open && !failed) { setOpen(false); return; }
    setOpen(true);
    setFailed(false);
    if (lines) { onTranslate?.(); return; }
    setBusy(true);
    try {
      setCached({ text, lines: await translate({ text }) });
      onTranslate?.();
    } catch { setFailed(true); }
    finally { setBusy(false); }
  }

  const showTranslation = useEffectEvent(() => {
    if ((!open || failed) && available) void toggle();
  });
  const always = translationRequest?.always;
  const request = translationRequest?.request;
  useEffect(() => {
    if (always || request) showTranslation();
  }, [always, request]);

  const translated = open && !busy && !failed;
  return { open, busy, failed, available, toggle,
    body: (ask?: boolean, mine?: boolean) => lines && (supplied || translated)
      ? <ReplyLines lines={lines} translated={translated} ask={ask} mine={mine} /> : undefined };
}

type ReplyTranslation = ReturnType<typeof useReplyTranslation>;

function TranslationFailed({ state, color }: { state: ReplyTranslation; color?: string }) {
  const colors = useColors();
  return state.failed && !state.busy ? <Text accessibilityLiveRegion="polite" style={[styles.lineTranslation, { color: color ?? colors.danger }]}>
    Couldn’t translate this. Tap Translate to try again.
  </Text> : null;
}

export function TranslateButton({ state }: { state: ReplyTranslation }) {
  const colors = useColors();
  const { open, busy, failed, toggle } = state;
  return <Pressable accessibilityRole="button"
    accessibilityLabel={busy ? 'Translating…' : failed ? 'Retry translation' : open ? 'Hide translation' : 'Translate'}
    accessibilityState={{ expanded: open, busy, disabled: busy }}
    disabled={busy} onPress={() => void toggle()} hitSlop={6}
    style={({ pressed }) => [styles.translateTarget, { backgroundColor: pressed ? colors.mutedSurface : 'transparent' }]}>
    {busy ? <ActivityIndicator size="small" color={colors.accent} />
      : <Languages size={16} color={open ? colors.accent : colors.muted} />}
  </Pressable>;
}

export function PhoneBubble({ mine, message, images, translation, ask, replyAction, ...selection }: {
  translation: ReplyTranslation; ask?: boolean; replyAction?: ReactNode;
  mine: boolean; message: Pick<CoachMessage, 'content'> & Partial<Pick<CoachMessage, 'reaction' | 'createdAt'>>; images?: PendingTurn['previews'];
} & CoachSelectionOptions) {
  const colors = useColors();
  const { profile } = useL2();
  return <View style={mine ? styles.phoneMineTurn : styles.phoneTurn}>
    <TurnBubble mine={mine} content={message.content} body={translation.body(ask, mine)} images={images} {...selection}
      reaction={mine && message.reaction && message.createdAt !== undefined ? <ReactionBadge reaction={message.reaction} createdAt={message.createdAt} /> : undefined}>
      <TranslationFailed state={translation} color={mine ? colors.onAccent : undefined} />
    </TurnBubble>
    <View style={[styles.phoneTools, mine && styles.phoneToolsMine]}>
      {profile && <PronunciationButton text={message.content} language={selection.language ?? profile.learningLanguage}
        label="Listen" compact quiet />}
      {translation.available && <TranslateButton state={translation} />}
      <CopyButton text={message.content} />
      {replyAction}
    </View>
  </View>;
}

function CopyButton({ text }: { text: string }) {
  const colors = useColors();
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 1400);
    return () => clearTimeout(timer);
  }, [copied]);
  return <Pressable accessibilityRole="button" accessibilityLabel={copied ? 'Copied' : 'Copy'} hitSlop={6}
    onPress={() => {
      void setStringAsync(readingMarkdownToPlainText(text));
      haptic('success');
      setCopied(true);
    }}
    style={({ pressed }) => [styles.translateTarget, { backgroundColor: pressed ? colors.mutedSurface : 'transparent' }]}>
    {copied ? <Check size={16} color={colors.accent} /> : <Copy size={16} color={colors.muted} />}
  </Pressable>;
}

export function CoachReplyActions({ text, replyAction, translation, speedControls, onExplain, language, inline = false }: {
  inline?: boolean; replyAction?: ReactNode;
  text: string; translation?: ReplyTranslation; language?: LanguageCode; speedControls?: boolean; onExplain?: () => void;
}) {
  const colors = useColors();
  const { profile } = useL2();
  return <>
    {translation && <TranslationFailed state={translation} />}
    {Platform.OS === 'web' && <style href="l2-coach-reply-actions" precedence="default">{replyActionsWebCss}</style>}
    <View {...(Platform.OS === 'web' ? { dataSet: { coachReplyActions: '' } } : {})} style={[styles.tools, inline && styles.toolsInline, Platform.OS === 'web' && {
      '--reply-action-accent': colors.accent, '--reply-action-focus': colors.focus + '99',
    } as ViewStyle]}>
      {profile && <PronunciationButton text={text} language={language ?? profile.learningLanguage}
        label="Listen" compact quiet speedControls={speedControls} />}
      {translation?.available && <TranslateButton state={translation} />}
      {replyAction}
      {onExplain && <Pressable accessibilityRole="button" accessibilityLabel="Explain with L2" onPress={onExplain} hitSlop={6}
        style={({ pressed }) => [styles.translateTarget, styles.explainTarget, { backgroundColor: pressed ? colors.mutedSurface : 'transparent' }]}>
        <Sparkles size={16} color={colors.muted} />
      </Pressable>}
    </View>
  </>;
}

function PhrasePackCard({ messageId, pack }: { messageId: Id<'chatMessages'>; pack: PhrasePack }) {
  const colors = useColors();
  const saved = useQuery(api.domains.coaching.interface.phrasePackSaveState, { messageId });
  const save = useMutation(api.domains.coaching.interface.savePhrasePack);
  const play = useInteractionSound();
  const locked = useRef(false);
  const [saving, setSaving] = useState(false);
  const [acknowledged, setAcknowledged] = useState<string[]>([]);
  const [error, setError] = useState(false);
  useEffect(() => {
    if (saved && acknowledged.some(term => saved.includes(term))) {
      setAcknowledged(acknowledged.filter(term => !saved.includes(term)));
    }
  }, [acknowledged, saved]);
  const isSaved = (term: string) => Boolean(saved?.includes(term) || acknowledged.includes(term));
  const allSaved = pack.phrases.every(phrase => isSaved(phrase.term));

  async function saveTerms(terms: string[]) {
    if (locked.current || !terms.length) return;
    locked.current = true;
    setSaving(true);
    setError(false);
    try {
      await save({ messageId, terms });
      setAcknowledged(current => [...current, ...terms]);
      play('interaction.confirm');
    } catch { setError(true); }
    finally { locked.current = false; setSaving(false); }
  }

  return (
    <View style={styles.pack}>
      <Label variant="heading">{pack.label}</Label>
      {pack.phrases.map((phrase, index) => (
        <View key={`${phrase.term}-${index}`} style={styles.phrase}>
          <View style={styles.phraseCopy}>
            <Label>{phrase.term}</Label>
            <Label variant="muted">{phrase.translation}</Label>
          </View>
          <IconButton icon={isSaved(phrase.term) ? BookmarkCheck : Bookmark}
            label={isSaved(phrase.term) ? `Saved ${phrase.term}` : `Save ${phrase.term} to Library`}
            selected={isSaved(phrase.term)} disabled={saving || isSaved(phrase.term) || saved === undefined}
            onPress={() => void saveTerms([phrase.term])} />
        </View>
      ))}
      {error && <Label color={colors.danger}>Couldn’t save these phrases.</Label>}
      <Button label={saving ? 'Saving…' : allSaved ? 'Saved to Library' : 'Save all to Library'} variant="secondary"
        disabled={saving || allSaved || saved === undefined} onPress={() => void saveTerms(pack.phrases.map(phrase => phrase.term).filter(term => !isSaved(term)))} />
    </View>
  );
}

const translationEnter = FadeIn.duration(180);

const thinkingPulse = {
  '0%, 58%, 100%': { opacity: 0.45, transform: [{ translateY: 0 }] },
  '28%': { opacity: 0.75, transform: [{ translateY: -3 }] },
};

const replyActionsWebCss = `
  [data-coach-reply-actions] [role="button"] svg { transition: stroke 180ms ease-out; }
  @media (hover: hover) {
    [data-coach-reply-actions] [role="button"]:hover:not([aria-disabled="true"]) > svg {
      stroke: var(--reply-action-accent);
    }
  }
  [data-coach-reply-actions] [role="button"]:focus-visible {
    border-radius: 16px;
    outline: 2px solid var(--reply-action-focus);
    outline-offset: -2px;
  }
  @media (prefers-reduced-motion: reduce) {
    [data-coach-reply-actions] [role="button"] svg { transition: none; }
  }
`;

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, maxWidth: '85%' },
  cardReply: { gap: 8, width: '100%' },
  partIndent: { paddingLeft: 37 },
  reactedRow: { marginBottom: 12 },
  reaction: { position: 'absolute', left: -10, bottom: -14, minWidth: 28, height: 28, borderRadius: 14, borderWidth: 1,
    alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4, boxShadow: '0 1px 3px #11182714' },
  reactionGlyph: { fontSize: 15, lineHeight: 19 },
  mineRow: { alignSelf: 'flex-end' },
  replyRow: { alignSelf: 'flex-start' },
  avatar: { paddingTop: 3 },
  bubble: { flexShrink: 1, minWidth: 0, borderRadius: 24, borderWidth: 1, paddingHorizontal: 20, paddingVertical: 16, boxShadow: '0 1px 3px #11182712' },
  mine: { borderBottomRightRadius: 4 },
  reply: { borderTopLeftRadius: 4 },
  text: { fontFamily: 'Inter-Regular', fontSize: 15, lineHeight: 24.375 },
  phoneRow: { maxWidth: '80%' },
  phoneTurn: { width: '100%', alignItems: 'flex-start', gap: 2 },
  phoneMineTurn: { width: '100%', alignItems: 'flex-end' },
  phoneBubble: { borderWidth: 0, borderRadius: 20, paddingHorizontal: 14, paddingVertical: 8, boxShadow: 'none' },
  phoneMine: { borderBottomRightRadius: 6 },
  phoneReply: { borderTopLeftRadius: 20, borderBottomLeftRadius: 6 },
  phoneText: { fontSize: 17, lineHeight: 23 },
  lines: { gap: 8 },
  linesTranslated: { gap: 12 },
  linePair: { gap: 2 },
  lineTranslation: { fontFamily: 'Inter-Regular', fontSize: phone ? 15 : 14, lineHeight: phone ? 21 : 20 },
  ask: { marginTop: 2, marginHorizontal: -6, marginBottom: -1, paddingHorizontal: 10, paddingVertical: 8, borderRadius: 14 },
  askText: { fontFamily: 'Inter-SemiBold' },
  phoneTools: { flexDirection: 'row', alignItems: 'center', gap: 2, marginLeft: 2 },
  phoneToolsMine: { alignSelf: 'flex-end', marginLeft: 0, marginRight: 2 },
  compactBubble: { borderWidth: 0, borderRadius: 16, paddingHorizontal: 14, paddingVertical: 10, boxShadow: 'none' },
  compactReply: { borderTopLeftRadius: 16, borderBottomLeftRadius: 4 },
  compactText: { fontSize: 14, lineHeight: 20 },
  imageGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 5, width: 230, maxWidth: '100%', marginBottom: 8 },
  imageTile: { overflow: 'hidden', borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  loading: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 6 },
  trailingRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 8, rowGap: 4 },
  trailingText: { flexShrink: 1, minWidth: 0 },
  tools: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', marginLeft: -6, marginTop: 6, marginBottom: -6, gap: 4 },
  toolsInline: { marginTop: 0, marginBottom: 0 },
  explainTarget: { marginLeft: 'auto' },
  translateTarget: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  thinking: { minHeight: 26, flexDirection: 'row', alignItems: 'center', gap: 4 },
  compactThinking: { minHeight: 20 },
  dot: { height: 5, width: 5, borderRadius: 3, opacity: 0.62 },
  pack: { gap: 8, paddingTop: 8 },
  phrase: { flexDirection: 'row', alignItems: 'center' },
  phraseCopy: { flex: 1, minWidth: 0 },
});
