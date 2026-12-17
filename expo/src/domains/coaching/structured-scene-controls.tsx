import { Image } from 'expo-image';
import { Images, PanelLeftClose, PanelLeftOpen, X } from 'lucide-react-native';
import { useEffect, useEffectEvent, useRef, useState, type ReactNode } from 'react';
import { BackHandler, Platform, Pressable, StyleSheet, View } from 'react-native';
import { ImageViewer } from '@/components/image-viewer';
import { IconButton, Label, useColors } from '@/components/ui';
import { haptic } from '@/platform/haptics';
import { createWideEvent } from '@shared/observability/wide-events';
import type { SceneDescriptionInteraction } from '@/domains/scene-description/scene-description-observability';
import { useSessionAside } from './structured-ui';
import { ScenePhoto } from './scene-photo';
import type { FunctionReturnType } from 'convex/server';
import type { api } from '@backend/_generated/api';

type SceneDescriptionSession = NonNullable<FunctionReturnType<typeof api.domains.scene_description.interface.get>>;

type PhotoActions = {
  draft: string;
  disabled: boolean;
  onOpenPhoto: () => void;
  onClosePhoto: () => void;
  onInsert: (text: string) => boolean;
  onWords?: () => void;
};

export function useSceneControls(scene: SceneDescriptionSession | undefined, actions: PhotoActions) {
  const colors = useColors();
  const [viewer, setViewer] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [passed, setPassed] = useState(false);
  const [besideHidden, setBesideHidden] = useState(false);
  const [exploring, setExploring] = useState<string>();
  const [selected, setSelected] = useState(0);
  const [expanded, setExpanded] = useState(false);
  const roomBeside = useSessionAside();
  const beside = roomBeside && !besideHidden;
  const lensReported = useRef(false);
  const imageUrl = scene?.imageUrl;
  const title = scene?.plan?.title ?? 'Describe a scene';
  const altText = scene?.plan?.altText ?? 'Generated scene to describe';
  const available = !!imageUrl && scene.status === 'ready';
  const photoOpen = available && exploring === scene._id;

  function record(action: SceneDescriptionInteraction) {
    if (!scene) return;
    createWideEvent('scene_description_interaction').set('event.source', 'client')
      .set('scene.action', action).set('scene.id', scene._id)
      .set('scene.reference_layout', beside ? 'beside' : 'shelf').success().emit();
  }

  function openViewer() { record('viewer_opened'); setViewer(true); }
  function closeViewer() { record('viewer_closed'); setViewer(false); }

  function openPhoto(index?: number) {
    if (!available || !scene || actions.disabled) return;
    if (roomBeside) setBesideHidden(false);
    if (!photoOpen) {
      actions.onOpenPhoto();
      haptic('light');
      setExploring(scene._id);
      record('photo_opened');
    }
    if (index !== undefined || !scene.photoDetails?.[selected]) {
      setSelected(index ?? 0);
      setExpanded(false);
    }
  }

  function closePhoto() {
    if (!photoOpen) return;
    setExploring(undefined);
    record('photo_closed');
    if (!beside) actions.onClosePhoto();
  }

  const dismiss = useEffectEvent(closePhoto);
  useEffect(() => {
    if (!photoOpen || viewer) return;
    if (Platform.OS === 'web') {
      function escape(event: KeyboardEvent) {
        if (event.key !== 'Escape' || event.defaultPrevented || event.isComposing || document.querySelector('[aria-modal="true"], [role="menu"]')) return;
        event.preventDefault();
        event.stopPropagation();
        dismiss();
      }
      window.addEventListener('keydown', escape);
      return () => window.removeEventListener('keydown', escape);
    }
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => { dismiss(); return true; });
    return () => subscription.remove();
  }, [photoOpen, viewer]);

  function onReferencePassed(visible: boolean) {
    if (visible && imageUrl && !lensReported.current) {
      lensReported.current = true;
      record('lens_shown');
    }
    setPassed(visible);
  }

  const picture = imageUrl ? <ScenePhoto key={scene.imageStorageId} uri={imageUrl} alt={altText}
    details={scene.photoDetails} draft={actions.draft} beside={beside} exploring={photoOpen} selected={selected}
    disabled={actions.disabled} expanded={expanded} onExplore={available && !actions.disabled ? openPhoto : undefined}
    onZoom={openViewer} onClose={closePhoto}
    onSelect={index => {
      if (index === selected) return;
      setSelected(index);
      setExpanded(false);
      haptic('selection');
    }}
    onToggle={() => { setExpanded(!expanded); haptic('selection'); }}
    onWords={actions.onWords && !actions.disabled ? () => { closePhoto(); actions.onWords?.(); } : undefined}
    onInsert={text => {
      if (!actions.onInsert(text)) return;
      record(expanded ? 'photo_phrase_added' : 'photo_word_added');
      if (!beside) setExploring(undefined);
    }} /> : <View style={[styles.missing, { backgroundColor: colors.mutedSurface }]}>
      <Images color={colors.muted} size={24} /><Label variant="muted">Picture unavailable</Label>
    </View>;

  const lens = !beside && !photoOpen && passed && imageUrl && (collapsed
    ? <IconButton icon={Images} label="Show scene reference" onPress={() => { record('lens_restored'); setCollapsed(false); }} />
    : <View style={styles.lens}>
        <Pressable accessibilityRole="button" accessibilityLabel="Open full scene" style={styles.thumbnail} onPress={openViewer}>
          <Image source={imageUrl} contentFit="cover" alt={altText} style={styles.image} />
        </Pressable>
        <IconButton icon={X} size={15} label="Collapse scene reference" onPress={() => { record('lens_collapsed'); setCollapsed(true); }} />
      </View>);

  return {
    title, lens, onReferencePassed, beside, openPhoto, closePhoto, photoOpen,
    photoPanel: photoOpen && !beside ? picture : null,
    reference: beside || photoOpen ? undefined : <View style={styles.figure}>{picture}</View>,
    aside: (notes: ReactNode) => beside ? <>{picture}{notes}</> : undefined,
    layoutToggle: roomBeside && <IconButton icon={beside ? PanelLeftClose : PanelLeftOpen} size={18}
      label={beside ? 'Hide the picture column' : 'Show the picture beside the chat'}
      onPress={() => {
        if (beside) closePhoto();
        record(beside ? 'beside_hidden' : 'beside_shown');
        setBesideHidden(beside);
      }} />,
    open: imageUrl ? openViewer : undefined,
    viewer: viewer && imageUrl && <ImageViewer uri={imageUrl} alt={altText} onClose={closeViewer} />,
  };
}

const styles = StyleSheet.create({
  figure: { width: '100%', maxWidth: 480, alignSelf: 'center' },
  missing: { width: '100%', minHeight: 88, gap: 6, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  image: { width: '100%', height: '100%' },
  lens: { flexDirection: 'row', alignItems: 'center' },
  thumbnail: { width: 60, height: 45, borderRadius: 10, overflow: 'hidden' },
});
