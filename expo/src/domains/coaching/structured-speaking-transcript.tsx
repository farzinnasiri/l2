import { useQuery } from 'convex/react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { api } from '@backend/_generated/api';
import type { Id } from '@backend/_generated/dataModel';
import { Button, Card, Label, Waiting } from '@/components/ui';
import { formatSpeakingDuration, groupCaptionFragments, type CaptionBlock } from '@l2/domains/speaking/model';
import { StructuredPage } from './structured-ui';

export function SpeakingSession({ id, onExit, error }: { id: Id<'speakingSessions'>; onExit?: () => void; error?: string | null }) {
  const session = useQuery(api.domains.speaking.interface.get, { speakingSessionId: id });
  const batches = useQuery(api.domains.speaking.interface.transcript, { speakingSessionId: id });
  if (session === undefined || batches === undefined) return <Waiting label="Opening your transcript…" />;
  if (!session || !batches) return <StructuredPage>
    <Label variant="muted">This transcript is unavailable.</Label>
    {onExit && <Button label="Back to Chat" onPress={onExit} variant="ghost" />}
  </StructuredPage>;
  const status = session.source === 'external'
    ? session.evidenceStatus === 'awarded' ? 'Imported · Added to your progress' : 'Imported conversation'
    : session.lifecycle === 'reconciling' ? 'Speaking time is still being confirmed'
      : session.lifecycle === 'quarantined' ? 'Speaking time needs a closer review'
      : session.finalUsageSeconds !== undefined ? `${formatSpeakingDuration(session.finalUsageSeconds)} spoken`
      : session.lifecycle === 'failed' ? 'Conversation unavailable' : 'Conversation record is still being finalized';
  const transcript = groupCaptionFragments(batches.flatMap(batch => batch.fragments));
  return <StructuredPage>
    <Label variant="title">Speaking transcript</Label>
    <Label variant="muted">{status}</Label>
    {!!error && <Label variant="muted">{error}</Label>}
    {onExit && <Button label="Back to Chat" onPress={onExit} variant="ghost" />}
    {!transcript.length && <Label variant="muted">No transcript was recorded.</Label>}
    {!!(transcript.length > 0 || session.externalConclusion) && <ScrollView style={transcriptStyles.viewport} contentContainerStyle={transcriptStyles.lines}
      nestedScrollEnabled accessibilityLabel="Saved transcript">
      <SpeakingCaptions blocks={transcript} />
      {!!session.externalConclusion && <Card variant="quiet">
        <Label variant="heading">Conversation recap</Label>
        <Label>{session.externalConclusion}</Label>
      </Card>}
    </ScrollView>}
  </StructuredPage>;
}

function SpeakingCaptions({ blocks }: { blocks: CaptionBlock[] }) {
  return blocks.map(block => <View key={block.id} style={transcriptStyles.row}>
    <Label variant="muted" style={transcriptStyles.speaker}>{block.speaker === 'learner' ? 'You' : 'L2'}</Label>
    <Label style={transcriptStyles.line}>{block.text}</Label>
  </View>);
}

const transcriptStyles = StyleSheet.create({
  viewport: { maxHeight: 440 },
  lines: { gap: 12, paddingVertical: 4 },
  row: { flexDirection: 'row', alignItems: 'baseline', gap: 12 },
  speaker: { width: 40, fontFamily: 'Inter-SemiBold' },
  line: { flex: 1 },
});
