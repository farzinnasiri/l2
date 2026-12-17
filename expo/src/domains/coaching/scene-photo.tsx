import { Image } from 'expo-image';
import { ArrowRight, ChevronRight, Images, Maximize2, PencilLine, RefreshCw, ScanSearch, X } from 'lucide-react-native';
import { useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import { Button, IconButton, Label, useColors } from '@/components/ui';
import { radius, type } from '@/theme/tokens';
import type { ScenePhotoDetail } from '@shared/scene-description/model';
import { containedImage, detailCrop, detailNearTap } from './scene-photo-geometry';

type PhotoProps = {
  uri: string;
  alt: string;
  details?: ScenePhotoDetail[];
  draft: string;
  disabled: boolean;
  beside: boolean;
  exploring: boolean;
  selected: number;
  expanded: boolean;
  onExplore?: (index?: number) => void;
  onSelect: (index: number) => void;
  onToggle: () => void;
  onInsert: (text: string) => void;
  onClose: () => void;
  onZoom: () => void;
  onWords?: () => void;
};

function DetailStrip({ uri, details, selected, ratio, onSelect }: {
  uri: string; details: ScenePhotoDetail[]; selected: number; ratio: number; onSelect: (index: number) => void;
}) {
  const colors = useColors();
  const [width, setWidth] = useState(0);
  const scrubbed = useRef<number | null>(null);
  const size = Math.max(20, Math.min(46, width / details.length - 8));
  const pan = usePanGesture({
    runOnJS: true,
    activeOffsetX: [-6, 6],
    failOffsetY: [-10, 10],
    onBegin: () => { scrubbed.current = null; },
    onUpdate: ({ x }) => {
      if (!width) return;
      const index = Math.max(0, Math.min(details.length - 1, Math.floor(x * details.length / width)));
      if (index === scrubbed.current) return;
      scrubbed.current = index;
      onSelect(index);
    },
  });
  return <GestureDetector gesture={pan} touchAction="pan-y">
    <View onLayout={event => setWidth(event.nativeEvent.layout.width)} style={[styles.row, styles.flex]}>
      {details.map((item, index) => <Pressable key={item.text} accessibilityRole="button"
        accessibilityLabel={item.meaning} accessibilityState={{ selected: selected === index }}
        onPress={({ nativeEvent }) => {
          if (scrubbed.current !== null && 'detail' in nativeEvent && nativeEvent.detail) return;
          onSelect(index);
        }} style={styles.tile}>
        <View pointerEvents="none" style={[styles.tileBorder, { borderColor: selected === index ? colors.accent : 'transparent' }]}>
          <View style={{ overflow: 'hidden', borderRadius: radius.sm, width: size, height: size }}>
            <Image source={uri} accessible={false} contentFit="fill" style={[styles.absolute, detailCrop(item, ratio, size)]} />
          </View>
        </View>
      </Pressable>)}
    </View>
  </GestureDetector>;
}

export function ScenePhoto({ uri, alt, details, draft, disabled, beside, exploring, selected, expanded,
  onExplore, onSelect, onToggle, onInsert, onClose, onZoom, onWords }: PhotoProps) {
  const colors = useColors();
  const { width, height } = useWindowDimensions();
  const [canvas, setCanvas] = useState({ width: 0, height: 0 });
  const [ratio, setRatio] = useState(0);
  const [failed, setFailed] = useState(false);
  const frame = containedImage(canvas.width, canvas.height, ratio || 4 / 3);
  const compact = exploring && !beside;
  const landscape = compact && width > height;
  const panelHeight = Math.max(160, Math.min(height * 0.7, height - (landscape ? 124 : 272)));
  const verticalSpace = panelHeight - (landscape ? 132 : draft ? 246 : 222);
  const item = !failed && details?.[selected];
  const next = () => details?.length && onSelect((selected + 1) % details.length);
  const text = item ? expanded ? item.phrase : item.text : '';
  const fallback = !item && onWords;
  const picture = <View style={[styles.canvas, { backgroundColor: colors.mutedSurface },
    compact && { maxHeight: Math.max(90, Math.min(height * 0.34, verticalSpace)) }]} onLayout={({ nativeEvent }) => setCanvas(nativeEvent.layout)}>
    {failed ? <Button label="Reload picture" icon={RefreshCw} variant="secondary" onPress={() => setFailed(false)} /> : <>
      <Pressable accessibilityRole="button" accessibilityLabel={onExplore ? 'Explore picture' : 'Open full scene'}
        style={StyleSheet.absoluteFill} onPress={({ nativeEvent: { locationX, locationY } }) => {
          if (!onExplore) return onZoom();
          const hit = details && ratio ? detailNearTap(details, frame, locationX, locationY) : undefined;
          if (!exploring) onExplore(hit);
          else if (hit !== undefined) onSelect(hit);
        }}>
        <View pointerEvents="none" style={StyleSheet.absoluteFill}>
          <Image source={uri} alt={alt} style={styles.image} contentFit="contain"
            onLoad={({ source }) => { if (source.width > 0 && source.height > 0) setRatio(source.width / source.height); }}
            onError={() => setFailed(true)} />
        </View>
      </Pressable>
      {exploring && ratio > 0 && !!details?.length && <View pointerEvents="box-none" style={[styles.absolute, frame]}>
        {details.map((point, index) => <Pressable key={point.text} accessibilityRole="button" accessibilityLabel={`Look up ${point.meaning}`}
          accessibilityState={{ selected: selected === index }} onPress={() => onSelect(index)}
          style={[styles.target, { left: point.x * frame.width, top: point.y * frame.height }]}>
          <View style={[styles.dot, selected === index && [styles.active, { backgroundColor: colors.accent }]]} />
        </Pressable>)}
      </View>}
      {!exploring && <View style={[styles.zoom, { backgroundColor: colors.card }]}>
        <IconButton icon={Maximize2} label="Open full scene" color={colors.text} size={17} onPress={onZoom} />
      </View>}
    </>}
  </View>;
  if (!exploring) return <>
    {picture}
    {beside && onExplore && <Button variant="ghost" icon={ScanSearch} label="Explore photo" onPress={() => onExplore()} />}
  </>;

  const note = compact && !!draft && <View style={styles.draft}>
      <PencilLine size={14} color={colors.muted} />
      <Label style={styles.flex} numberOfLines={1} variant="muted" accessibilityLabel={`Your unsent draft. ${draft}`}>{draft}</Label>
    </View>;
  const definition = item
    ? <View style={[styles.row, styles.explanation]}>
        <View style={styles.flex}>
          <Label accessibilityLiveRegion="polite" accessibilityLabel={`${text}. ${expanded ? item.translation : item.meaning}`} style={type.heading}>{text}</Label>
          <Label variant="muted">{expanded ? item.translation : item.meaning}</Label>
        </View>
        <Button label={expanded ? 'Just the word' : 'Add detail'} variant="ghost" onPress={onToggle} style={styles.action} />
      </View>
    : <Label variant="muted" style={styles.explanation} accessibilityLiveRegion="polite">
        {failed ? 'The picture couldn’t load.' : details ? 'No details identified. You can describe anything you see.' : 'You can browse words for this picture.'}
      </Label>;
  const content = landscape ? <View style={styles.landscape}>
    <View style={styles.flex}>{picture}</View>
    <View style={styles.flex}>{note}{definition}</View>
  </View> : <>
    {note}
    <View style={[styles.row, compact && styles.instruction]}>
      <Label variant="caption" style={styles.flex}>{item ? beside ? 'Choose a detail' : 'Tap a detail or slide below' : 'Your picture'}</Label>
      {beside && <IconButton icon={Maximize2} label="Open full scene" disabled={failed} onPress={onZoom} />}
      {beside && <IconButton icon={X} label="Close picture details" onPress={onClose} />}
    </View>
    {picture}
    {definition}
  </>;
  return <View style={compact ? [styles.panel, { maxHeight: panelHeight, borderColor: colors.border }] : styles.beside}>
    {compact ? <ScrollView keyboardShouldPersistTaps="handled" style={styles.scroll}>{content}</ScrollView> : content}
    {compact && item && details && details.length > 1 && <View style={styles.row}>
      <DetailStrip uri={uri} selected={selected} details={details} onSelect={onSelect} ratio={ratio || 4 / 3} />
      <View style={[styles.round, { backgroundColor: colors.mutedSurface }]}>
        <IconButton icon={ChevronRight} label="Next detail" color={colors.text} onPress={next} />
      </View>
    </View>}
    <View style={[styles.row, styles.actions]}>
      {compact ? <Button variant="secondary" label="Done" onPress={onClose} style={styles.back} />
        : details && details.length > 1 && item && <Button icon={ArrowRight} label="Next detail" variant="ghost" onPress={next} style={styles.action} />}
      {compact && <IconButton icon={Maximize2} label="Open full scene" disabled={failed} onPress={onZoom} />}
      {item ? <Button disabled={disabled} label="Add to draft" onPress={() => onInsert(text)} style={styles.add} />
        : fallback && <Button label="Browse words" icon={Images} variant="secondary" onPress={onWords} style={styles.add} />}
    </View>
  </View>;
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  flex: { flex: 1, minWidth: 0 },
  panel: { alignSelf: 'center', width: '100%', maxWidth: 500, borderTopWidth: StyleSheet.hairlineWidth, paddingTop: 4, paddingBottom: 8 },
  scroll: { flexGrow: 0, flexShrink: 1 },
  beside: { gap: 4 },
  landscape: { flexDirection: 'row', gap: 12 },
  instruction: { paddingVertical: 6 },
  draft: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingTop: 4 },
  image: { width: '100%', height: '100%' },
  canvas: { width: '100%', aspectRatio: 4 / 3, borderRadius: radius.lg, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  absolute: { position: 'absolute' },
  zoom: { position: 'absolute', right: 12, top: 12, borderRadius: radius.pill },
  target: { position: 'absolute', marginTop: -22, marginLeft: -22, width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  dot: { width: 16, height: 16, borderRadius: radius.pill, backgroundColor: '#ffffffaa', borderWidth: 2, borderColor: '#fff',
    boxShadow: '0px 1px 5px #00000066' },
  active: { width: 26, height: 26, borderWidth: 4 },
  tile: { flex: 1, alignItems: 'center', justifyContent: 'center', minHeight: 44 },
  tileBorder: { borderWidth: 2, padding: 2, borderRadius: radius.md },
  round: { borderRadius: radius.pill, minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  explanation: { paddingVertical: 10, gap: 6 },
  action: { paddingHorizontal: 8, minHeight: 44 },
  actions: { paddingTop: 8, gap: 10, justifyContent: 'space-between', flexWrap: 'wrap' },
  back: { minWidth: 72, paddingHorizontal: 12, flexGrow: 1 },
  add: { paddingHorizontal: 12, flexGrow: 2 },
});
