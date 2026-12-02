import { useLocalSearchParams } from 'expo-router';
import { CoachingWorkspace } from '@/domains/coaching/coaching-workspace';
import { TabRedirect } from '@/shell/tab-redirect';

export { CoachingError as ErrorBoundary } from '@/domains/coaching/coaching-workspace';

const DESTINATION_PARAMS = ['coachSessionId', 'sessionId', 'mode', 'planning', 'catchUp', 'readingLab', 'activity',
  'planCommitment', 'challengeKey', 'chatDraft'];

export default function ChatRoute() {
  const params = useLocalSearchParams();
  return DESTINATION_PARAMS.some(key => Boolean(params[key])) ? <CoachingWorkspace /> : <TabRedirect href="/home" />;
}
