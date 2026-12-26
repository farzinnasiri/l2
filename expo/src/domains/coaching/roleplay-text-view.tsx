import { Square, Volume2 } from 'lucide-react-native';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import type { Doc } from '@backend/_generated/dataModel';
import { IconButton, Label, useColors } from '@/components/ui';
import type { LanguageCode } from '@shared/learning-profile/languages';
import { TranslateButton, TurnBubble, useReplyTranslation } from './coach-message';
import { useRoleplayAudio } from './roleplay-call-view';
import { RoleplayGoals, type RoleplayChannelProps } from './structured-ui';

export function RoleplayTextMessages({ session, messages, language, alwaysTranslate, translateRequest, onTranslate, onReplay }: {
  session: RoleplayChannelProps['session'];
  messages: Doc<'roleplayMessages'>[];
  language: LanguageCode;
  alwaysTranslate: boolean;
  translateRequest?: { id: string; request: number };
  onTranslate: (messageId: string) => void;
  onReplay: () => void;
}) {
  const colors = useColors();
  const [playingId, setPlayingId] = useState<string>();
  const audio = useRoleplayAudio(language);
  return <>
    <View style={[textStyles.scene, { backgroundColor: colors.mutedSurface }]}>
      <Label variant="caption">Scene</Label>
      <Label>{session.scenario?.scenes[0]?.setupTranslation || session.scenario?.scenes[0]?.setup || session.scenario?.setting}</Label>
      {!!session.scenario?.participantContext && <Label variant="muted">{session.scenario.participantContext}</Label>}
      <RoleplayGoals session={session} />
    </View>
    {messages.filter(message => message.role !== 'scene' || message.turnIndex > 0).map(message => {
      if (message.role === 'scene') return <View key={message._id} style={textStyles.scene}>
        <Label variant="caption">Scene</Label><Label>{message.translation || message.content}</Label>
      </View>;
      const isPlaying = playingId === message._id && (audio.phase === 'loading' || audio.phase === 'speaking');
      return <TextMessage key={message.clientTurnId ?? message._id} message={message} always={alwaysTranslate}
        request={translateRequest?.id === message._id ? translateRequest.request : 0}
        onTranslate={() => onTranslate(message._id)}
        isPlaying={isPlaying}
        onReplay={() => {
          if (isPlaying) { audio.stop(); return; }
          onReplay();
          setPlayingId(message._id);
          audio.play([{ content: message.content }]);
        }} />;
    })}
    {audio.phase === 'failed' && <Label variant="muted">Couldn’t play this message. Tap Listen to try again.</Label>}
  </>;
}

function TextMessage({ message, always, request, onTranslate, isPlaying, onReplay }: {
  message: Doc<'roleplayMessages'>;
  always: boolean;
  request: number;
  onTranslate: () => void;
  isPlaying: boolean;
  onReplay?: () => void;
}) {
  const translation = useReplyTranslation(message.content, message.translation ? [{ text: message.content, translation: message.translation }] : undefined,
    onTranslate, { always, request });
  if (message.role === 'user') return <TurnBubble mine content={message.content} />;
  return <TurnBubble hideAvatar content={message.content} body={translation.body()}>
    <View style={textStyles.bubbleActions}>
      {onReplay && <IconButton icon={isPlaying ? Square : Volume2} label={isPlaying ? 'Stop audio' : 'Listen to message'}
        size={16} selected={isPlaying} onPress={onReplay} />}
      <TranslateButton state={translation} />
    </View>
  </TurnBubble>;
}

const textStyles = StyleSheet.create({
  scene: { gap: 8, padding: 14, borderRadius: 12 },
  bubbleActions: { flexDirection: 'row', alignItems: 'center' },
});
