import { useAuth } from '@clerk/expo';
import { getDocumentAsync } from 'expo-document-picker';
import { File } from 'expo-file-system';
import { Image } from 'expo-image';
import { CameraType, launchCameraAsync, launchImageLibraryAsync, requestCameraPermissionsAsync } from 'expo-image-picker';
import { fetch as expoFetch } from 'expo/fetch';
import { useEffect, useRef, useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, TextInput, View, useWindowDimensions } from 'react-native';
import { ArrowLeft, ArrowRight, Camera, Check, FileText, Images, ScanText, Sparkles, X } from 'lucide-react-native';
import type { Id } from '@backend/_generated/dataModel';
import { READING_IMPORT_LIMITS } from '@backend/domains/reading/import_config';
import type { ReadingImportKind } from '@backend/domains/reading/model';
import { Button, Card, Label, useColors } from '@/components/ui';
import { Sheet } from '@/components/sheet';
import { useInteractionSound } from '@/platform/audio/interaction-sound';
import { ReadingIcon, ReadingProgress } from './reading-tile';
import { scaledJpeg } from '@/platform/media/scaled-jpeg';

type PickedFile = { name: string; data: Blob; size: number; preview?: string };
const sources = [
  { kind: 'images', label: 'Photos', Icon: Images },
  { kind: 'text', label: 'Text', Icon: FileText },
  { kind: 'pdf', label: 'PDF', Icon: FileText },
] as const;

export function ReadingImport({ open, learningProfileId, onImported, onClose, onDismissDraft }: {
  open: boolean;
  learningProfileId: Id<'learningProfiles'>;
  onImported: (id: string) => void;
  onClose: () => void;
  onDismissDraft?: () => void;
}) {
  const colors = useColors();
  const { width } = useWindowDimensions();
  const wide = width >= 640;
  const play = useInteractionSound();
  const { getToken, sessionClaims } = useAuth();
  const [kind, setKind] = useState<ReadingImportKind>('images');
  const [text, setText] = useState('');
  const [photos, setPhotos] = useState<PickedFile[]>([]);
  const [pdf, setPdf] = useState<PickedFile[]>([]);
  const files = kind === 'images' ? photos : pdf;
  const blobPreviews = useRef(new Set<string>());
  useEffect(() => {
    const current = new Set([...photos, ...pdf].map((file) => file.preview));
    for (const uri of blobPreviews.current) {
      if (!current.has(uri)) {
        URL.revokeObjectURL(uri);
        blobPreviews.current.delete(uri);
      }
    }
  }, [pdf, photos]);
  useEffect(() => {
    const previews = blobPreviews.current;
    return () => { for (const uri of previews) URL.revokeObjectURL(uri); };
  }, []);
  const [busy, setBusy] = useState<'picker' | 'upload' | null>(null);
  const [error, setError] = useState('');
  const pending = useRef(false);
  const [importedId, setImportedId] = useState<string | null>(null);
  function resetImport() {
    setKind('images');
    setPhotos([]);
    setPdf([]);
    setText('');
    setError('');
  }
  function finishImport() {
    if (!importedId) return;
    setImportedId(null);
    resetImport();
    play('hero.complete');
    onImported(importedId);
  }

  async function pick(camera = false) {
    if (pending.current || kind === 'text') return;
    pending.current = true;
    setBusy('picker');
    setError('');
    try {
      let picked: PickedFile[];
      if (kind === 'pdf') {
        const result = await getDocumentAsync({ type: 'application/pdf', copyToCacheDirectory: true, base64: false });
        if (result.canceled) return;
        const asset = result.assets[0];
        if (!asset) return;
        const data = asset.file ?? new File(asset.uri);
        picked = [{ name: asset.name, size: asset.size ?? data.size, data }];
        if (Platform.OS === 'web' && asset.uri.startsWith('blob:')) URL.revokeObjectURL(asset.uri);
      } else {
        if (camera && Platform.OS !== 'web') {
          const permission = await requestCameraPermissionsAsync();
          if (!permission.granted) {
            throw new Error(permission.canAskAgain ? 'Allow camera access to take a photo.' : 'Allow camera access in Settings to take a photo.');
          }
        }
        const result = camera
          ? await launchCameraAsync({ mediaTypes: ['images'], cameraType: CameraType.back, quality: 0.85 })
          : await launchImageLibraryAsync({
            mediaTypes: ['images'], allowsMultipleSelection: true,
            selectionLimit: READING_IMPORT_LIMITS.maxImages, quality: 0.85,
          });
        if (result.canceled) return;
        if (Platform.OS === 'web') {
          for (const asset of result.assets) if (asset.uri.startsWith('blob:')) blobPreviews.current.add(asset.uri);
        }
        if (result.assets.length > READING_IMPORT_LIMITS.maxImages) throw new Error('Choose up to five photos.');
        picked = [];
        for (const [index, asset] of result.assets.entries()) {
          const original = asset.file ?? new File(asset.uri);
          const size = asset.fileSize ?? original.size;
          const name = asset.fileName ?? `photo-${index + 1}`;
          const imageType = asset.mimeType ?? original.type;
          if (size <= READING_IMPORT_LIMITS.maxImageBytes && !/image\/(?:heic|heif)/i.test(imageType)) {
            picked.push({ name, size, data: original, preview: asset.uri });
          } else {
            const photo = await scaledJpeg(asset.uri, asset.width, asset.height, 2800, 0.88);
            if (Platform.OS === 'web' && photo.uri.startsWith('blob:')) blobPreviews.current.add(photo.uri);
            const data = Platform.OS === 'web' ? await (await fetch(photo.uri)).blob() : new File(photo.uri);
            picked.push({ name: `${name.replace(/\.[^.]+$/, '')}.jpg`, size: data.size, data, preview: photo.uri });
          }
        }
      }

      if (camera) picked = [...files, ...picked];
      if (picked.length > READING_IMPORT_LIMITS.maxImages) throw new Error('Choose up to five photos.');
      const maximum = kind === 'pdf' ? READING_IMPORT_LIMITS.maxPdfBytes : READING_IMPORT_LIMITS.maxImageBytes;
      if (picked.some(file => file.size > maximum)) throw new Error(kind === 'pdf' ? 'Choose a PDF under 15 MB.' : 'Each photo must be under 5 MB.');
      if (picked.reduce((total, file) => total + file.size, 0) >= READING_IMPORT_LIMITS.maxRequestBytes) {
        throw new Error('Choose photos totaling less than 20 MB.');
      }
      if (kind === 'images') setPhotos(picked);
      else setPdf(picked);
    } catch (failure) {
      play('notification.warning');
      setError(failure instanceof Error ? failure.message : 'Could not open that file.');
    } finally {
      pending.current = false;
      setBusy(null);
    }
  }

  function movePhoto(index: number, next: number) {
    setPhotos((current) => {
      const reordered = [...current];
      [reordered[index], reordered[next]] = [reordered[next], reordered[index]];
      return reordered;
    });
  }

  async function submit() {
    if (pending.current || (kind === 'text' ? !text.trim() : !files.length)) return;
    pending.current = true;
    setBusy('upload');
    setError('');
    try {
      const siteUrl = process.env.EXPO_PUBLIC_CONVEX_SITE_URL
        ?? process.env.EXPO_PUBLIC_CONVEX_URL?.replace(/\.convex\.cloud\/?$/, '.convex.site');
      if (!siteUrl) throw new Error('Reading import is unavailable on this deployment.');
      const token = await getToken(sessionClaims?.aud === 'convex' ? {} : { template: 'convex' });
      if (!token) throw new Error('Sign in again to import a Reading.');
      const body = new FormData();
      body.append('learningProfileId', learningProfileId);
      body.append('kind', kind);
      if (kind === 'text') body.append('text', text.trim());
      else for (const file of files) body.append('files', file.data, file.name);
      const send = Platform.OS === 'web' ? globalThis.fetch : expoFetch;
      const url = new URL('/reading-import', siteUrl).toString();
      const sendImport = () => send(url, {
        method: 'POST', headers: { Authorization: `Bearer ${token}` }, body,
      });
      let response = await sendImport().catch(() => null);
      if (!response || response.status >= 500) {
        await new Promise((resolve) => setTimeout(resolve, 750));
        response = await sendImport().catch(() => null);
      }
      const result = await response?.json().catch(() => null) as { readingId?: unknown; error?: unknown } | null;
      if (!response?.ok || typeof result?.readingId !== 'string') {
        throw new Error(typeof result?.error === 'string' ? result.error : 'Could not prepare this Reading. Try again.');
      }
      setImportedId(result.readingId);
      onClose();
    } catch (failure) {
      play('notification.error');
      setError(failure instanceof Error ? failure.message : 'Could not prepare this Reading. Try again.');
    } finally {
      pending.current = false;
      setBusy(null);
    }
  }


  const preparing = busy === 'upload' || importedId !== null;
  const title = preparing ? 'Making your reading' : 'Add a reading';
  return (
    <Sheet open={open && !importedId} title={title} variant="adaptive" maxWidth={576} dismissible={!busy && !importedId}
      closeLabel="Close reading import" onClose={() => { onDismissDraft?.(); onClose(); }} onClosed={finishImport}
      headerStyle={[styles.header, wide && styles.headerWide, { borderBottomColor: colors.border + '99' }]}
      bodyStyle={[styles.body, wide && styles.bodyWide]}
      footerStyle={[styles.prepareFooter, wide && styles.bodyWide]}
      footer={!preparing && <Button label="Prepare reading" style={styles.prepare}
        disabled={!!busy || (kind === 'text' ? !text.trim() : files.length === 0)} onPress={() => void submit()} />}
      heading={<View style={styles.heading}>
        <Label variant="heading">{title}</Label>
        <Label variant="muted">{preparing
          ? 'We’ll open it as soon as it’s ready.'
          : 'Turn photos, pasted text, or a short PDF into an L2 reading.'}</Label>
      </View>}>
      {preparing ? <ProcessingPanel kind={kind} fileCount={files.length} /> : <>
        <View style={styles.choices}>
          {sources.map(({ kind: value, label, Icon }) => (
            <Pressable key={value} accessibilityRole="button" accessibilityState={{ selected: kind === value }}
              disabled={!!busy} onPress={() => { setKind(value); setError(''); }}
              style={({ pressed }) => [styles.choice, {
                borderColor: kind === value ? colors.accent : colors.border,
                backgroundColor: kind === value ? colors.accent + '1a' : colors.background,
                opacity: pressed ? 0.78 : 1,
              }]}>
              <Icon size={20} color={kind === value ? colors.accent : colors.text} />
              <Label color={kind === value ? colors.accent : colors.text} style={styles.actionLabel}>{label}</Label>
            </Pressable>
          ))}
        </View>
        {kind === 'text' ? (
          <View style={styles.fields}>
            <TextInput accessibilityLabel="Reading text" multiline editable={!busy}
              placeholder="Paste an article, blog post, or other target-language text…"
              placeholderTextColor={colors.muted} value={text} onChangeText={setText}
              maxLength={READING_IMPORT_LIMITS.maxTextCharacters}
              style={[styles.input, { color: colors.text, backgroundColor: colors.card, borderColor: colors.border }]} />
            <Label variant="caption" style={styles.count}>
              {text.length.toLocaleString()} / {READING_IMPORT_LIMITS.maxTextCharacters.toLocaleString()}
            </Label>
          </View>
        ) : kind === 'pdf' ? (
          <View style={styles.fields}>
            <FileChoice label="Choose PDF" Icon={FileText} disabled={!!busy} onPress={() => void pick()} />
            <Label variant="caption">{files[0]?.name ?? `One PDF, up to ${READING_IMPORT_LIMITS.maxPdfPages} pages.`}</Label>
          </View>
        ) : (
          <View style={styles.fields}>
            <View style={styles.choices}>
              <FileChoice label="Take photo" Icon={Camera} disabled={!!busy || files.length >= READING_IMPORT_LIMITS.maxImages} onPress={() => void pick(true)} />
              <FileChoice label="Choose photos" Icon={Images} disabled={!!busy} onPress={() => void pick()} />
            </View>
            <Label variant="caption">{files.length
              ? `${files.length} photo${files.length === 1 ? '' : 's'} selected`
              : `Up to ${READING_IMPORT_LIMITS.maxImages} photos, in reading order.`}</Label>
            {files.length > 0 && (
              <Card variant="quiet" style={styles.photos}>
                <View style={styles.photoHeading}>
                  <View style={{ flex: 1 }}>
                    <Label style={styles.actionLabel}>Ready in page order</Label>
                    <Label variant="caption">{files.length} photo{files.length === 1 ? '' : 's'} · {formatFileSize(files.reduce((total, file) => total + file.size, 0))}</Label>
                  </View>
                  <Label variant="caption" style={[styles.fileCount, { backgroundColor: colors.background }]}>{files.length} / {READING_IMPORT_LIMITS.maxImages}</Label>
                </View>
                <ScrollView horizontal keyboardShouldPersistTaps="handled" contentContainerStyle={styles.photoRow}>
                  {files.map((file, index) => (
                    <View key={`${file.preview}:${index}`} style={styles.photoItem}>
                      <View>
                        <Image source={file.preview} style={styles.preview} contentFit="cover" accessible alt={`Photo ${index + 1} preview`} />
                        <Label style={[styles.page, { backgroundColor: colors.background }]}>{index + 1}</Label>
                      </View>
                      <View style={styles.photoActions}>
                        <ReadingIcon label={`Move photo ${index + 1} earlier`} Icon={ArrowLeft} disabled={!!busy || index === 0} onPress={() => movePhoto(index, index - 1)} />
                        <ReadingIcon label={`Move photo ${index + 1} later`} Icon={ArrowRight} disabled={!!busy || index === files.length - 1} onPress={() => movePhoto(index, index + 1)} />
                        <ReadingIcon label={`Remove photo ${index + 1}`} Icon={X} disabled={!!busy}
                          onPress={() => setPhotos((current) => current.filter((_, position) => index !== position))} />
                      </View>
                    </View>
                  ))}
                </ScrollView>
              </Card>
            )}
          </View>
        )}
        {!!(text || photos.length > 0 || pdf.length > 0) && <Button label="Clear draft" variant="ghost" disabled={!!busy} onPress={resetImport} />}
        {!!error && <View accessibilityLiveRegion="polite"><Label color={colors.danger}>{error}</Label></View>}
      </>}
    </Sheet>
  );
}

function FileChoice({ Icon, label, disabled, onPress }: {
  Icon: typeof FileText; label: string; disabled: boolean; onPress: () => void;
}) {
  const colors = useColors();
  return (
    <Pressable accessibilityRole="button" disabled={disabled} onPress={onPress}
      style={({ pressed }) => [styles.fileChoice, {
        borderColor: colors.border, backgroundColor: colors.card, opacity: disabled ? 0.45 : pressed ? 0.75 : 1,
      }]}>
      <Icon size={16} color={colors.text} />
      <Label style={styles.actionLabel}>{label}</Label>
    </Pressable>
  );
}

const stages = [
  { label: 'Uploading source', Icon: Check },
  { label: 'Reading the source', Icon: ScanText },
  { label: 'Structuring and translating', Icon: Sparkles },
  { label: 'Saving to your library', Icon: FileText },
];

function ProcessingPanel({ kind, fileCount }: { kind: ReadingImportKind; fileCount: number }) {
  const colors = useColors();
  const [elapsed, setElapsed] = useState(0);
  useEffect(() => {
    const startedAt = Date.now();
    const timer = setInterval(() => setElapsed(Math.floor((Date.now() - startedAt) / 1000)), 1000);
    return () => clearInterval(timer);
  }, []);
  const currentStage = elapsed < 6 ? 0 : elapsed < 55 ? 1 : elapsed < 100 ? 2 : 3;
  const progress = Math.min(94, Math.round(6 + 88 * (1 - Math.exp(-elapsed / 52))));
  const source = kind === 'images' ? `${fileCount} photo${fileCount === 1 ? '' : 's'}` : kind === 'pdf' ? 'your PDF' : 'your text';
  return (
    <View style={styles.processing}>
      <View style={styles.photoHeading}>
        <View style={[styles.scan, { backgroundColor: colors.accentSoft }]}><ScanText size={20} color={colors.accent} /></View>
        <View style={{ flex: 1 }} accessibilityLiveRegion="polite">
          <Label variant="heading">Preparing {source}</Label>
          <Label variant="muted">Usually takes 1–2 minutes. Keep this window open.</Label>
        </View>
      </View>
      <View style={styles.fields}>
        <View style={styles.photoHeading}>
          <Label variant="caption">Estimated progress</Label>
          <Label variant="caption">{elapsed}s elapsed</Label>
        </View>
        <ReadingProgress progress={progress} thickness={10} />
      </View>
      <View>
        {stages.map(({ label, Icon }, index) => (
          <View key={label} style={[styles.stage, { backgroundColor: index === currentStage ? colors.accentSoft : 'transparent' }]}>
            <View style={[styles.stageIcon, {
              borderColor: index <= currentStage ? colors.accent : colors.border,
              backgroundColor: index < currentStage ? colors.accent : 'transparent',
            }]}>
              {index < currentStage ? <Check size={14} color={colors.onAccent} />
                : <Icon size={14} color={index === currentStage ? colors.accent : colors.muted} />}
            </View>
            <Label style={[styles.actionLabel, { flex: 1 }]} color={index > currentStage ? colors.muted : colors.text}>{label}</Label>
            {index === currentStage && <Label color={colors.accent} variant="caption">Now</Label>}
          </View>
        ))}
      </View>
    </View>
  );
}

function formatFileSize(bytes: number) {
  return bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

const styles = StyleSheet.create({
  body: { gap: 20, paddingHorizontal: 20, paddingVertical: 20 },
  bodyWide: { paddingHorizontal: 24 },
  header: { paddingLeft: 20, borderBottomWidth: 1, minHeight: 82, alignItems: 'flex-start' },
  headerWide: { paddingLeft: 24 },
  heading: { gap: 6, paddingTop: 12, paddingBottom: 14 },
  prepareFooter: { paddingHorizontal: 20, paddingTop: 16 },
  prepare: { minHeight: 48, borderRadius: 8 },
  choices: { flexDirection: 'row', gap: 8 },
  choice: { flex: 1, minHeight: 80, borderWidth: 1, borderRadius: 12, alignItems: 'center', justifyContent: 'center', gap: 8 },
  fields: { gap: 8 },
  fileChoice: { flexGrow: 1, minHeight: 48, borderWidth: 1, borderRadius: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingHorizontal: 6 },
  actionLabel: { fontFamily: 'Inter-SemiBold', fontSize: 14, lineHeight: 20 },
  input: { borderWidth: 1, borderRadius: 12, padding: 14, minHeight: 208, textAlignVertical: 'top', fontFamily: 'Inter-Regular', fontSize: 16 },
  count: { textAlign: 'right' },
  photos: { padding: 12, borderRadius: 12 },
  photoHeading: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12 },
  fileCount: { paddingHorizontal: 10, paddingVertical: 3, borderRadius: 20 },
  photoRow: { gap: 8 },
  photoItem: { alignItems: 'center', gap: 2 },
  photoActions: { flexDirection: 'row' },
  preview: { width: 56, height: 80, borderRadius: 8 },
  page: { position: 'absolute', bottom: 4, right: 4, width: 20, lineHeight: 20, textAlign: 'center', borderRadius: 10, fontSize: 10, overflow: 'hidden' },
  processing: { gap: 20 },
  scan: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
  stage: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8, paddingHorizontal: 10, borderRadius: 8 },
  stageIcon: { width: 24, height: 24, borderRadius: 12, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
});
