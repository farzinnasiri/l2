import { Redirect, useLocalSearchParams } from 'expo-router';
import { FEATURES } from '@backend/platform/features';
import { FeedScreen, ReadingErrorBoundary } from '@/domains/reading/feed-screen';

export { ReadingErrorBoundary as ErrorBoundary };

export default function FeedRoute() {
  const { reading, activity } = useLocalSearchParams<{ reading?: string; activity?: string }>();
  if (FEATURES.DAILY_DELIVERY_ENABLED) return <FeedScreen />;
  if (reading) return <Redirect href={{ pathname: '/reading/[id]', params: { id: reading, activity } }} />;
  if (activity) return <FeedScreen />;
  return <Redirect href={{ pathname: '/library', params: { tab: 'readings' } }} />;
}
