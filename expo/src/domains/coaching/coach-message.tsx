import { useAction, useMutation, useQuery } from 'convex/react';
import { setStringAsync } from 'expo-clipboard';
import { Image } from 'expo-image';
import { useEffect, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { Bookmark, BookmarkCheck, Languages, Sparkles } from 'lucide-react-native';
import { ActionSheetIOS, ActivityIndicator, Alert, Keyboard, Platform, Pressable, StyleSheet, Text, View, type ViewStyle } from 'react-native';
import Animated, { FadeIn, ZoomIn, useReducedMotion } from 'react-native-reanimated';
import { api } from '@backend/_generated/api';
import type { Id } from '@backend/_generated/dataModel';
import { Button, IconButton, Label, useColors } from '@/components/ui';
import type { PhrasePack } from '@shared/vocabulary/phrase_pack';
import { useInteractionSound } from '@/platform/audio/interaction-sound';
import { Sheet } from '@/components/sheet';
import { MessageMarkdown } from './message-markdown';
import { CoachFace } from './coach-face';
import type { CoachMessage, PendingTurn } from './use-coach-conversation';
import { useL2 } from '@/shell/l2-provider';
import { PronunciationButton } from '@/domains/vocabulary/pronunciation-button';
import { ReadingGloss, type ReadingWord } from '@/domains/reading/reading-gloss';
import { readableSelection, useSettledWebSelection } from '@/platform/browser/text-selection';
import type { LanguageCode } from '@shared/learning-profile/languages';
import { readingMarkdownToPlainText } from '@shared/reading/markdown';
import type { ReadingParagraph } from '@shared/reading/model';
import { readingWords } from '@/domains/reading/reader-model';
import { extractSelectionContext } from '@/domains/reading/selection';
import { ChatCardRenderer, type CoachCardActions } from './chat-card-renderer';
import { PlanChangeNote } from '@/domains/learning-plan/plan-change-note';
import { haptic } from '@/platform/haptics';

/** On a phone, Chat reads like Messages: plain bubbles, no avatars, long press for more. */
const phone = Platform.OS !== 'web';

export type CoachSelectionOptions = CoachCardActions & {
  language?: LanguageCode;
  selectionContext?: { speaker: 'Learner' | 'L2'; previous?: string };
  readingLabSessionId?: Id<'readingLabPieces'>;
  readingLabParagraphs?: ReadingParagraph[];
};

/** Extra choices a bubble adds to the long-press menu on a phone, before Look up words and Copy. */
export type BubbleMenuItem = { title: string; run: () => void };

export function SelectableCoachText({ text, children, language, selectionContext, readingLabSessionId, readingLabParagraphs, menu = [] }: {
  text: string; children: ReactNode; menu?: BubbleMenuItem[];
} & CoachSelectionOptions) {
  const colors = useColors();
  const { learningProfileId } = useL2();
  const host = useRef<ComponentRef<typeof View>>(null);
  const [word, setWord] = useState<{ word: ReadingWord; labId?: Id<'readingLabPieces'> } | null>(null);
  const [open, setOpen] = useState(false);
  const [selecting, setSelecting] = useState(false);
  const [selectorMounted, setSelectorMounted] = useState(false);
  const nextSelection = useRef<string | null>(null);
  const clearHighlight = useRef<(() => void) | null>(null);

  useEffect(() => () => clearHighlight.current?.(), []);

  function show(selected: string, fallbackContext: string, anchor?: ReadingWord['anchor']) {
    if (!readingWords(selected).length) return;
    const sourceSentence = readingLabSessionId && readingLabParagraphs
      ?.flatMap(paragraph => paragraph.sentences)
      .find(sentence => sentence.text.replace(/\s+/g, ' ').toLocaleLowerCase().includes(selected.toLocaleLowerCase()));
    const sourceContext = sourceSentence ? extractSelectionContext(sourceSentence.text, selected) : null;
    const context = sourceContext
      ? sourceContext.length <= 1600 ? sourceContext : selected
      : attributedContext(text, fallbackContext, selectionContext);
    setWord({
      word: { sentence: context, wordIndex: 0, exact: { text: selected, context }, anchor },
      labId: sourceSentence ? readingLabSessionId : undefined,
    });
    setOpen(true);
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
    const context = extractSelectionContext(element.textContent ?? text, selection);
    show(selection, context.includes(selection) ? context : selection, { x, y, width, height, align: 'center', placement: 'above' });
  });

  function beginSelection() {
    setSelectorMounted(true);
    setSelecting(true);
  }

  // The system action sheet, not a SwiftUI context menu: a SwiftUI host around each bubble sized the bubbles wrongly.
  function openMenu() {
    haptic('light');
    const items: BubbleMenuItem[] = [...menu, { title: 'Look up words', run: beginSelection },
      { title: 'Copy', run: () => void setStringAsync(readingMarkdownToPlainText(text)) }];
    if (Platform.OS === 'ios') {
      ActionSheetIOS.showActionSheetWithOptions({
        options: [...items.map(item => item.title), 'Cancel'], cancelButtonIndex: items.length,
        userInterfaceStyle: colors.dark ? 'dark' : 'light',
      }, index => items[index]?.run());
    } else {
      Alert.alert('', undefined, [...items.map(item => ({ text: item.title, onPress: item.run })), { text: 'Cancel', style: 'cancel' }]);
    }
  }

  return <>
    {phone && learningProfileId && text.trim()
      ? <Pressable onPress={Keyboard.dismiss} onLongPress={openMenu} delayLongPress={320} accessibilityHint="Long press for more"
        accessibilityActions={[{ name: 'longpress', label: 'More' }]} onAccessibilityAction={openMenu}>{children}</Pressable>
      : <View ref={host}>{children}</View>}
    {selectorMounted && <CoachPhraseSelector text={text} open={selecting} onClose={() => setSelecting(false)}
      onSelect={text => { nextSelection.current = text; setSelecting(false); }}
      onClosed={() => {
        const selected = nextSelection.current;
        nextSelection.current = null;
        setSelectorMounted(false);
        if (selected) show(selected, extractSelectionContext(readingMarkdownToPlainText(text), selected));
      }} />}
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

function CoachPhraseSelector({ text, open, onClose, onClosed, onSelect }: {
  text: string; open: boolean; onClose: () => void; onClosed: () => void; onSelect: (selected: string) => void;
}) {
  const colors = useColors();
  const plain = readingMarkdownToPlainText(text);
  const words = readingWords(plain);
  const [anchor, setAnchor] = useState<number>();
  const [end, setEnd] = useState<number>();
  const first = anchor === undefined ? -1 : Math.min(anchor, end ?? anchor);
  const last = anchor === undefined ? -1 : Math.max(anchor, end ?? anchor);
  const selected = first >= 0 ? readableSelection(plain.slice(words[first].start, words[last].end)) : '';
  return <Sheet open={open} title="Select words" variant="adaptive" onClose={onClose} onClosed={onClosed}
    footer={<Button label={selected ? `Use “${selected.length > 42 ? selected.slice(0, 42) + '…' : selected}”` : 'Use selection'}
      disabled={!selected} onPress={() => onSelect(selected)} />}>
    <Label variant="muted">{first >= 0 && !selected ? 'Choose a shorter phrase.' : 'Tap a word, then tap another to select a phrase.'}</Label>
    <Text style={[styles.text, { color: colors.text }]}>
      {words.map(({ start, end: wordEnd }, index) => <Text key={start}>
        {plain.slice(index === 0 ? 0 : words[index - 1].end, start)}
        <Text accessibilityRole="button" accessibilityState={{ selected: index >= first && index <= last }}
          onPress={() => {
            if (anchor === undefined || end !== undefined) { setAnchor(index); setEnd(undefined); }
            else setEnd(index);
          }} style={index >= first && index <= last ? { backgroundColor: colors.accentSoft, color: colors.accent } : undefined}>
          {plain.slice(start, wordEnd)}
        </Text>
      </Text>)}
      {plain.slice(words.at(-1)?.end ?? 0)}
    </Text>
  </Sheet>;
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

export function TurnBubble({ mine, content, images, thinking, failed, hideAvatar, compact, waitingLabel = 'L2 is replying', trailing, reaction, menu, children, ...selection }: {
  mine?: boolean; content?: string; images?: PendingTurn['previews']; thinking?: boolean; failed?: boolean; hideAvatar?: boolean; compact?: boolean; waitingLabel?: string;
  trailing?: ReactNode; reaction?: ReactNode; menu?: BubbleMenuItem[]; children?: ReactNode;
} & CoachSelectionOptions) {
  const colors = useColors();
  const reduced = useReducedMotion();
  const [activeImage, setActiveImage] = useState<NonNullable<PendingTurn['previews']>[number] | null>(null);
  const plain = phone && !compact;
  const ink = (compact || plain) && mine ? colors.onAccent : colors.text;
  const text = content ? mine
    ? <Text selectable={!phone} style={[styles.text, plain && styles.phoneText, compact && styles.compactText, { color: ink }]}>{content}</Text>
    : <MessageMarkdown text={content} compact={compact} /> : null;
  return <View style={[styles.row, mine ? styles.mineRow : styles.replyRow, plain && styles.phoneRow,
    compact && { maxWidth: mine ? '72%' : '78%' }, !!reaction && styles.reactedRow]}>
    {!mine && !hideAvatar && !compact && !plain && <View style={styles.avatar}><CoachFace size={29} expression={thinking ? 'thinking' : 'neutral'} animated={false} /></View>}
    <View style={[styles.bubble, mine ? styles.mine : styles.reply, {
    backgroundColor: failed ? colors.danger + '14' : colors.dark
      ? `${colors.card}${mine ? 'e6' : ''}` : mine ? '#ffffffe6' : '#ffffff',
    borderColor: failed ? colors.danger + '40' : colors.dark ? '#ffffff1a' : mine ? '#ffffff80' : '#0000000d',
  }, plain && [styles.phoneBubble, mine ? styles.phoneMine : styles.phoneReply, {
    backgroundColor: failed ? colors.danger + '1a' : mine ? colors.accent : colors.text + (colors.dark ? '1f' : '0f'),
  }], compact && [styles.compactBubble, mine ? styles.mine : styles.compactReply, { backgroundColor: mine ? colors.accent : colors.mutedSurface }]]}>
    {!!images?.length && <View style={styles.imageGrid}>
      {images.map(image => <Pressable key={image.id} accessibilityRole="button" accessibilityLabel={`Enlarge ${image.name}`}
        onPress={() => setActiveImage(image)} style={[styles.imageTile, { width: images.length === 1 ? '100%' : '48%',
          aspectRatio: images.length === 1 ? 4 / 3 : 1, backgroundColor: colors.mutedSurface }]}>
        <Image source={image.uri} alt={image.name} contentFit="cover" style={StyleSheet.absoluteFill} />
      </Pressable>)}
    </View>}
    {activeImage && <Sheet open title={activeImage.name} variant="dialog" onClose={() => setActiveImage(null)}>
      <Image source={activeImage.uri} alt={activeImage.name} contentFit="contain" style={styles.fullImage} />
    </Sheet>}
    {trailing ? <View style={styles.trailingRow}>
      {!!content && <View style={styles.trailingText}><SelectableCoachText text={content} menu={menu} {...selection}>{text}</SelectableCoachText></View>}
      {trailing}
    </View> : !!content && <SelectableCoachText text={content} menu={menu} {...selection}>{text}</SelectableCoachText>}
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

export function MessageBubble({ message, hideAvatar, onTranslate, onCardLaunch, onCardPrompt, ...selection }: {
  message: CoachMessage; hideAvatar?: boolean; onTranslate?: () => void;
} & CoachSelectionOptions) {
  const colors = useColors();
  const { learningProfileId } = useL2();
  const mine = message.role === 'user';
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
    if (!mine && message.content.trim()) return <PhoneReply message={message} images={images} onTranslate={onTranslate} {...selection} />;
    return <View style={mine ? styles.phoneMineTurn : styles.phoneTurn}>
      <TurnBubble mine={mine} content={message.content} {...selection} images={images}
        reaction={mine && message.reaction ? <ReactionBadge reaction={message.reaction} createdAt={message.createdAt} /> : undefined} />
    </View>;
  }
  const replyText = !mine && !ui ? message.content.trim() : '';
  const singleParagraph = !!replyText && !replyText.includes('\n');
  const actions = !!replyText && <CoachReplyActions inline={singleParagraph} text={message.content}
    language={selection.language} allowTranslate onTranslate={onTranslate} />;
  return <TurnBubble mine={mine} content={message.content} hideAvatar={hideAvatar} {...selection}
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

function useReplyTranslation(text: string, supplied?: string, onTranslate?: () => void) {
  const translate = useAction(api.platform.ai.interface.translateCoachText);
  const [cached, setCached] = useState<{ text: string; translation: string }>();
  const [open, setOpen] = useState(false);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const translation = supplied || (cached?.text === text ? cached.translation : undefined);

  async function toggle() {
    if (busy) return;
    if (open && !failed) { setOpen(false); return; }
    setOpen(true);
    setFailed(false);
    if (translation) { onTranslate?.(); return; }
    setBusy(true);
    try {
      setCached({ text, translation: await translate({ text }) });
      onTranslate?.();
    } catch { setFailed(true); }
    finally { setBusy(false); }
  }

  const message = failed ? 'Couldn’t translate this. Tap Translate to try again.' : translation;
  return { open, busy, failed, toggle, shown: open && !busy && message ? message : undefined };
}

type ReplyTranslation = ReturnType<typeof useReplyTranslation>;

function TranslateButton({ state }: { state: ReplyTranslation }) {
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

/**
 * One L2 bubble on a phone, with its own Listen and Translate underneath. Its translation opens inside the bubble,
 * under its own words, so each bubble translates on its own.
 */
function PhoneReply({ message, images, onTranslate, ...selection }: {
  message: CoachMessage; images?: PendingTurn['previews']; onTranslate?: () => void;
} & CoachSelectionOptions) {
  const colors = useColors();
  const { profile } = useL2();
  const translation = useReplyTranslation(message.content, undefined, onTranslate);
  const canTranslate = message.content.length <= 4000;
  return <View style={styles.phoneTurn}>
    <TurnBubble content={message.content} images={images} {...selection}
      menu={canTranslate ? [{ title: translation.open && !translation.failed ? 'Hide translation' : 'Translate', run: () => void translation.toggle() }] : undefined}>
      {!!translation.shown && <Animated.View entering={translationEnter}>
        <Text selectable accessibilityLiveRegion="polite" style={[styles.phoneTranslation, {
          color: translation.failed ? colors.danger : colors.muted, borderTopColor: colors.text + '1a',
        }]}>{translation.shown}</Text>
      </Animated.View>}
    </TurnBubble>
    <View style={styles.phoneTools}>
      {profile && <PronunciationButton text={message.content} language={selection.language ?? profile.learningLanguage}
        label="Listen" compact quiet />}
      {canTranslate && <TranslateButton state={translation} />}
    </View>
  </View>;
}

export function CoachReplyActions({ text, translation: supplied, allowTranslate = false, onTranslate, speedControls, onExplain, language, inline = false }: {
  inline?: boolean;
  text: string; translation?: string; language?: LanguageCode; allowTranslate?: boolean; onTranslate?: () => void; speedControls?: boolean; onExplain?: () => void;
}) {
  const colors = useColors();
  const { profile } = useL2();
  const translation = useReplyTranslation(text, supplied, onTranslate);
  const canTranslate = !!supplied || (allowTranslate && text.length <= 4000);

  return <>
    {!!translation.shown && <Text selectable accessibilityLiveRegion="polite"
      style={[styles.translation, { color: translation.failed ? colors.danger : colors.muted }]}>
      {translation.shown}
    </Text>}
    {Platform.OS === 'web' && <style href="l2-coach-reply-actions" precedence="default">{replyActionsWebCss}</style>}
    <View {...(Platform.OS === 'web' ? { dataSet: { coachReplyActions: '' } } : {})} style={[styles.tools, inline && styles.toolsInline, Platform.OS === 'web' && {
      '--reply-action-accent': colors.accent, '--reply-action-focus': colors.focus + '99',
    } as ViewStyle]}>
      {profile && <PronunciationButton text={text} language={language ?? profile.learningLanguage}
        label="Listen" compact quiet speedControls={speedControls} />}
      {canTranslate && <TranslateButton state={translation} />}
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
  phoneTranslation: { fontFamily: 'Inter-Regular', fontSize: 15, lineHeight: 21, marginTop: 6, paddingTop: 6, borderTopWidth: StyleSheet.hairlineWidth },
  phoneTools: { flexDirection: 'row', alignItems: 'center', gap: 2, marginLeft: 2 },
  compactBubble: { borderWidth: 0, borderRadius: 16, paddingHorizontal: 14, paddingVertical: 10, boxShadow: 'none' },
  compactReply: { borderTopLeftRadius: 16, borderBottomLeftRadius: 4 },
  compactText: { fontSize: 14, lineHeight: 20 },
  imageGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 5, width: 230, maxWidth: '100%', marginBottom: 8 },
  imageTile: { overflow: 'hidden', borderRadius: 12 },
  fullImage: { width: '100%', height: 420, maxHeight: '100%' },
  loading: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 6 },
  translation: { paddingTop: 5, fontSize: 14, lineHeight: 20, width: 0, minWidth: '100%' },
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
