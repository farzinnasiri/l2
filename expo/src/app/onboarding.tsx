import { SafeAreaView } from 'react-native-safe-area-context';
import { useColors } from '@/components/ui';
import { OnboardingScreen } from '@/domains/learning-profile/onboarding-screen';
import { AccountGate } from '@/shell/account-gate';

export default function OnboardingRoute() {
  const p = useColors();
  return <AccountGate><SafeAreaView style={{ flex: 1, backgroundColor: p.background }}><OnboardingScreen /></SafeAreaView></AccountGate>;
}
