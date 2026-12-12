import { Image } from 'expo-image';
import { Images, Maximize2, PanelLeftClose, PanelLeftOpen, X } from 'lucide-react-native';
import { useRef, useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { ImageViewer } from '@/components/image-viewer';
import { IconButton, Label, useColors } from '@/components/ui';
import { createWideEvent } from '@shared/observability/wide-events';
import type { SceneDescriptionInteraction } from '@/domains/scene-description/scene-description-observability';
import { useSessionAside } from './structured-ui';
import { sceneDescriptionStyle } from '@shared/scene-description/model';
import type { FunctionReturnType } from 'convex/server';
import type { api } from '@backend/_generated/api';

type SceneDescriptionSession = NonNullable<FunctionReturnType<typeof api.domains.scene_description.interface.get>>;

export function useSceneControls(scene: SceneDescriptionSession | undefined) {
  const colors = useColors();
  const [viewer, setViewer] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [passed, setPassed] = useState(false);
  const [besideHidden, setBesideHidden] = useState(false);
  const roomBeside = useSessionAside();
  const beside = roomBeside && !besideHidden;
  const lensReported = useRef(false);
  const imageUrl = scene?.imageUrl;
  const title = scene?.plan?.title ?? 'Describe a scene';
  const altText = scene?.plan?.altText ?? 'Generated scene to describe';

  function record(action: SceneDescriptionInteraction) {
    if (!scene) return;
    createWideEvent('scene_description_interaction').set('event.source', 'client')
      .set('scene.action', action).set('scene.id', scene._id)
      .set('scene.reference_layout', beside ? 'beside' : 'shelf').success().emit();
  }

  function openViewer() { record('viewer_opened'); setViewer(true); }
  function closeViewer() { record('viewer_closed'); setViewer(false); }

  function onReferencePassed(visible: boolean) {
    if (visible && imageUrl && !lensReported.current) {
      lensReported.current = true;
      record('lens_shown');
    }
    setPassed(visible);
  }

  const picture = <View style={[styles.figure, beside && styles.figureBeside]}>
    <Pressable accessibilityLabel="Open full scene" accessibilityRole="button" disabled={!imageUrl} onPress={openViewer}
      style={[styles.canvas, { backgroundColor: colors.mutedSurface }]}>
      {imageUrl ? <Image source={imageUrl} contentFit="contain" alt={altText} style={styles.image} />
        : <Images color={colors.muted} size={32} />}
      {!!imageUrl && <View pointerEvents="none" style={[styles.maximize, { backgroundColor: colors.card }]}><Maximize2 color={colors.text} size={16} /></View>}
    </Pressable>
    {scene && <Label variant="caption">{sceneDescriptionStyle(scene.style).label}</Label>}
  </View>;

  const lens = !beside && passed && imageUrl && (collapsed
    ? <IconButton icon={Images} label="Show scene reference" onPress={() => { record('lens_restored'); setCollapsed(false); }} />
    : <View style={styles.lens}>
        <Pressable accessibilityRole="button" accessibilityLabel="Open full scene" style={styles.thumbnail} onPress={openViewer}>
          <Image source={imageUrl} contentFit="cover" alt={altText} style={styles.image} />
        </Pressable>
        <IconButton icon={X} size={15} label="Collapse scene reference" onPress={() => { record('lens_collapsed'); setCollapsed(true); }} />
      </View>);

  return {
    title, lens, onReferencePassed,
    /** Above the conversation; replaced by `aside` when the picture sits beside it. */
    reference: beside ? undefined : picture,
    aside: (notes: ReactNode) => beside ? <>{picture}{notes}</> : undefined,
    layoutToggle: roomBeside && <IconButton icon={beside ? PanelLeftClose : PanelLeftOpen} size={18}
      label={beside ? 'Hide the picture column' : 'Show the picture beside the chat'}
      onPress={() => { record(beside ? 'beside_hidden' : 'beside_shown'); setBesideHidden(beside); }} />,
    open: imageUrl ? openViewer : undefined,
    viewer: viewer && imageUrl && <ImageViewer uri={imageUrl} alt={altText} onClose={closeViewer} />,
  };
}

const styles = StyleSheet.create({
  figure: { width: '100%', maxWidth: 480, alignSelf: 'center', gap: 6 },
  figureBeside: { maxWidth: undefined },
  canvas: { width: '100%', aspectRatio: 4 / 3, borderRadius: 16, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  image: { width: '100%', height: '100%' },
  maximize: { position: 'absolute', right: 12, top: 12, width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  lens: { flexDirection: 'row', alignItems: 'center' },
  thumbnail: { width: 60, height: 45, borderRadius: 10, overflow: 'hidden' },
});
