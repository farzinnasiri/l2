import { PreparationScreen } from '@/domains/learning-profile/preparation-screen';
import { AccountGate } from '@/shell/account-gate';

export default function PreparationRoute() {
  return <AccountGate><PreparationScreen /></AccountGate>;
}
