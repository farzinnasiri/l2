import { SafeAreaView } from 'react-native-safe-area-context';
import { useColors } from '@/components/ui';
import { PreparationScreen } from '@/domains/learning-profile/preparation-screen';
import { AccountGate } from '@/shell/account-gate';

export default function PreparationRoute() {
  const p = useColors();
  return <AccountGate><SafeAreaView style={{ flex: 1, backgroundColor: p.background }}><PreparationScreen /></SafeAreaView></AccountGate>;
}
