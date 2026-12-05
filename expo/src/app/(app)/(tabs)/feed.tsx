import { Redirect, useLocalSearchParams } from 'expo-router';
import { FeedScreen, ReadingErrorBoundary } from '@/domains/reading/feed-screen';

export { ReadingErrorBoundary as ErrorBoundary };

export default function FeedRoute() {
  const { reading, activity } = useLocalSearchParams<{ reading?: string; activity?: string }>();
  if (reading) return <Redirect href={{ pathname: '/reading/[id]', params: { id: reading, activity } }} />;
  if (activity) return <FeedScreen />;
  return <Redirect href={{ pathname: '/library', params: { tab: 'readings' } }} />;
}
