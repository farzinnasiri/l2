import { Image } from 'expo-image';
import { Images, Maximize2, X } from 'lucide-react-native';
import { useRef, useState, type ComponentRef } from 'react';
import { Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';
import Animated, { FadeIn, FadeOut, ReduceMotion } from 'react-native-reanimated';
import { Sheet } from '@/components/sheet';
import { IconButton, Label, useColors } from '@/components/ui';
import { createWideEvent } from '@shared/observability/wide-events';
import type { SceneDescriptionInteraction } from '@/domains/scene-description/scene-description-observability';
import { motionTiming } from '@/theme/motion';
import { sceneDescriptionStyle } from '@shared/scene-description/model';
import type { FunctionReturnType } from 'convex/server';
import type { api } from '@backend/_generated/api';

type SceneDescriptionSession = NonNullable<FunctionReturnType<typeof api.domains.scene_description.interface.get>>;

const timing = motionTiming('ui');
const lensIn = FadeIn.duration(timing.duration).easing(timing.easing).reduceMotion(ReduceMotion.System);
const lensOut = FadeOut.duration(timing.duration).easing(timing.easing).reduceMotion(ReduceMotion.System);

export function useSceneControls(scene: SceneDescriptionSession | undefined) {
  const colors = useColors();
  const { width, height } = useWindowDimensions();
  const [viewer, setViewer] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const lensReported = useRef(false);
  const imageUrl = scene?.imageUrl;
  const title = scene?.plan?.title ?? 'Generated Scene';
  const altText = scene?.plan?.altText ?? 'Generated scene to describe';
  const styleName = scene && sceneDescriptionStyle(scene.style).label;
  const isWide = width >= 1280;

  function record(action: SceneDescriptionInteraction) {
    if (!scene) return;
    createWideEvent('scene_description_interaction').set('event.source', 'client')
      .set('scene.action', action).set('scene.id', scene._id)
      .set('scene.reference_layout', isWide ? 'sidecar' : 'shelf').success().emit();
  }

  function openViewer() { record('viewer_opened'); setViewer(true); }
  function closeViewer() { record('viewer_closed'); setViewer(false); }

  function image(fit: 'cover' | 'contain') {
    return imageUrl ? <Image source={{ uri: imageUrl }} contentFit={fit} alt={altText} style={styles.image} />
      : <View style={[styles.image, styles.unavailable]}><Images color={colors.muted} size={32} /></View>;
  }

  const reference = <View style={[styles.figure, { backgroundColor: colors.card, borderColor: colors.border }]}>
    <Pressable accessibilityLabel="Open full scene" accessibilityRole="button" disabled={!imageUrl} onPress={openViewer}
      style={[styles.canvas, { backgroundColor: colors.mutedSurface }]}>
      {image('cover')}
      {!!imageUrl && <View pointerEvents="none" style={[styles.maximize, { backgroundColor: colors.card }]}><Maximize2 color={colors.text} size={16} /></View>}
    </Pressable>
    <View style={[styles.caption, { borderColor: colors.border }]}>
      <Label variant="caption" style={styles.title}>{title}</Label>
      <Label variant="caption">{styleName}</Label>
    </View>
  </View>;

  const lens = imageUrl && <Animated.View entering={lensIn} exiting={lensOut} ref={(node: ComponentRef<typeof View> | null) => {
    if (!node || lensReported.current) return;
    lensReported.current = true;
    record('lens_shown');
  }}
    style={[styles.lens, isWide && [styles.wideLens, { width: width >= 1440 ? 288 : 224 }], collapsed && styles.collapsed,
      { backgroundColor: colors.card, borderColor: colors.border }]}>
    {collapsed ? <IconButton icon={Images} label="Show scene reference" onPress={() => { record('lens_restored'); setCollapsed(false); }} /> : <>
      <Pressable accessibilityRole="button" accessibilityLabel="Open full scene" style={[styles.thumbnail, isWide && styles.wideThumbnail]} onPress={openViewer}>
        {image('cover')}
      </Pressable>
      <View style={[styles.lensCopy, isWide && styles.wideCopy]}>
        <Label numberOfLines={1} style={styles.title}>{title}</Label>
        <Label variant="caption">Keep the scene in view</Label>
      </View>
      <Pressable accessibilityRole="button" accessibilityLabel="Collapse scene reference"
        onPress={() => { record('lens_collapsed'); setCollapsed(true); }}
        style={[styles.closeLens, isWide && [styles.closeWideLens, { backgroundColor: colors.background + 'e6' }]]}>
        <X size={16} color={colors.muted} />
      </Pressable>
    </>}
  </Animated.View>;

  const viewerWidth = Math.max(120, Math.min(width - 32, (height - 112) * 4 / 3));
  return {
    reference,
    lens,
    isWide,
    viewer: <Sheet open={viewer} title={title} onClose={closeViewer} variant="adaptive" maxWidth={viewerWidth}
      bodyStyle={{ paddingHorizontal: 0 }}>
      <View style={[styles.canvas, { backgroundColor: colors.mutedSurface }]}>{image('contain')}</View>
      <Label variant="caption">{styleName}</Label>
    </Sheet>,
  };
}

const styles = StyleSheet.create({
  figure: { borderWidth: 1, borderRadius: 28, overflow: 'hidden' },
  canvas: { width: '100%', aspectRatio: 4 / 3 },
  image: { width: '100%', height: '100%' },
  unavailable: { alignItems: 'center', justifyContent: 'center' },
  maximize: { position: 'absolute', right: 12, top: 12, width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  caption: { borderTopWidth: StyleSheet.hairlineWidth, flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 16, paddingVertical: 10, gap: 8 },
  title: { flexShrink: 1, fontFamily: 'Inter-SemiBold' },
  lens: { width: '100%', maxWidth: 448, alignSelf: 'center', minHeight: 74, borderRadius: 20, borderWidth: 1, padding: 6,
    flexDirection: 'row', alignItems: 'center', gap: 8, boxShadow: '0px 8px 24px rgba(0, 0, 0, 0.12)' },
  wideLens: { alignSelf: 'flex-end', flexDirection: 'column', alignItems: 'stretch', padding: 8, gap: 10 },
  collapsed: { width: 48, minHeight: 48, padding: 1, alignSelf: 'flex-end', borderRadius: 24 },
  thumbnail: { width: 84, height: 60, borderRadius: 12, overflow: 'hidden' },
  wideThumbnail: { width: '100%', height: 'auto', aspectRatio: 4 / 3 },
  wideCopy: { flex: 0, paddingHorizontal: 4, paddingBottom: 4 },
  closeLens: { width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center' },
  closeWideLens: { position: 'absolute', top: 8, right: 8, width: 40, height: 40 },
  lensCopy: { minWidth: 0, flex: 1 },
});
