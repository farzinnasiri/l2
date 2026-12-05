import { useMutation, useQuery } from 'convex/react';
import * as Clipboard from 'expo-clipboard';
import { useEffect, useId, useMemo, useState } from 'react';
import { ArrowLeft, Check, Copy } from 'lucide-react-native';
import { Modal, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { api } from '@backend/_generated/api';
import type { Id } from '@backend/_generated/dataModel';
import { Button, Label, Waiting, useColors } from '@/components/ui';
import { FEATURES } from '@backend/platform/features';
import { EXTERNAL_SPEAKING_RESULT_LIMIT, parseExternalSpeakingConversation } from '@backend/domains/speaking/external_conversation';
import type { ActivityEntry, CoachProfile, SpeakingAvailability } from './structured-model';
import { useStructuredOperation } from './structured-session-state';
import { LiveSpeaking } from './structured-live-speaking';
import { SpeakingSession } from './structured-speaking-transcript';
import { StructuredError, StructuredInput, StructuredPage } from './structured-ui';
import { CoachFace } from './coach-face';

export function SpeakingSetup({ profile, availability, activity, onExit }: {
  profile: CoachProfile;
  availability: SpeakingAvailability | undefined;
  activity?: ActivityEntry;
  onExit?: () => void;
}) {
  const [externalOpen, setExternalOpen] = useState(false);
  const launch = activity?.launch.kind === 'speaking' ? activity.launch : undefined;
  const learningActivityId = launch ? activity?.id : undefined;
  if (!availability) return <Waiting label="Checking speaking availability…" />;
  if (!availability.enabled) return <StructuredPage><Label variant="muted">Speaking is unavailable.</Label></StructuredPage>;
  if (externalOpen) return <ExternalSpeaking profileId={profile.learningProfileId} activityId={learningActivityId} onBack={() => setExternalOpen(false)} onExit={onExit} />;

  return <LiveSpeaking profileId={profile.learningProfileId} availability={availability}
    learningActivityId={learningActivityId} aim={launch?.communicationAim} voice={profile.voice === 'male-1' ? 'meridian' : 'gleam'}
    onExit={onExit} onExternal={FEATURES.EXTERNAL_SPEAKING_ENABLED ? () => setExternalOpen(true) : undefined} />;
}

function ExternalSpeaking({ profileId, activityId, onBack, onExit }: {
  profileId: Id<'learningProfiles'>;
  activityId?: Id<'masteryMissions'>;
  onBack: () => void;
  onExit?: () => void;
}) {
  const colors = useColors();
  const prepare = useMutation(api.domains.speaking.external_interface.exportPrompt);
  const save = useMutation(api.domains.speaking.external_interface.importConversation);
  const pending = useQuery(api.domains.speaking.external_interface.pending, { learningProfileId: profileId, learningActivityId: activityId });
  const [exported, setExported] = useState<{ speakingSessionId: Id<'speakingSessions'>; prompt: string } | null>(null);
  const [copied, setCopied] = useState(false);
  const [clipboardError, setClipboardError] = useState<string | null>(null);
  const [showPrompt, setShowPrompt] = useState(false);
  const [loading, setLoading] = useState(true);
  const [attempt, setAttempt] = useState(0);
  const [exportError, setExportError] = useState('');
  const [result, setResult] = useState('');
  const [serverError, setServerError] = useState<string | null>(null);
  const [saved, setSaved] = useState<Id<'speakingSessions'> | null>(null);
  const operation = useStructuredOperation();
  const resultErrorId = useId();
  const validationError = useMemo(() => {
    if (!result.trim()) return null;
    try { parseExternalSpeakingConversation(result); return null; }
    catch (cause) { return cause instanceof Error ? cause.message : 'That result is incomplete.'; }
  }, [result]);

  const resultError = validationError ?? serverError ?? operation.error;

  useEffect(() => {
    let active = true;
    void prepare({ learningProfileId: profileId, learningActivityId: activityId }).then(
      value => { if (active) { setExported(value); setLoading(false); } },
      () => { if (active) { setExportError('Couldn’t prepare the prompt. Try again.'); setLoading(false); } },
    );
    return () => { active = false; };
  }, [activityId, attempt, prepare, profileId]);

  function copy() {
    if (!exported) {
      setExportError('');
      setLoading(true);
      setAttempt(value => value + 1);
      return;
    }
    setClipboardError(null);
    void operation.run(async () => {
      try {
        if (!await Clipboard.setStringAsync(exported.prompt)) throw new Error('Clipboard write failed.');
        setCopied(true);
      } catch {
        setCopied(false);
        setShowPrompt(true);
        setClipboardError('Couldn’t copy the prompt. Select the prompt below and copy it manually.');
      }
    }, 'Couldn’t copy the prompt.');
  }

  function bringBack() {
    if (validationError) return;
    setServerError(null);
    void operation.run(async () => {
      const speakingSessionId = exported?.speakingSessionId ?? pending;
      if (!speakingSessionId) return;
      const imported = await save({ speakingSessionId, result });
      if ('error' in imported) setServerError(imported.error ?? 'Couldn’t save this conversation.');
      else setSaved(imported.speakingSessionId);
    }, 'Couldn’t save this conversation. Your result is still here.');
  }

  function goBack() {
    if (operation.busy) return;
    if (saved && onExit) onExit();
    else onBack();
  }

  return <Modal visible animationType="fade" onRequestClose={goBack}>
    <SafeAreaView style={[externalStyles.screen, { backgroundColor: colors.background }]}>
      {saved ? <SpeakingSession id={saved} onExit={goBack} /> : <ScrollView keyboardShouldPersistTaps="handled"
        contentContainerStyle={externalStyles.scroll} automaticallyAdjustKeyboardInsets>
        <View style={externalStyles.column}>
          <Button label="Back" icon={ArrowLeft} variant="ghost" onPress={goBack} disabled={operation.busy} style={externalStyles.back} />
          <View style={externalStyles.title}>
            <CoachFace size={56} expression="happy" />
            <Label variant="heading">Take L2 with you</Label>
          </View>
          <Label variant="muted">Copy the prompt into ChatGPT, Gemini, Claude, or another AI with voice mode. It includes your language, level, and what you’re practising. Then start talking.</Label>
          <Button label={loading ? 'Preparing prompt…' : !exported ? 'Try again' : copied ? 'Copy prompt again' : 'Copy prompt'}
            icon={copied ? Check : Copy} disabled={operation.busy || loading} onPress={copy} style={externalStyles.pill} />
          <StructuredError message={clipboardError ?? (exportError || null)} />
          {exported && <>
            <Button label={showPrompt ? 'Hide prompt' : 'View prompt'} variant="ghost" onPress={() => setShowPrompt(visible => !visible)} style={externalStyles.back} />
            {showPrompt && (Platform.OS === 'web'
              ? <StructuredInput accessibilityLabel="Exported voice prompt" multiline readOnly selectTextOnFocus
                  value={exported.prompt} style={externalStyles.prompt} />
              : <Text selectable accessibilityLabel="Exported voice prompt" style={{ color: colors.text }}>{exported.prompt}</Text>)}
          </>}
          <View style={[externalStyles.return, { borderColor: colors.border }]}>
            <Label variant="heading">Bring the conversation back</Label>
            {pending && !exported && !loading && <Label variant="muted">You can bring back the conversation you started earlier.</Label>}
            <Label variant="muted">When you’re done, say “I’m finished.” Leave voice mode, then ask “Give me the result in text.” Paste that result here.</Label>
            <StructuredInput accessibilityLabel="Conversation result" placeholder="Paste your conversation result…" multiline value={result}
              aria-invalid={Boolean(resultError)}
              aria-describedby={resultError ? resultErrorId : undefined}
              editable={!operation.busy} maxLength={EXTERNAL_SPEAKING_RESULT_LIMIT}
              onChangeText={text => { setResult(text); setServerError(null); operation.clearError(); }} style={externalStyles.result} />
            <View nativeID={resultErrorId}><StructuredError message={resultError} /></View>
            <Button label={operation.busy ? 'Working…' : 'Save conversation'} style={externalStyles.pill}
              disabled={operation.busy || !result.trim() || !!validationError || !(pending || exported)} onPress={bringBack} />
          </View>
        </View>
      </ScrollView>}
    </SafeAreaView>
  </Modal>;
}

const externalStyles = StyleSheet.create({
  screen: { flex: 1 },
  scroll: { paddingHorizontal: 20, paddingTop: 64, paddingBottom: 64 },
  column: { width: '100%', maxWidth: 512, alignSelf: 'center', gap: 12 },
  back: { alignSelf: 'flex-start' },
  title: { flexDirection: 'row', alignItems: 'center', gap: 16, marginTop: 4 },
  pill: { borderRadius: 24 },
  prompt: { height: 192, textAlignVertical: 'top' },
  return: { marginTop: 12, paddingTop: 24, borderTopWidth: 1, gap: 12 },
  result: { height: 160, textAlignVertical: 'top' },
});
