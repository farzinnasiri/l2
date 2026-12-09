import { TabScreen } from '@/components/tab-screen';
import { PracticeTab } from '@/domains/practice/practice-tab';

export default function PracticeRoute() {
  return <TabScreen top><PracticeTab /></TabScreen>;
}
