import { Redirect, useLocalSearchParams } from 'expo-router';
import { CoachingWorkspace } from '@/domains/coaching/coaching-workspace';

export { CoachingError as ErrorBoundary } from '@/domains/coaching/coaching-workspace';

export default function ChatRoute() {
  const params = useLocalSearchParams();
  const hasDestination = ['coachSessionId', 'sessionId', 'mode', 'planning', 'catchUp', 'readingLab', 'activity', 'planCommitment']
    .some(key => Boolean(params[key]));
  return hasDestination ? <CoachingWorkspace /> : <Redirect href={{ pathname: '/home', params }} />;
}
