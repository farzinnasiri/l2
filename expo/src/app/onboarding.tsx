import { OnboardingScreen } from '@/domains/learning-profile/onboarding-screen';
import { AccountGate } from '@/shell/account-gate';

export default function OnboardingRoute() {
  return <AccountGate><OnboardingScreen /></AccountGate>;
}
