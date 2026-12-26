import { useEffect, useEffectEvent, useId, useRef, useState, type ComponentRef } from "react";
import { Platform, Pressable, StyleSheet, Text, View, useWindowDimensions, type GestureResponderEvent, type TextLayoutEvent } from "react-native";
import { Play } from "lucide-react-native";
import Animated, { FadeIn, FadeOut } from "react-native-reanimated";
import type { Id } from "@backend/_generated/dataModel";
import type { ReadingMode, ReadingParagraph, ReadingSentence } from "@shared/reading/model";
import { readingMarkdownToPlainText } from "@shared/reading/markdown";
import { extractSentenceSelectionContext } from "@/domains/reading/selection";
import type { SheetAnchor } from "@/components/sheet";
import { useColors } from "@/components/ui";
import { useSettledWebSelection } from "@/platform/browser/text-selection";
import { useL2 } from "@/shell/l2-provider";
import { motionTiming } from "@/theme/motion";
import { breakpoints } from "@/theme/tokens";
import { readingWords } from "./reader-model";
import { paragraphSentences } from "./reading-position";
import { ReadingGloss, type ReadingWord } from "./reading-gloss";
import { WordLookup } from "./word-lookup";

type Selection = { text: string; context: string };
type SelectedWord = ReadingWord & { index: number; end?: { index: number; wordIndex: number } };
function wordAnchor({ x, y, width, height }: DOMRect): SheetAnchor {
  return { x, y, width, height, align: "center", placement: "above" };
}

const timing = motionTiming("fast");
const fadeIn = FadeIn.duration(timing.duration).easing(timing.easing);
const fadeOut = FadeOut.duration(timing.duration).easing(timing.easing);
const followUpPressMs = 650;
const phone = Platform.OS !== "web";

export function ReadingText({ paragraphs, sentence, learningProfileId, readingLabSessionId,
  startIndex, activeIndex, translated, variant, onDiscuss, onPlay, onFollow, onSelect, onGlossChange }: {
  paragraphs: ReadingParagraph[];
  sentence?: ReadingSentence;
  learningProfileId: Id<"learningProfiles">;
  readingLabSessionId?: Id<"readingLabPieces">;
  startIndex: number;
  activeIndex?: number;
  translated: boolean;
  variant: ReadingMode;
  onDiscuss?: (selection: Selection) => void;
  onPlay?: (index: number) => void;
  onFollow?: (element: ComponentRef<typeof View>, sentenceTop?: number) => void;
  onSelect: () => void;
  onGlossChange?: (open: boolean) => void;
}) {
  const colors = useColors();
  const { profile } = useL2();
  const id = useId();
  const [selected, setSelected] = useState<SelectedWord | null>(null);
  const [glossOpen, setGlossOpen] = useState(false);
  const [glossKey, setGlossKey] = useState(0);
  const [gutterIndex, setGutterIndex] = useState<number>();
  const firstTap = useRef<{ index: number; time: number } | null>(null);
  const pendingMousePlay = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const lastFocused = useRef<HTMLElement | null>(null);
  const afterGloss = useRef<(() => void) | null>(null);
  const blockRefs = useRef(new Map<number, ComponentRef<typeof View>>());
  const lineStarts = useRef(new Map<number, { offset: number; y: number }[]>());
  const [layoutVersion, setLayoutVersion] = useState(0);
  const [gutterPosition, setGutterPosition] = useState<{ index: number; top: number }>();
  const { width } = useWindowDimensions();
  const compactReaderWeb = Platform.OS === "web" && width < breakpoints.wide && !readingLabSessionId;
  const article = variant === "article";
  const labArticle = article && !!readingLabSessionId;
  const compactLabArticle = width < 640 && labArticle;
  const singleSentence = variant === "sentence";
  let nextIndex = startIndex;
  const blocks = (sentence
    ? [{ sentences: [sentence], translation: sentence.translation }]
    : paragraphs.map((paragraph) => ({ translation: paragraph.translation, sentences: paragraphSentences(paragraph) })))
    .flatMap((block) => article && translated && block.sentences.every(({ translation }) => translation)
      ? block.sentences.map((line, position) => ({ translation: line.translation, sentences: [line], opensParagraph: position === 0 }))
      : [{ ...block, opensParagraph: true }])
    .map((block) => ({
      ...block,
      sentences: block.sentences.map(({ text }) => ({ text: text.trim(), index: nextIndex++ })),
    }));
  const lineByLine = blocks.some(({ opensParagraph }) => !opensParagraph);

  const locateSentence = useEffectEvent((index: number, action: "follow" | "gutter") => {
    const block = blocks.find(({ sentences }) => sentences.some((sentence) => sentence.index === index));
    const firstIndex = block?.sentences[0]?.index;
    if (firstIndex === undefined || !block) return;
    const node = blockRefs.current.get(firstIndex);
    if (!node) return;
    let top: number;
    if (Platform.OS === "web" && node instanceof HTMLElement) {
      const sentenceNode = document.getElementById(`${id}-sentence-${index}`);
      if (!sentenceNode) return;
      const range = document.createRange();
      range.selectNodeContents(sentenceNode);
      const start = sentenceNode.firstChild;
      if (start?.nodeType === Node.TEXT_NODE && start.textContent?.startsWith(" ")) range.setStart(start, 1);
      const rect = Array.from(range.getClientRects()).find((line) => line.width > 0);
      if (!rect) return;
      top = rect.top - node.getBoundingClientRect().top;
    } else {
      const preceding = block.sentences.filter((sentence) => sentence.index < index);
      const offset = preceding.reduce((total, sentence) => total + sentence.text.length + 1, 0);
      const lines = lineStarts.current.get(firstIndex);
      if (!lines && index !== firstIndex) return;
      top = lines?.findLast((line) => line.offset <= offset)?.y ?? 0;
    }
    if (action === "follow") onFollow?.(node, top);
    else setGutterPosition({ index, top });
  });
  const gutterTarget = gutterIndex ?? activeIndex;
  useEffect(() => () => clearTimeout(pendingMousePlay.current), []);
  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      if (activeIndex !== undefined) locateSentence(activeIndex, "follow");
    });
    return () => cancelAnimationFrame(frame);
  }, [activeIndex, layoutVersion, translated, variant, width]);
  useEffect(() => {
    if (gutterTarget === undefined) return;
    const frame = requestAnimationFrame(() => locateSentence(gutterTarget, "gutter"));
    return () => cancelAnimationFrame(frame);
  }, [gutterTarget, layoutVersion, translated, variant, width]);

  function measureLines(event: TextLayoutEvent, sentences: typeof blocks[number]["sentences"]) {
    const firstIndex = sentences[0]?.index;
    if (firstIndex === undefined) return;
    const fullText = sentences.map(({ text }) => text).join(" ");
    let offset = 0;
    const lines = event.nativeEvent.lines;
    lineStarts.current.set(firstIndex, lines.map((line, i) => {
      const text = line.text?.trim();
      const start = text ? fullText.indexOf(text, offset) : -1;
      const lineOffset = start >= 0 ? start : text ? offset : Math.floor(i * fullText.length / lines.length);
      offset = lineOffset + (text?.length ?? 0);
      return { offset: lineOffset, y: line.y };
    }));
    if (sentences.some(({ index }) => index === activeIndex || index === gutterTarget)) setLayoutVersion((version) => version + 1);
  }

  function select(word: SelectedWord) {
    clearTimeout(pendingMousePlay.current);
    onSelect();
    if (Platform.OS === "web") {
      lastFocused.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
      window.getSelection()?.removeAllRanges();
    }
    setSelected(word);
    setGlossKey((key) => key + 1);
    setGlossOpen(true);
    onGlossChange?.(true);
  }

  function closeGloss() {
    setGlossOpen(false);
  }

  function settleGloss() {
    onGlossChange?.(false);
    const next = afterGloss.current;
    afterGloss.current = null;
    if (next) next();
    else if (Platform.OS === "web") lastFocused.current?.focus({ preventScroll: true });
  }

  useSettledWebSelection(!glossOpen, (range, selectedText) => {
    const sentencePrefix = id + "-sentence-";
    function sourceBoundary(container: Node, offset: number) {
      const element = container instanceof Element ? container : container.parentElement;
      const sentenceElement = element?.closest('[id^="' + sentencePrefix + '"]');
      if (!sentenceElement) return null;
      const index = Number(sentenceElement.id.slice(sentencePrefix.length));
      const before = document.createRange();
      before.selectNodeContents(sentenceElement);
      before.setEnd(container, offset);
      return { index, offset: before.toString().length };
    }

    const words = readingWords(selectedText);
    if (!words.length) return;
    const start = sourceBoundary(range.startContainer, range.startOffset);
    const end = sourceBoundary(range.endContainer, range.endOffset);
    if (!start || !end) return;
    const source = blocks.flatMap((block) => block.sentences.filter(({ index }) => index >= start.index && index <= end.index));
    const first = source[0];
    const last = source.at(-1);
    if (!first || !last) return;
    const startOffset = Math.max(0, start.offset - (blocks.some((block) => block.sentences[0]?.index === start.index) ? 0 : 1));
    const endOffset = Math.max(0, end.offset - (blocks.some((block) => block.sentences[0]?.index === end.index) ? 0 : 1));
    const wordIndex = readingWords(first.text).findIndex((word) => word.end > startOffset);
    if (wordIndex < 0) return;
    const finalWord = readingWords(last.text).findLastIndex((word) => word.start < endOffset);
    const fullText = source.map(({ text }) => text).join(" ");
    const actualStart = fullText.indexOf(selectedText, Math.max(0, startOffset - 1));
    const context = extractSentenceSelectionContext(fullText, actualStart >= 0 ? actualStart : startOffset, selectedText.length).replace(/\s+/g, " ");
    select({ sentence: first.text, index: start.index, wordIndex, length: words.length,
      anchor: wordAnchor(range.getBoundingClientRect()),
      end: start.index === end.index ? undefined : { index: end.index, wordIndex: finalWord },
      exact: { text: selectedText, context: context.includes(selectedText) ? context : selectedText } });
  });

  function sentencePress(event: GestureResponderEvent, text: string, index: number, wordIndex: number) {
    if (Platform.OS === "web" && !window.getSelection()?.isCollapsed) return;
    const now = event.timeStamp;
    const tappedAgain = firstTap.current?.index === index && now - firstTap.current.time <= followUpPressMs;
    firstTap.current = { index, time: now };
    const pointer = event.nativeEvent as typeof event.nativeEvent & { pointerType?: string };
    const mouse = Platform.OS === "web" && (pointer.pointerType === "mouse"
      || (!pointer.pointerType && window.matchMedia("(pointer: fine)").matches));
    if (mouse) setGutterIndex(index);
    if (compactReaderWeb && mouse && onPlay && event.nativeEvent.touches?.length !== 1) {
      clearTimeout(pendingMousePlay.current);
      if (tappedAgain) {
        firstTap.current = null;
        return;
      }
      if (activeIndex !== undefined) onSelect();
      pendingMousePlay.current = setTimeout(() => {
        firstTap.current = null;
        if (window.getSelection()?.isCollapsed) onPlay(index);
      }, followUpPressMs);
      return;
    }
    if (onPlay && mouse && event.nativeEvent.touches?.length !== 1) {
      firstTap.current = null;
      onPlay(index);
    } else {
      const target = event.currentTarget;
      const anchor = Platform.OS === "web" && target instanceof HTMLElement
        ? wordAnchor(target.getBoundingClientRect()) : undefined;
      select({ sentence: text, wordIndex, index, anchor });
    }
  }

  return (
    <View style={[styles.body, article && styles.article, lineByLine && styles.lineByLine]}>
      {blocks.map((block) => {
        const gutter = block.sentences.find(({ index }) => index === gutterIndex)
          ?? block.sentences.find(({ index }) => index === activeIndex) ?? block.sentences[0];
        const firstIndex = block.sentences[0]?.index;
        const gutterVisible = gutter?.index !== undefined && gutter.index === gutterTarget;
        return (
          <View ref={(node) => {
              if (firstIndex === undefined) return;
              if (node) blockRefs.current.set(firstIndex, node);
              else blockRefs.current.delete(firstIndex);
            }} key={firstIndex}
            style={[styles.block, lineByLine && block.opensParagraph && firstIndex !== startIndex && styles.nextParagraph]} collapsable={false}
            onPointerLeave={() => setGutterIndex(undefined)}>
            {gutter && onPlay && !compactLabArticle && Platform.OS === "web" && (
              <Pressable pointerEvents={gutterVisible ? "auto" : "none"} accessibilityRole="button" accessibilityLabel={`Play from sentence ${gutter.index + 1}`}
                onPress={() => onPlay(gutter.index)} onHoverIn={() => setGutterIndex(gutter.index)}
                onKeyDown={(event) => {
                  if (Platform.OS !== "web") return;
                  const { key } = event.nativeEvent as typeof event.nativeEvent & { key?: string };
                  const direction = key === "ArrowDown" || key === "ArrowRight" ? 1 : key === "ArrowUp" || key === "ArrowLeft" ? -1 : 0;
                  if (!direction) return;
                  event.preventDefault();
                  const from = block.sentences.findIndex(({ index }) => index === gutter.index);
                  const to = Math.min(block.sentences.length - 1, Math.max(0, from + direction));
                  setGutterIndex(block.sentences[to].index);
                }}
                onFocus={() => setGutterIndex(gutter.index)}
                onBlur={() => setGutterIndex(undefined)}
                style={[styles.gutter, compactReaderWeb && !article && styles.cardGutter,
                  { backgroundColor: colors.card, opacity: gutterVisible ? 1 : 0,
                  top: (gutterPosition?.index === gutter.index ? gutterPosition.top : 0) - 10 }]}>
                <Play size={14} color={colors.accent} fill={colors.accent} />
              </Pressable>
            )}
            <Text selectable={Platform.OS === "web"} accessibilityLanguage={profile?.learningLanguage}
              {...Platform.OS === "web" && { lang: profile?.learningLanguage }}
              onTextLayout={Platform.OS !== "web" ? (event) => measureLines(event, block.sentences) : undefined}
              style={[styles.source, labArticle && styles.labSource, compactLabArticle && styles.labSourceCompact, singleSentence && styles.sentence, { color: colors.text }]}>
              {block.sentences.map(({ text, index }, offset) => {
                const words = readingWords(text);
                const highlighted = glossOpen ? selected : null;
                return (
                  <Text key={index} nativeID={`${id}-sentence-${index}`}
                    onPointerEnter={() => setGutterIndex(index)}
                    style={index === activeIndex || index === gutterIndex ? { backgroundColor: colors.accentSoft } : undefined}>
                    {offset > 0 ? " " : ""}
                    {words.map(({ start, end }, wordIndex) => {
                      const endIndex = highlighted?.end?.index ?? highlighted?.index;
                      const endWord = highlighted?.end?.wordIndex ?? ((highlighted?.wordIndex ?? 0) + (highlighted?.length ?? 1) - 1);
                      const accented = highlighted && endIndex !== undefined
                        && (index > highlighted.index || (index === highlighted.index && wordIndex >= highlighted.wordIndex))
                        && (index < endIndex || (index === endIndex && wordIndex <= endWord));
                      return (
                        <Text key={start}>
                          {text.slice(wordIndex ? words[wordIndex - 1].end : 0, start)}
                          <Text onPress={(event) => sentencePress(event, text, index, wordIndex)}
                            onLongPress={Platform.OS === "web" || !onPlay ? undefined : () => onPlay(index)}
                            style={accented ? { backgroundColor: colors.accentSoft, color: colors.onAccentSoft } : undefined}>
                            {text.slice(start, end)}
                          </Text>
                        </Text>
                      );
                    })}
                    {text.slice(words.at(-1)?.end ?? 0)}
                  </Text>
                );
              })}
            </Text>
            {translated && !!block.translation && (
              <Animated.View entering={fadeIn} exiting={fadeOut}
                style={[lineByLine ? styles.lineTranslation : article ? styles.articleTranslation : styles.cardTranslation, { borderColor: article ? colors.accentSoft : colors.border }]}>
                <Text accessibilityLanguage="en" {...Platform.OS === "web" && { lang: "en" }} style={[styles.translation, !article && styles.italic,
                  singleSentence && styles.centerTranslation, { color: colors.muted }]}>
                  {readingMarkdownToPlainText(block.translation)}
                </Text>
              </Animated.View>
            )}
          </View>
        );
      })}
      {selected && phone && <WordLookup key={glossKey} open={glossOpen} text={selected.sentence} wordIndex={selected.wordIndex}
        learningProfileId={learningProfileId} language={profile?.learningLanguage ?? "it"}
        source={() => ({ context: selected.sentence, readingLabSessionId })} onClose={closeGloss} onClosed={settleGloss}
        onDiscuss={onDiscuss && ((text) => {
          afterGloss.current = () => onDiscuss({ text, context: selected.sentence });
          closeGloss();
        })} />}
      {selected && !phone && (
        <ReadingGloss key={glossKey} open={glossOpen} word={selected} learningProfileId={learningProfileId}
          readingLabSessionId={readingLabSessionId} onClose={closeGloss} onClosed={settleGloss}
          onResize={!selected.end && !selected.exact ? (length) => setSelected({ ...selected, length }) : undefined}
          onDiscuss={onDiscuss && ((selection) => {
            afterGloss.current = () => onDiscuss(selection);
            closeGloss();
          })} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  body: { width: "100%", alignSelf: "center", gap: 12 },
  article: { gap: 28 },
  lineByLine: { gap: 14 },
  nextParagraph: { marginTop: 14 },
  labSource: { lineHeight: 32.76 },
  labSourceCompact: { fontSize: 16.8, lineHeight: 30.58 },
  block: { position: "relative" },
  source: { fontFamily: "Inter-Regular", fontSize: 18, lineHeight: 29 },
  sentence: { fontFamily: "Inter-SemiBold", fontSize: 24, lineHeight: 36, textAlign: "center" },
  gutter: { position: "absolute", top: -12, left: -24, zIndex: 2, width: 40, height: 44, borderRadius: 22, alignItems: "center", justifyContent: "center" },
  cardGutter: { left: -40 },
  lineTranslation: { marginTop: 4 },
  articleTranslation: { marginTop: 24, paddingLeft: 14, borderLeftWidth: 2 },
  cardTranslation: { marginTop: 24, paddingTop: 20, borderTopWidth: 1, borderStyle: "dashed" },
  translation: { fontFamily: "Inter-Regular", fontSize: 15, lineHeight: 24 },
  italic: { fontStyle: "italic" },
  centerTranslation: { textAlign: "center", fontSize: 18, lineHeight: 28 },
});
