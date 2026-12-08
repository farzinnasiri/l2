import { useConvex, useMutation, useQuery } from 'convex/react';
import { ConvexError } from 'convex/values';
import type { FunctionReturnType } from 'convex/server';
import { getDocumentAsync } from 'expo-document-picker';
import { File, Paths } from 'expo-file-system';
import { Download, Pencil, Plus, Upload, X } from 'lucide-react-native';
import { useState } from 'react';
import { Platform, Pressable, Share, StyleSheet, TextInput, View } from 'react-native';
import { api } from '@backend/_generated/api';
import type { Id } from '@backend/_generated/dataModel';
import { Button, Label, useColors } from '@/components/ui';
import { useInteractionSound } from '@/platform/audio/interaction-sound';
import { radius, space, type } from '@/theme/tokens';

const knowledge = api.domains.coaching.portrait.knowledge_interface;
type Knowledge = NonNullable<FunctionReturnType<typeof knowledge.get>>;
type SectionKey = Knowledge['sections'][number]['key'];
type ImportPreview = FunctionReturnType<typeof knowledge.previewImport>;
type Draft = { section: SectionKey; from?: string; text: string };
type Status = { at: string; text: string; failed: boolean };

const IMPORT_MAX_CHARACTERS = 100_000;

function failureText(cause: unknown, fallback: string) {
  return cause instanceof ConvexError && typeof cause.data === 'string' ? cause.data : fallback;
}

export function WhatL2Knows({ learningProfileId }: { learningProfileId: Id<'learningProfiles'> }) {
  const colors = useColors();
  const play = useInteractionSound();
  const convex = useConvex();
  const known = useQuery(knowledge.get, { learningProfileId });
  const correct = useMutation(knowledge.correct);
  const add = useMutation(knowledge.add);
  const forget = useMutation(knowledge.forget);
  const forgetConversation = useMutation(knowledge.forgetRecentConversation);
  const forgetAll = useMutation(knowledge.forgetAll);
  const importAll = useMutation(knowledge.importAll);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<Status | null>(null);
  const [confirmingForgetAll, setConfirmingForgetAll] = useState(false);
  const [pendingImport, setPendingImport] = useState<{ json: string; preview: ImportPreview } | null>(null);

  async function run(at: string, action: () => Promise<unknown>, fallback: string, done?: string) {
    if (busy) return;
    setBusy(true);
    setStatus(null);
    try {
      await action();
      if (done) {
        play('notification.success');
        setStatus({ at, text: done, failed: false });
      }
    } catch (cause) {
      play('notification.error');
      setStatus({ at, text: failureText(cause, fallback), failed: true });
    } finally {
      setBusy(false);
    }
  }

  function saveDraft() {
    if (!draft) return;
    const { section, from, text } = draft;
    void run(section, async () => {
      if (from) await correct({ learningProfileId, section, from, to: text });
      else await add({ learningProfileId, section, text });
      setDraft(null);
    }, 'Couldn’t save this. Try again.', from ? 'Corrected' : 'Added');
  }

  function exportAs(format: 'json' | 'markdown') {
    void run('transfer', async () => {
      const file = await convex.query(knowledge.exportAll, { learningProfileId });
      const name = `${file.fileName}.${format === 'json' ? 'json' : 'md'}`;
      const content = format === 'json' ? file.json : file.markdown;
      await saveFile(name, content, format === 'json' ? 'application/json' : 'text/markdown');
    }, 'Couldn’t export. Try again.');
  }

  function chooseImport() {
    setPendingImport(null);
    void run('transfer', async () => {
      const result = await getDocumentAsync({ type: 'application/json', copyToCacheDirectory: true, base64: false });
      if (result.canceled || !result.assets[0]) return;
      const asset = result.assets[0];
      const json = asset.file ? await asset.file.text() : await new File(asset.uri).text();
      if (json.length > IMPORT_MAX_CHARACTERS) throw new ConvexError('This file is too big to be a What L2 knows export');
      const preview = await convex.query(knowledge.previewImport, { learningProfileId, json });
      setPendingImport({ json, preview });
    }, 'Couldn’t read this file.');
  }

  function confirmImport() {
    if (!pendingImport) return;
    void run('transfer', async () => {
      await importAll({ learningProfileId, json: pendingImport.json });
      setPendingImport(null);
    }, 'Couldn’t import. Try again.', 'Imported');
  }

  if (known === undefined) return <Label variant="muted">Loading what L2 knows…</Label>;

  const empty = known.sections.every((section) => !section.items.length) && !known.recentConversations.length;

  return <View style={styles.page}>
    <Label variant="muted">
      L2 keeps notes from your conversations so it can pick up where you left off. Correct or add anything here and L2 uses your version. Forget something and L2 won’t bring it back.
    </Label>
    {empty && <Label variant="muted">Nothing yet. Talk with L2 and this fills in, or add something yourself.</Label>}

    {known.sections.map((section) => {
      const adding = draft?.section === section.key && draft.from === undefined;
      return <View key={section.key} style={styles.section}>
        <View style={styles.sectionHeader}>
          <Label style={styles.sectionTitle}>{section.title}</Label>
          {!adding && <IconLink icon={Plus} label={`Add to ${section.title}`} text="Add" disabled={busy}
            onPress={() => { setDraft({ section: section.key, text: '' }); setStatus(null); }} />}
        </View>
        {section.items.map((item) => {
          const editing = draft?.section === section.key && draft.from === item.text;
          if (editing) {
            return <NoteEditor key={item.text} value={draft.text} busy={busy} label={`Correct: ${item.text}`}
              onChange={(text) => setDraft({ ...draft, text })} onSave={saveDraft} onCancel={() => setDraft(null)} />;
          }
          return <View key={item.text} style={[styles.item, { borderColor: colors.border }]}>
            <View style={styles.itemCopy}>
              <Label>{item.text}</Label>
              {item.yours && <Label variant="caption">Yours</Label>}
            </View>
            <IconLink icon={Pencil} label={`Correct: ${item.text}`} disabled={busy}
              onPress={() => { setDraft({ section: section.key, from: item.text, text: item.text }); setStatus(null); }} />
            <IconLink icon={X} label={`Forget: ${item.text}`} disabled={busy}
              onPress={() => void run(section.key, () => forget({ learningProfileId, section: section.key, text: item.text }),
                'Couldn’t forget this. Try again.', 'Forgotten')} />
          </View>;
        })}
        {adding && <NoteEditor value={draft.text} busy={busy} label={`Add to ${section.title}`}
          onChange={(text) => setDraft({ ...draft, text })} onSave={saveDraft} onCancel={() => setDraft(null)} />}
        <StatusLine status={status} at={section.key} />
      </View>;
    })}

    {known.recentConversations.length > 0 && <View style={styles.section}>
      <Label style={styles.sectionTitle}>Recent conversations</Label>
      {known.recentConversations.map((conversation) => <View key={`${conversation.date}:${conversation.gist}`}
        style={[styles.item, { borderColor: colors.border }]}>
        <View style={styles.itemCopy}>
          <Label variant="caption">{conversation.date}</Label>
          <Label>{conversation.gist}</Label>
        </View>
        <IconLink icon={X} label={`Forget the conversation on ${conversation.date}`} disabled={busy}
          onPress={() => void run('conversations', () => forgetConversation({ learningProfileId, ...conversation }),
            'Couldn’t forget this. Try again.', 'Forgotten')} />
      </View>)}
      <StatusLine status={status} at="conversations" />
    </View>}

    <View style={styles.section}>
      <Label style={styles.sectionTitle}>Take it with you</Label>
      <Label variant="caption">Export a copy to keep, or import one from another L2 account.</Label>
      <View style={styles.actions}>
        <Button label="Export for L2" icon={Download} variant="secondary" disabled={busy} onPress={() => exportAs('json')} />
        <Button label="Export as text" icon={Download} variant="ghost" disabled={busy} onPress={() => exportAs('markdown')} />
        <Button label="Import" icon={Upload} variant="ghost" disabled={busy} onPress={chooseImport} />
      </View>
      <StatusLine status={status} at="transfer" />
      {pendingImport && <ImportPreviewCard preview={pendingImport.preview} busy={busy}
        onImport={confirmImport} onCancel={() => setPendingImport(null)} />}
    </View>

    <View style={styles.section}>
      {confirmingForgetAll ? <View style={[styles.confirm, { borderColor: colors.danger + '66' }]}>
        <Label>Forget everything L2 knows about you in this language? Your notes and what L2 remembers from past conversations go. This can’t be undone.</Label>
        <View style={styles.actions}>
          <Button label="Keep it" variant="secondary" disabled={busy} onPress={() => setConfirmingForgetAll(false)} />
          <Button label={busy ? 'Forgetting…' : 'Forget everything'} disabled={busy}
            onPress={() => void run('forget-all', async () => {
              await forgetAll({ learningProfileId });
              setConfirmingForgetAll(false);
            }, 'Couldn’t forget. Try again.', 'L2 forgot everything')} />
        </View>
      </View> : <Pressable accessibilityRole="button" disabled={busy || empty} onPress={() => setConfirmingForgetAll(true)}
        style={({ pressed }) => [styles.forgetAll, { opacity: busy || empty ? .45 : pressed ? .7 : 1 }]}>
        <Label color={colors.danger}>Forget everything</Label>
      </Pressable>}
      <StatusLine status={status} at="forget-all" />
    </View>
  </View>;
}

function StatusLine({ status, at }: { status: Status | null; at: string }) {
  const colors = useColors();
  if (status?.at !== at) return null;
  return <Label variant="caption" color={status.failed ? colors.danger : colors.success}
    accessibilityLiveRegion={status.failed ? 'assertive' : 'polite'}>{status.text}</Label>;
}

function ImportPreviewCard({ preview, busy, onImport, onCancel }: {
  preview: ImportPreview; busy: boolean; onImport: () => void; onCancel: () => void;
}) {
  const colors = useColors();
  const adds = preview.sections.reduce((total, section) => total + section.adds.length, 0);
  const nothingNew = !adds && !preview.conversations;
  return <View style={[styles.confirm, { borderColor: colors.border, backgroundColor: colors.card }]}>
    <Label style={styles.sectionTitle}>{nothingNew ? 'Nothing new in this file' : 'This adds'}</Label>
    {preview.sections.filter((section) => section.adds.length).map((section) => <View key={section.key} style={styles.previewSection}>
      <Label variant="caption">{section.title}</Label>
      {section.adds.map((item) => <Label key={item}>· {item}</Label>)}
    </View>)}
    {preview.conversations > 0 && <Label variant="caption">
      {preview.conversations === 1 ? '1 recent conversation' : `${preview.conversations} recent conversations`}
    </Label>}
    {!nothingNew && <Label variant="caption">Imported notes count as yours. You can correct or forget any of them after.</Label>}
    <View style={styles.actions}>
      <Button label={nothingNew ? 'Close' : 'Cancel'} variant="secondary" disabled={busy} onPress={onCancel} />
      {!nothingNew && <Button label={busy ? 'Importing…' : 'Import'} disabled={busy} onPress={onImport} />}
    </View>
  </View>;
}

function NoteEditor({ value, label, busy, onChange, onSave, onCancel }: {
  value: string; label: string; busy: boolean; onChange: (text: string) => void; onSave: () => void; onCancel: () => void;
}) {
  const colors = useColors();
  return <View style={styles.editor}>
    <TextInput accessibilityLabel={label} value={value} onChangeText={onChange} autoFocus multiline maxLength={240}
      placeholder="Write it the way you’d want L2 to remember it" placeholderTextColor={colors.muted}
      style={[type.body, styles.input, { color: colors.text, backgroundColor: colors.card, borderColor: colors.border }]} />
    <View style={styles.actions}>
      <Button label="Cancel" variant="ghost" disabled={busy} onPress={onCancel} />
      <Button label={busy ? 'Saving…' : 'Save'} disabled={busy || !value.trim()} onPress={onSave} />
    </View>
  </View>;
}

function IconLink({ icon: Icon, label, text, disabled, onPress }: {
  icon: typeof Pencil; label: string; text?: string; disabled?: boolean; onPress: () => void;
}) {
  const colors = useColors();
  return <Pressable accessibilityRole="button" accessibilityLabel={label} disabled={disabled} onPress={onPress} hitSlop={8}
    style={({ pressed }) => [styles.iconLink, { opacity: disabled ? .45 : pressed ? .7 : 1 }]}>
    <Icon size={14} color={colors.muted} />
    {text && <Label variant="caption">{text}</Label>}
  </Pressable>;
}

async function saveFile(name: string, content: string, mimeType: string) {
  if (Platform.OS === 'web') {
    const url = URL.createObjectURL(new Blob([content], { type: mimeType }));
    const link = document.createElement('a');
    link.href = url;
    link.download = name;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    return;
  }
  if (Platform.OS !== 'ios') {
    await Share.share({ title: name, message: content });
    return;
  }
  const file = new File(Paths.cache, name);
  if (file.exists) file.delete();
  file.create();
  file.write(content);
  await Share.share({ title: name, url: file.uri });
}

const styles = StyleSheet.create({
  page: { gap: space.lg },
  section: { gap: space.sm },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.sm },
  sectionTitle: { fontWeight: '600' },
  item: { flexDirection: 'row', alignItems: 'flex-start', gap: space.sm, borderTopWidth: StyleSheet.hairlineWidth, paddingTop: space.sm },
  itemCopy: { flex: 1, minWidth: 0, gap: 2 },
  iconLink: { flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 28, minWidth: 28, justifyContent: 'center' },
  editor: { gap: space.sm },
  input: { borderWidth: 1, borderRadius: radius.md, paddingHorizontal: space.md, paddingVertical: space.sm, minHeight: 64, textAlignVertical: 'top' },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  confirm: { gap: space.sm, borderWidth: 1, borderRadius: radius.lg, padding: space.md },
  previewSection: { gap: 2 },
  forgetAll: { minHeight: 44, justifyContent: 'center' },
});
