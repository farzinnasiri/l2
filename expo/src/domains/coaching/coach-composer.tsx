import { ArrowBigUp, ArrowUp, AudioLines, Check, Keyboard, Lightbulb, Maximize2, Plus, X } from 'lucide-react-native';
import { useEffect, useEffectEvent, useImperativeHandle, useId, useRef, useState, type ComponentRef, type ReactNode, type Ref } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View, useWindowDimensions, type TextStyle, type ViewStyle } from 'react-native';
import Animated, { FadeIn, FadeOut, ReduceMotion, useReducedMotion } from 'react-native-reanimated';
import { IconButton, Label, useColors } from '@/components/ui';
import type { ActionMenuItem } from '@/components/action-menu';
import type { SheetAnchor } from '@/components/sheet';
import { SPECIAL_CHARACTERS } from '@/domains/learning-profile/language-characters';
import type { LanguageCode } from '@shared/learning-profile/languages';
import { homeComposerHints } from '@shared/coaching/composer_hints';
import { useComposerTypewriter } from '@/domains/coaching/use-composer-typewriter';
import { motionTiming } from '@/theme/motion';
import { useInteractionSound } from '@/platform/audio/interaction-sound';
import { CoachDictation } from './coach-dictation';
import { ExpandedDraft, LINES_BEFORE_EXPANDING } from './expanded-draft';
import { MAX_COACH_ATTACHMENTS } from './coach-attachments';
import { composeProductionTemplateDraft } from '@shared/coaching/production_assistance';
import { insertIntoDraft } from './reply-draft';
import { MAX_MESSAGE_LENGTH } from './use-coach-conversation';
import { PHONE_COMPOSER_HEIGHT, PhoneComposerRow, PhoneSend, phoneComposerText } from './phone-composer';

export type DraftSelection = { start: number; end: number };

export type ComposerHandle = {
  selection: () => DraftSelection;
  restore: (value: string, selection: DraftSelection) => void;
  insertAfterCursor: (text: string, options?: { reserve?: number; focus?: boolean; selection?: DraftSelection }) => string | false;
  replace: (text: string) => void;
  focus: () => void;
  isFocused: () => boolean;
};

export type ComposerTemplate = {
  fixed: string;
  prompt: string;
  instruction: string;
  hints: readonly string[];
};

type Props = {
  ref?: Ref<ComposerHandle>;
  embedded?: boolean;
  compactSurface?: boolean;
  hideDictation?: boolean;
  maxLength?: number;
  autoFocus?: boolean;
  onDictatingChange?: (active: boolean) => void;
  onComposingChange?: (active: boolean) => void;
  template?: ComposerTemplate | null;
  onHintRevealed?: () => void;
  onTemplateChange?: (template: ComposerTemplate | null) => void;
  value: string;
  onChange: (content: string) => void;
  onSend?: () => void;
  readOnly?: boolean;
  disabled: boolean;
  placeholder?: string;
  accessibilityLabel?: string;
  attach?: (anchor?: SheetAnchor) => void;
  attachMenu?: { items: ActionMenuItem[]; onSelect: (id: string) => void };
  stacked?: boolean;
  language?: LanguageCode;
  homeLanguage?: LanguageCode;
  speak?: () => void;
  attachments?: ReactNode;
  hasAttachments?: boolean;
  onDropImages?: (files: File[]) => void;
};

export function CoachComposer({ value, onChange, onSend, disabled, readOnly, attach, attachMenu, attachments,
  ref, embedded, compactSurface, hideDictation, autoFocus, maxLength = MAX_MESSAGE_LENGTH, onDictatingChange, onComposingChange, template, onTemplateChange, onHintRevealed, onDropImages, hasAttachments = false,
  placeholder = 'Chat with L2…', accessibilityLabel = 'Message to L2', stacked = false, language, homeLanguage, speak }: Props) {
  const colors = useColors();
  const { width } = useWindowDimensions();
  const desktopHome = Platform.OS === 'web' && !!homeLanguage && !stacked;
  const standaloneHome = desktopHome && !embedded;
  const wideEmbedded = !!embedded && !stacked && Platform.OS === 'web';
  // On a phone the composer is one row, as in Messages: + beside a pill that holds the text, the mic and Send.
  const phone = Platform.OS !== 'web';
  const play = useInteractionSound();
  const surface = useRef<ComponentRef<typeof View>>(null);
  const attachTrigger = useRef<ComponentRef<typeof Pressable>>(null);
  const keyboardTrigger = useRef<ComponentRef<typeof Pressable>>(null);
  const keyboardPanel = useRef<ComponentRef<typeof View>>(null);
  const [draggingImages, setDraggingImages] = useState(false);
  const [dictating, setDictating] = useState(false);
  const [draftLines, setDraftLines] = useState(1);
  const [expanded, setExpanded] = useState(false);
  const supportsDrop = Boolean(onDropImages);
  const acceptsDrop = supportsDrop && !disabled && !dictating;
  const mayDrop = useEffectEvent(() => acceptsDrop);
  const dropImages = useEffectEvent((files: File[]) => onDropImages?.(files));
  useEffect(() => {
    if (Platform.OS !== 'web' || !supportsDrop || !(surface.current instanceof HTMLElement)) return;
    const element = surface.current;
    let depth = 0;
    function dragEnter(event: DragEvent) {
      if (!event.dataTransfer?.types.includes('Files')) return;
      event.preventDefault();
      if (mayDrop() && ++depth === 1) setDraggingImages(true);
    }
    function dragOver(event: DragEvent) {
      if (!event.dataTransfer?.types.includes('Files')) return;
      event.preventDefault();
      event.dataTransfer.dropEffect = mayDrop() ? 'copy' : 'none';
    }
    function dragLeave() {
      depth = Math.max(0, depth - 1);
      if (!depth) setDraggingImages(false);
    }
    function drop(event: DragEvent) {
      if (!event.dataTransfer?.types.includes('Files')) return;
      event.preventDefault();
      depth = 0;
      setDraggingImages(false);
      if (mayDrop()) dropImages(Array.from(event.dataTransfer.files));
    }
    function paste(event: ClipboardEvent) {
      if (!mayDrop()) return;
      const files = Array.from(event.clipboardData?.files ?? []).filter(file => file.type.startsWith('image/'));
      if (!files.length) return;
      if (!event.clipboardData?.getData('text/plain')) event.preventDefault();
      dropImages(files);
    }
    element.addEventListener('dragenter', dragEnter);
    element.addEventListener('dragover', dragOver);
    element.addEventListener('dragleave', dragLeave);
    element.addEventListener('drop', drop);
    element.addEventListener('paste', paste);
    return () => {
      element.removeEventListener('dragenter', dragEnter);
      element.removeEventListener('dragover', dragOver);
      element.removeEventListener('dragleave', dragLeave);
      element.removeEventListener('drop', drop);
      element.removeEventListener('paste', paste);
    };
  }, [supportsDrop]);
  const characterKeyboardId = useId();
  const [showCharacters, setShowCharacters] = useState(false);
  const [capitals, setCapitals] = useState(false);
  const [keyboardInset, setKeyboardInset] = useState(0);
  useEffect(() => {
    if (!showCharacters || Platform.OS !== 'web') return;
    function outside(event: PointerEvent) {
      const panel = keyboardPanel.current;
      const trigger = keyboardTrigger.current;
      if (!(event.target instanceof Node) || panel instanceof HTMLElement && panel.contains(event.target)
        || trigger instanceof HTMLElement && trigger.contains(event.target)) return;
      setShowCharacters(false);
    }
    function escape(event: KeyboardEvent) {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      event.stopPropagation();
      setShowCharacters(false);
      keyboardTrigger.current?.focus();
    }
    document.addEventListener('pointerdown', outside, true);
    window.addEventListener('keydown', escape, true);
    return () => {
      document.removeEventListener('pointerdown', outside, true);
      window.removeEventListener('keydown', escape, true);
    };
  }, [showCharacters]);
  const [cursor, setCursor] = useState<{ start: number; end: number }>();
  const textInput = useRef<ComponentRef<typeof TextInput>>(null);
  const selection = useRef<{ start: number; end: number } | null>(null);
  const reduceMotion = useReducedMotion();
  const hints = homeLanguage ? homeComposerHints(homeLanguage) : noHints;
  const hint = useComposerTypewriter(hints, Boolean(homeLanguage && !value && !dictating), reduceMotion);
  const [inputHeight, setInputHeight] = useState(48);
  const [focused, setFocused] = useState(false);
  const [showSlotHints, setShowSlotHints] = useState(false);
  const slotInput = useRef<ComponentRef<typeof TextInput>>(null);
  const slot = template && value.slice(template.fixed.length).trimStart();
  useEffect(() => {
    setShowSlotHints(false);
    selection.current = null;
    setCursor(undefined);
    if (template) slotInput.current?.focus();
  }, [template]);
  const [micError, setMicError] = useState('');
  const [lengthNotice, setLengthNotice] = useState(false);
  const slotDisabled = disabled || readOnly || dictating;
  const hasDraft = Boolean(value.trim()) || hasAttachments;
  const hasSlot = /[\p{L}\p{N}]/u.test(slot ?? '');
  const canSend = !!onSend && !disabled && !readOnly && !dictating && hasDraft && (!template || hasSlot);
  const characters = language ? SPECIAL_CHARACTERS[language] : null;

  function placeDraft(next: string, offset = next.length, focus = true) {
    setLengthNotice(false);
    const bounded = next.slice(0, maxLength);
    const position = Math.min(offset, bounded.length);
    selection.current = { start: position, end: position };
    setCursor(selection.current);
    onChange(bounded);
    if (focus) textInput.current?.focus();
  }

  useEffect(() => {
    const node = textInput.current;
    if (Platform.OS !== 'web' || !onComposingChange || !(node instanceof HTMLTextAreaElement)) return;
    const start = () => onComposingChange(true);
    const end = () => onComposingChange(false);
    node.addEventListener('compositionstart', start);
    node.addEventListener('compositionend', end);
    return () => {
      node.removeEventListener('compositionstart', start);
      node.removeEventListener('compositionend', end);
      end();
    };
  }, [onComposingChange, template, dictating]);

  function draftSelection(): DraftSelection {
    const node = textInput.current;
    if (Platform.OS === 'web' && !template && node instanceof HTMLTextAreaElement) {
      return { start: node.selectionStart, end: node.selectionEnd };
    }
    return selection.current ?? { start: value.length, end: value.length };
  }

  function insertCharacter(character: string) {
    if (slotDisabled) return;
    if (template) {
      const input = slotInput.current;
      const source = slot ?? '';
      const start = Math.min(selection.current?.start ?? source.length, source.length);
      const end = Math.min(selection.current?.end ?? start, source.length);
      const position = start + character.length;
      const next = composeProductionTemplateDraft(template.fixed, source.slice(0, start) + character + source.slice(end));
      if (next.length > maxLength) { setLengthNotice(true); return; }
      setCursor({ start: position, end: position });
      onChange(next);
      input?.focus();
      return;
    }
    const range = draftSelection();
    const start = Math.min(range.start, value.length);
    const end = Math.min(range.end, value.length);
    if (value.length - (end - start) + character.length > maxLength) { setLengthNotice(true); return; }
    placeDraft(value.slice(0, start) + character + value.slice(end), start + character.length);
  }

  useImperativeHandle(ref, () => ({
    replace: placeDraft,
    focus: () => (template ? slotInput : textInput).current?.focus(),
    isFocused: () => (template ? slotInput : textInput).current?.isFocused() ?? false,
    selection: draftSelection,
    restore(text, range) {
      selection.current = range;
      setCursor(range);
      onChange(text);
      textInput.current?.focus();
    },
    insertAfterCursor(text, { reserve = 0, focus = true, selection: range = draftSelection() } = {}) {
      const next = insertIntoDraft(value, range, text);
      if (next.draft.length + reserve > maxLength) {
        setLengthNotice(true);
        return false;
      }
      placeDraft(next.draft, next.cursor, focus);
      return next.draft;
    },
  }));

  const expandable = phone && !template && !!value && draftLines > LINES_BEFORE_EXPANDING;

  function sendDraft() {
    if (!canSend) return;
    setExpanded(false);
    setShowCharacters(false);
    onSend?.();
    if (template) onTemplateChange?.(null);
  }


  function leaveTemplate() {
    if (slotDisabled) return;
    setShowSlotHints(false);
    onTemplateChange?.(null);
    requestAnimationFrame(() => textInput.current?.focus());
  }

  const attachButton = attach && <Pressable ref={attachTrigger} accessibilityRole="button" accessibilityLabel="Bring something into the conversation" disabled={disabled || dictating}
    onPress={() => {
      const trigger = attachTrigger.current;
      if (Platform.OS !== 'web' || !(trigger instanceof HTMLElement)) return attach();
      const { x, y, width, height } = trigger.getBoundingClientRect();
      attach({ x, y, width, height, align: 'start', placement: 'above' });
    }} {...webControl} style={[styles.control, { marginLeft: desktopHome ? 6 : 0 }]}>
    <Plus size={20} color={colors.text} />
  </Pressable>;
  const writingHeight = Math.max(phone ? PHONE_COMPOSER_HEIGHT : desktopHome || wideEmbedded ? 54 : 48, value ? inputHeight : 0);
  const input = template ? (
    <View style={[styles.writing, (stacked || phone) && styles.stackedWriting, styles.slotRow]}>
      <Pressable accessibilityRole="button" accessibilityLabel="Edit the whole draft" disabled={slotDisabled} onPress={leaveTemplate}>
        <Label>{template.fixed}</Label>
      </Pressable>
      <TextInput ref={slotInput} accessibilityLabel={template.prompt} placeholder={template.prompt}
        placeholderTextColor={colors.muted} editable={!slotDisabled} value={slot ?? ''} maxLength={Math.max(0, maxLength - template.fixed.length - 1)}
        onChangeText={text => { setCursor(undefined); setLengthNotice(false); onChange(composeProductionTemplateDraft(template.fixed, text)); }}
        selection={cursor} onSelectionChange={({ nativeEvent }) => {
          selection.current = nativeEvent.selection;
          if (cursor && nativeEvent.selection.start === cursor.start && nativeEvent.selection.end === cursor.end) setCursor(undefined);
        }}
        onSubmitEditing={Platform.OS === 'web' ? undefined : sendDraft}
        onKeyPress={event => {
          const key = event.nativeEvent as typeof event.nativeEvent & { isComposing?: boolean; keyCode?: number };
          if (slotDisabled || key.isComposing || key.keyCode === 229) return;
          if (key.key === 'Escape' || key.key === 'Backspace' && !slot) leaveTemplate();
          if (Platform.OS === 'web' && key.key === 'Enter' && canSend) {
            event.preventDefault();
            sendDraft();
          }
        }}
        style={[styles.slotInput, { color: colors.text, borderColor: colors.accent }]} />
      {!!template.hints.length && <Pressable accessibilityRole="button" accessibilityState={{ expanded: showSlotHints }}
        disabled={slotDisabled} onPress={() => {
          if (!showSlotHints) onHintRevealed?.();
          setShowSlotHints(!showSlotHints);
        }} style={styles.slotHintsToggle}>
        <Lightbulb size={15} color={colors.accent} />
        <Label variant="caption" color={colors.accent}>Try</Label>
      </Pressable>}
      <Pressable accessibilityRole="button" accessibilityLabel="Finish this part" disabled={!hasSlot || slotDisabled}
        accessibilityState={{ disabled: !hasSlot || slotDisabled }} onPress={leaveTemplate} style={styles.control}>
        <Check size={17} color={hasSlot ? colors.accent : colors.muted} />
      </Pressable>
      {showSlotHints && <View style={[styles.slotHints, { backgroundColor: colors.card, borderColor: colors.border }]}>
        {template.hints.map(hint => <Label key={hint} variant="caption">{hint}</Label>)}
      </View>}
    </View>
  ) : (
    <View style={[styles.writing, (stacked || phone) && styles.stackedWriting, !phone && { minHeight: writingHeight }]}>
      {Platform.OS === 'web' && !!value && <Text aria-hidden pointerEvents="none"
        onLayout={({ nativeEvent }) => setInputHeight(Math.min(200, Math.max(48, nativeEvent.layout.height)))}
        style={[styles.inputText, (desktopHome || wideEmbedded) && styles.desktopHomeInput, webMeasurement]}>{value + '\u200b'}</Text>}
      <TextInput
        ref={textInput}
        accessibilityLabel={accessibilityLabel}
        multiline
        autoFocus={autoFocus}
        numberOfLines={phone ? undefined : 1}
        submitBehavior="newline"
        editable={!readOnly}
        maxLength={maxLength}
        value={value}
        onChangeText={next => { setCursor(undefined); setLengthNotice(false); onChange(next); }}
        selection={cursor}
        onSelectionChange={({ nativeEvent }) => {
          selection.current = nativeEvent.selection;
          if (cursor && nativeEvent.selection.start === cursor.start && nativeEvent.selection.end === cursor.end) setCursor(undefined);
        }}
        placeholder={homeLanguage ? hint || hints[0] : placeholder}
        placeholderTextColor={colors.muted}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        // On a phone the field grows by itself, as in Messages; a measured height there lagged a frame and jumped.
        onContentSizeChange={Platform.OS === 'web' ? undefined : ({ nativeEvent }) => {
          setDraftLines(Math.round((nativeEvent.contentSize.height - phoneComposerText.paddingTop - phoneComposerText.paddingBottom) / phoneComposerText.lineHeight));
        }}
        style={phone ? [phoneComposerText, styles.phoneInput, { color: colors.text }] : [styles.inputText, (desktopHome || wideEmbedded) && styles.desktopHomeInput,
          styles.input, Platform.OS === 'web' && webInput,
          { color: colors.text, height: writingHeight }]}
        onKeyPress={(event) => {
          if (event.nativeEvent.key === 'Escape' && showCharacters) {
            event.preventDefault();
            setShowCharacters(false);
            return;
          }
          if (Platform.OS !== 'web' || !canSend) return;
          const key = event.nativeEvent as typeof event.nativeEvent & { shiftKey?: boolean; isComposing?: boolean; keyCode?: number };
          if (key.key !== 'Enter' || key.shiftKey || key.isComposing || key.keyCode === 229) return;
          event.preventDefault();
          sendDraft();
        }}
      />
    </View>
  );
  const dictation = !hideDictation && (
    <CoachDictation disabled={disabled} expanded={dictating} onBusy={active => { setDictating(active); if (active) setShowCharacters(false); onDictatingChange?.(active); }} onError={setMicError}
        onText={text => {
          const next = template ? composeProductionTemplateDraft(template.fixed, [slot, text].filter(Boolean).join(' '))
            : [value.trimEnd(), text].filter(Boolean).join(' ');
          if (next.length > maxLength) { setLengthNotice(true); return; }
          setLengthNotice(false);
          onChange(next);
        }} />
  );
  const send = hasDraft && (
    <Animated.View collapsable={false} entering={sendEnter} exiting={sendExit}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Send message"
        accessibilityState={{ disabled: !canSend }}
        disabled={!canSend}
        onPress={sendDraft}
        style={({ pressed }) => [styles.send, {
          backgroundColor: canSend ? colors.accent : colors.accentSoft,
          opacity: pressed ? 0.8 : 1,
        }]}
      >
        <ArrowUp size={21} color={canSend ? colors.onAccent : colors.muted} />
      </Pressable>
    </Animated.View>
  );
  const speakButton = speak && !hasDraft && !dictating && <Pressable accessibilityRole="button"
    accessibilityLabel="Speak with L2" onPress={speak} disabled={disabled} {...webControl}
    style={[styles.speak, desktopHome && styles.desktopSpeak]}>
    <AudioLines size={16} color={colors.muted} /><Label variant="caption" style={styles.speakLabel}>Speak with L2</Label>
  </Pressable>;
  const characterButton = characters && <Pressable ref={keyboardTrigger} accessibilityRole="button" accessibilityLabel={`${characters.label} special characters`}
    aria-controls={showCharacters ? characterKeyboardId : undefined}
    accessibilityState={{ expanded: showCharacters }} disabled={slotDisabled} onPress={() => {
      if (!showCharacters && Platform.OS === 'web') {
        const outer = surface.current;
        const trigger = keyboardTrigger.current;
        if (outer instanceof HTMLElement && trigger instanceof HTMLElement) {
          const bounds = outer.getBoundingClientRect();
          setKeyboardInset(Math.max(0, Math.min(bounds.width - Math.min(width - 40, 300), bounds.right - trigger.getBoundingClientRect().right)));
        }
      }
      play(showCharacters ? 'overlay.collapse' : 'overlay.expand');
      setShowCharacters(!showCharacters);
    }} {...webControl} style={phone ? styles.phoneControl : styles.control}>
    <Keyboard size={18} color={colors.text} />
  </Pressable>;
  const glyphs = characters?.characters.map(character => {
    const glyph = capitals && character !== 'ß' ? character.toUpperCase() : character;
    return <Pressable key={character} accessibilityRole="button" style={styles.control} disabled={slotDisabled} onPress={() => insertCharacter(glyph)}><Label>{glyph}</Label></Pressable>;
  });
  return (
    <Animated.View ref={surface}
      style={[styles.outer, showCharacters && styles.openTray]}>
      {Platform.OS === 'web' && <style href="l2-coach-composer" precedence="default">{composerWebCss}</style>}
      {attachments}
      {lengthNotice && <Label variant="caption" color={colors.danger} accessibilityLiveRegion="polite">This would exceed the message length limit.</Label>}
      {!!micError && <Label variant="caption" color={colors.danger}>{micError}</Label>}
      {showCharacters && characters && Platform.OS !== 'web' && <View nativeID={characterKeyboardId} accessibilityLabel={`${characters.label} special characters`}
        style={[styles.characterTray, { backgroundColor: colors.card, borderColor: colors.border }]}>
        <IconButton icon={ArrowBigUp} label={capitals ? 'Lowercase' : 'Uppercase'} selected={capitals} onPress={() => setCapitals(!capitals)} />
        <ScrollView horizontal keyboardShouldPersistTaps="always" showsHorizontalScrollIndicator={false}>{glyphs}</ScrollView>
      </View>}
      <View {...(Platform.OS === 'web' ? { dataSet: {
        coachComposer: embedded ? 'embedded' : 'standalone',
        desktopHomeComposer: standaloneHome ? '' : undefined,
      } } : {})}
        style={[styles.composer, desktopHome && styles.desktopHomeComposer, (stacked || phone) && styles.stacked,
          compactSurface && styles.compactSurface, embedded && styles.embedded, wideEmbedded && styles.wideEmbedded,
          {
            backgroundColor: embedded ? 'transparent' : colors.background,
            borderColor: focused ? colors.focus : colors.border,
          },
          phone && styles.phoneSurface,
          standaloneHome && {
            borderRadius: writingHeight > 58 ? 28 : 34,
            boxShadow: colors.dark ? '0 1px 3px #00000033' : '0 1px 3px #1118270d',
          },
          Platform.OS === 'web' && {
            '--composer-control-hover': colors.mutedSurface, '--composer-focus': colors.focus + '55',
          } as ViewStyle,
        ]}>
        {phone ? <PhoneComposerRow plusRef={attachTrigger} onPlus={attach ? () => attach() : undefined} plusMenu={attachMenu?.items.length ? attachMenu : undefined}
          hidePlus={!attach && !attachMenu?.items.length} plusDisabled={disabled || dictating}
          plusLabel="Bring something into the conversation">
          {!dictating && <View style={styles.writing}>{input}</View>}
          <View style={[styles.phoneActions, dictating && styles.spacer]}>
            {!dictating && expandable && <Pressable accessibilityRole="button" accessibilityLabel="Open the whole message"
              onPress={() => setExpanded(true)} hitSlop={4} style={styles.phoneExpand}>
              <Maximize2 size={16} color={colors.muted} />
            </Pressable>}
            {!dictating && characterButton}
            {!dictating && !hasDraft && speak && <Pressable accessibilityRole="button" accessibilityLabel="Speak with L2" onPress={speak}
              disabled={disabled} style={styles.phoneControl}><AudioLines size={20} color={colors.text} /></Pressable>}
            {dictation}
            {!dictating && <PhoneSend visible={hasDraft} enabled={canSend} onPress={sendDraft} />}
          </View>
        </PhoneComposerRow> : stacked ? <>
          {!dictating && input}
          <View style={styles.toolbar}>
            {!dictating && <>{attachButton}<View style={styles.spacer} /></>}
            {!dictating && <>{speakButton}{characterButton}</>}
            {dictation}{!dictating && send}
          </View>
        </> : <>
          {!dictating && <>{attachButton}{input}</>}
          <View style={[styles.composerActions, compactSurface && styles.compactActions, desktopHome && styles.desktopHomeActions,
            wideEmbedded && styles.embeddedActions, dictating && styles.spacer]}>
            {!dictating && <>{speakButton}{characterButton}</>}
            {dictation}{!dictating && send}
          </View>
        </>}
      </View>
      {phone && <ExpandedDraft open={expanded} value={value} placeholder={placeholder} maxLength={maxLength}
        canSend={canSend} onChange={next => { setLengthNotice(false); onChange(next); }} onCollapse={() => setExpanded(false)} onSend={sendDraft} />}
      {showCharacters && characters && Platform.OS === 'web' && <Animated.View ref={keyboardPanel} nativeID={characterKeyboardId} entering={sendEnter}
        accessibilityLabel={`${characters.label} special characters`}
        style={[styles.characterPopover, { width: Math.min(width - 40, 300), right: keyboardInset, backgroundColor: colors.card, borderColor: colors.border }]}>
        <View style={styles.characterHeader}>
          <Label variant="caption" style={styles.spacer}>{characters.label}</Label>
          <IconButton icon={ArrowBigUp} label={capitals ? 'Lowercase' : 'Uppercase'} selected={capitals} onPress={() => setCapitals(value => !value)} />
          <IconButton icon={X} label="Close special characters" onPress={() => { setShowCharacters(false); keyboardTrigger.current?.focus(); }} />
        </View>
        <View style={styles.glyphs}>{glyphs}</View>
      </Animated.View>}
      {draggingImages && acceptsDrop && <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.dropArea, {
        backgroundColor: colors.background + 'ef', borderColor: colors.accent,
      }]}>
        <Label>Drop up to {MAX_COACH_ATTACHMENTS} images here</Label>
      </View>}
    </Animated.View>
  );
}

const noHints: readonly string[] = [];
const { duration, easing } = motionTiming('fast');
const sendEnter = FadeIn.duration(duration).easing(easing).reduceMotion(ReduceMotion.System);
const sendExit = FadeOut.duration(duration).easing(easing).reduceMotion(ReduceMotion.System);

const webInput = { outlineWidth: 0, outlineColor: 'transparent' } satisfies TextStyle;
const webControl = Platform.OS === 'web' ? { dataSet: { composerControl: '' } } : {};
const webMeasurement = {
  position: 'absolute', left: 0, right: 0, top: 0, opacity: 0,
  whiteSpace: 'pre-wrap', overflowWrap: 'anywhere',
} as TextStyle;

const composerControl = ':is([data-composer-control], [aria-label="Dictate a message"])';
const composerWebCss = `
  [data-coach-composer="standalone"] {
    transition: border-color 180ms ease-out, box-shadow 180ms ease-out;
  }
  [data-coach-composer="standalone"]:focus-within {
    box-shadow: 0 0 0 2px var(--composer-focus) !important;
  }
  [data-coach-composer] ${composerControl} {
    transition: background-color 140ms ease-out;
  }
  @media (hover: hover) {
    [data-desktop-home-composer]:hover:not(:focus-within) {
      box-shadow: 0 4px 12px #11182714 !important;
    }
    [data-coach-composer] ${composerControl}:hover:not([aria-disabled="true"]) {
      background-color: var(--composer-control-hover) !important;
    }
  }
  [data-coach-composer] ${composerControl}:focus-visible {
    outline: 2px solid var(--composer-focus);
    outline-offset: -2px;
  }
  @media (prefers-reduced-motion: reduce) {
    [data-coach-composer], [data-coach-composer] ${composerControl} { transition: none; }
  }
`;

const styles = StyleSheet.create({
  outer: { gap: 7 },
  characterPopover: { position: 'absolute', bottom: '100%', right: 0, marginBottom: 8, zIndex: 5,
    borderWidth: 1, borderRadius: 12, padding: 6, boxShadow: '0 8px 24px #10182720' },
  characterHeader: { flexDirection: 'row', alignItems: 'center', paddingLeft: 10 },
  glyphs: { flexDirection: 'row', flexWrap: 'wrap', gap: 2 },
  dropArea: { borderWidth: 2, borderStyle: 'dashed', borderRadius: 24, alignItems: 'center', justifyContent: 'center', zIndex: 4 },
  embedded: { borderWidth: 0, boxShadow: 'none', borderTopLeftRadius: 0, borderTopRightRadius: 0, borderBottomLeftRadius: 29, borderBottomRightRadius: 29 },
  wideEmbedded: { minHeight: 66, gap: 0, paddingHorizontal: 0, paddingVertical: 6, alignItems: 'center' },
  slotRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', minHeight: 48, gap: 5, paddingHorizontal: 8 },
  slotInput: { fontFamily: 'Inter-Regular', fontSize: 15, minHeight: 40, minWidth: 88, flexGrow: 1, flexShrink: 1, borderBottomWidth: 1 },
  slotHintsToggle: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 4 },
  slotHints: { position: 'absolute', zIndex: 2, bottom: '100%', right: 0, minWidth: 135, borderWidth: 1, padding: 10, gap: 4, borderRadius: 12 },
  stacked: { flexDirection: 'column', alignItems: 'stretch', gap: 0, paddingHorizontal: 8, paddingTop: 4, paddingBottom: 6, boxShadow: '0 1px 3px #0d10131c' },
  toolbar: { flexDirection: 'row', alignItems: 'center', minHeight: 44, gap: 2 },
  spacer: { flex: 1 },
  composerActions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  embeddedActions: { gap: 4, paddingRight: 4 },
  compactActions: { gap: 0 },
  desktopHomeActions: { gap: 6, paddingRight: 8 },
  speak: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 6, borderRadius: 22 },
  desktopSpeak: { paddingHorizontal: 10 },
  speakLabel: { fontSize: 12, fontFamily: 'Inter-SemiBold' },
  openTray: { zIndex: 3 },
  characterTray: { marginBottom: 6, flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderRadius: 16, padding: 6 },
  stackedWriting: { flex: undefined, flexGrow: 0, flexShrink: 0 },
  writing: { flex: 1, minWidth: 0 },
  composer: { flexDirection: 'row', alignItems: 'flex-end', gap: 8, borderWidth: 1, borderRadius: 24, padding: 8 },
  compactSurface: { minHeight: 66, borderRadius: 18, boxShadow: '0 1px 2px #0000001a' },
  desktopHomeComposer: { alignItems: 'center', gap: 0, paddingVertical: 6, paddingHorizontal: 4 },
  inputText: { fontFamily: 'Inter-Regular', fontSize: 16, lineHeight: 24, paddingVertical: 12, paddingHorizontal: 8 },
  desktopHomeInput: { fontSize: 17, lineHeight: 26, paddingVertical: 14, paddingHorizontal: 12 },
  input: { width: '100%', flexShrink: 0, textAlignVertical: 'top' },
  send: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  control: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  phoneSurface: { borderWidth: 0, borderRadius: 0, padding: 0, paddingHorizontal: 0, paddingTop: 0, paddingBottom: 0,
    backgroundColor: 'transparent', boxShadow: 'none' },
  phoneInput: { width: '100%', minHeight: PHONE_COMPOSER_HEIGHT, maxHeight: 140, paddingHorizontal: 0 },
  phoneActions: { flexDirection: 'row', alignItems: 'flex-end', minHeight: PHONE_COMPOSER_HEIGHT },
  phoneControl: { width: 40, height: PHONE_COMPOSER_HEIGHT, alignItems: 'center', justifyContent: 'center' },
  phoneExpand: { position: 'absolute', right: 0, bottom: PHONE_COMPOSER_HEIGHT, width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
});
