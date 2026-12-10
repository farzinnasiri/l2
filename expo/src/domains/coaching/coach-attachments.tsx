import { useMutation } from 'convex/react';
import { Image } from 'expo-image';
import { getDocumentAsync } from 'expo-document-picker';
import { CameraType, launchCameraAsync, launchImageLibraryAsync, requestCameraPermissionsAsync } from 'expo-image-picker';
import { File } from 'expo-file-system';
import { fetch as expoFetch } from 'expo/fetch';
import { X } from 'lucide-react-native';
import { useRef, useState } from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';
import { api } from '@backend/_generated/api';
import type { Id } from '@backend/_generated/dataModel';
import { compressConversationImage } from '@/domains/coaching/conversation-image-compression';
import type { ActionMenuItem } from '@/components/action-menu';
import { Label, useColors } from '@/components/ui';
import { scaledJpeg } from '@/platform/media/scaled-jpeg';
import { newClientTurnId } from './use-coach-conversation';

export type ImageDraft = { id: string; name: string; uri: string; width: number; height: number };
type Upload = { storageId?: Id<'_storage'>; imageId?: Id<'conversationImages'> };
export const MAX_COACH_ATTACHMENTS = 4;
const maxDimension = 1600;
const supportedTypes = ['image/jpeg', 'image/png', 'image/webp'];

export type BringIntoTalk = 'library' | 'camera' | 'focus';

export function bringIntoTalkItems({ images, focus, full }: { images: boolean; focus: boolean; full: boolean }): ActionMenuItem[] {
  return [
    ...(images ? [{ id: 'library', title: 'Photo Library', sf: 'photo.on.rectangle' as const, disabled: full }] : []),
    ...(images && Platform.OS !== 'web' ? [{ id: 'camera', title: 'Camera', sf: 'camera' as const, disabled: full }] : []),
    ...(focus ? [{ id: 'focus', title: 'Conversation Focus', sf: 'bookmark' as const }] : []),
  ];
}

let imagesForChat: ImageDraft[] = [];

export function handImagesToChat(images: ImageDraft[]) {
  imagesForChat = images.slice(0, MAX_COACH_ATTACHMENTS);
}

export function takeImagesHandedToChat() {
  const images = imagesForChat;
  imagesForChat = [];
  return images;
}

export function useCoachAttachments(profileId: Id<'learningProfiles'>) {
  const generateUrl = useMutation(api.domains.coaching.conversation_images_interface.generateUploadUrl);
  const register = useMutation(api.domains.coaching.conversation_images_interface.register);
  const discard = useMutation(api.domains.coaching.conversation_images_interface.discard);
  const [images, setImages] = useState<ImageDraft[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const working = useRef(false);
  const turn = useRef<string | null>(null);
  const uploaded = useRef(new Map<string, Upload>());

  async function pick(source: 'library' | 'camera' = 'library') {
    const room = MAX_COACH_ATTACHMENTS - images.length;
    if (working.current || !room) return;
    working.current = true; setBusy(true); setError('');
    try {
      if (source === 'camera') {
        const permission = await requestCameraPermissionsAsync();
        if (!permission.granted) {
          setError(permission.canAskAgain ? 'Allow camera access to take a photo.' : 'Allow camera access in Settings to take a photo.');
          return;
        }
        const result = await launchCameraAsync({ mediaTypes: ['images'], cameraType: CameraType.back, quality: 0.85 });
        if (!result.canceled) await prepare(result.assets.slice(0, 1), room, async asset => {
          const file = await scaledJpeg(asset.uri, asset.width, asset.height, maxDimension, 0.8);
          return { id: newClientTurnId(), name: asset.fileName ?? 'Photo', uri: file.uri, width: file.width, height: file.height };
        });
      } else if (Platform.OS === 'web') {
        const result = await getDocumentAsync({ type: supportedTypes, multiple: true, base64: false });
        if (!result.canceled) {
          try {
            await prepare(result.assets, room, async asset => {
              if (!asset.file) throw new Error('Could not open the image.');
              return prepareWebImage(asset.file);
            });
          } finally {
            for (const asset of result.assets) URL.revokeObjectURL(asset.uri);
          }
        }
      } else {
        const result = await launchImageLibraryAsync({ mediaTypes: ['images'], allowsMultipleSelection: true, selectionLimit: room });
        if (!result.canceled) await prepare(result.assets, room, async asset => {
          if (asset.mimeType && !supportedTypes.includes(asset.mimeType)) throw new Error('Use a JPEG, PNG, or WebP image.');
          const file = await scaledJpeg(asset.uri, asset.width, asset.height, maxDimension, 0.8);
          return { id: newClientTurnId(), name: asset.fileName ?? 'Image', uri: file.uri, width: file.width, height: file.height };
        });
      }
    } catch { setError(source === 'camera' ? 'Could not open the camera. Try again.' : 'Could not open the image picker. Try again.'); }
    finally { working.current = false; setBusy(false); }
  }

  async function prepare<Source,>(sources: Source[], room: number, one: (source: Source) => Promise<ImageDraft>) {
    const prepared: ImageDraft[] = [];
    let failure = '';
    let overflow = false;
    for (const source of sources) {
      if (prepared.length === room) {
        overflow = true;
        break;
      }
      try { prepared.push(await one(source)); }
      catch (cause) { failure ||= cause instanceof Error ? cause.message : 'Could not prepare that image.'; }
    }
    setImages(previous => [...previous, ...prepared].slice(0, MAX_COACH_ATTACHMENTS));
    setError([failure, overflow && `You can add up to ${MAX_COACH_ATTACHMENTS} images to one message.`].filter(Boolean).join(' '));
  }

  async function addDroppedImages(files: globalThis.File[]) {
    if (Platform.OS !== 'web' || working.current || !files.length) return;
    working.current = true;
    setBusy(true);
    setError('');
    try { await prepare(files, MAX_COACH_ATTACHMENTS - images.length, prepareWebImage); }
    finally { working.current = false; setBusy(false); }
  }

  function turnId() { return turn.current ??= newClientTurnId(); }

  async function upload(list = images) {
    if (working.current || !list.length) return null;
    working.current = true; setBusy(true); setError('');
    const clientTurnId = turnId();
    const imageIds: Id<'conversationImages'>[] = [];
    try {
      for (const photo of list) {
        const cached = uploaded.current.get(photo.id);
        let storageId = cached?.storageId;
        if (!storageId) {
          const data = Platform.OS === 'web' ? await (await fetch(photo.uri)).blob() : new File(photo.uri);
          if (data.size > 4_000_000) throw new Error('Choose an image under 4 MB.');
          const url = await generateUrl({ learningProfileId: profileId });
          const send = Platform.OS === 'web' ? fetch : expoFetch;
          const response = await send(url, { method: 'POST', body: data, headers: {
            'Content-Type': Platform.OS === 'web' ? data.type || 'image/jpeg' : 'image/jpeg',
          } });
          if (!response.ok) throw new Error('Image upload failed. Try again.');
          const result = await response.json() as { storageId?: Id<'_storage'> };
          if (!result.storageId) throw new Error('Image upload failed. Try again.');
          storageId = result.storageId;
          uploaded.current.set(photo.id, { storageId });
        }
        const imageId = cached?.imageId ?? await register({ learningProfileId: profileId, storageId, clientTurnId,
          fileName: photo.name, width: photo.width, height: photo.height });
        uploaded.current.set(photo.id, { storageId, imageId });
        imageIds.push(imageId);
      }
      return { imageIds, clientTurnId };
    } catch (failure) {
      setError(failure instanceof Error && !failure.message.includes('[CONVEX') ? failure.message : 'Image upload failed. Try again.');
      return null;
    } finally { working.current = false; setBusy(false); }
  }

  function remove(photo: ImageDraft) {
    if (working.current) return;
    const cached = uploaded.current.get(photo.id);
    if (cached?.imageId) void discard({ imageId: cached.imageId }).catch(() => {});
    uploaded.current.delete(photo.id);
    setImages(current => current.filter(image => image.id !== photo.id));
  }

  function resetUploads(sent: boolean) {
    if (!sent) uploaded.current.forEach(({ imageId }) => { if (imageId) void discard({ imageId }).catch(() => {}); });
    uploaded.current.clear();
    turn.current = null;
    setError('');
  }

  function clear(sent: boolean) {
    resetUploads(sent);
    setImages([]);
  }

  function adopt(list: ImageDraft[]) {
    setImages(list.slice(0, MAX_COACH_ATTACHMENTS));
  }

  return { images, busy, error, pick, addDroppedImages, upload, turnId, remove, clear, resetUploads, adopt };
}

async function prepareWebImage(source: globalThis.File): Promise<ImageDraft> {
  const { file, width, height } = await compressConversationImage(source);
  const uri = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => typeof reader.result === 'string' ? resolve(reader.result) : reject(new Error('Could not open the image.'));
    reader.onerror = () => reject(new Error('Could not open the image.'));
    reader.readAsDataURL(file);
  });
  return { id: newClientTurnId(), name: file.name, uri, width, height };
}

export function CoachAttachmentPreview({ attachments }: { attachments: ReturnType<typeof useCoachAttachments> }) {
  const colors = useColors();
  return <>
    {!!attachments.error && <Label color={colors.danger} variant="caption">{attachments.error}</Label>}
    {attachments.images.length > 0 && <View style={styles.preview}>
      {attachments.images.map(photo => <View key={photo.id} style={styles.thumbnail}>
        <Image source={photo.uri} alt={photo.name} contentFit="cover" style={styles.image} />
        <Pressable accessibilityRole="button" accessibilityLabel={`Remove ${photo.name}`} disabled={attachments.busy}
          onPress={() => attachments.remove(photo)} style={styles.removeTarget}>
          <View style={[styles.remove, { backgroundColor: colors.card }]}><X size={13} color={colors.text} /></View>
        </Pressable>
      </View>)}
    </View>}
  </>;
}

const styles = StyleSheet.create({
  preview: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingTop: 6, paddingHorizontal: 8 },
  thumbnail: { width: 64, height: 64 },
  image: { width: '100%', height: '100%', borderRadius: 12 },
  removeTarget: { position: 'absolute', right: 0, top: 0, width: 44, height: 44, alignItems: 'flex-end', padding: 3 },
  remove: { width: 22, height: 22, borderRadius: 11, justifyContent: 'center', alignItems: 'center' },
});
