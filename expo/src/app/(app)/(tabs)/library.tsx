import { TabScreen } from '@/components/tab-screen';
import { LibraryScreen } from '@/domains/vocabulary/library-screen';

export { VocabularyErrorBoundary as ErrorBoundary } from '@/domains/vocabulary/library-screen';

export default function LibraryRoute() {
  return <TabScreen top><LibraryScreen /></TabScreen>;
}
