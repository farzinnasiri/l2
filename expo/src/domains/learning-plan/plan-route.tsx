import { useMutation } from 'convex/react';
import { useNavigation, useRouter } from 'expo-router';
import { useIsFocused, type NavigationProp, type ParamListBase } from 'expo-router/react-navigation';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { api } from '@backend/_generated/api';
import type { Id } from '@backend/_generated/dataModel';
import { Button, Label, Screen, Waiting } from '@/components/ui';
import { useL2 } from '@/shell/l2-provider';
import { FEATURES } from '@l2/constants/features';
import type { PlanningFollowUp } from './plan-summary';

export type PlanningParams = { planGoal?: string; planCommitment?: string; planIntent?: string };

export function planningFollowUp(params: PlanningParams): PlanningFollowUp | undefined {
  if (!FEATURES.LEARNING_PLAN_FOLLOW_UP_ENABLED || typeof params.planGoal !== 'string') return undefined;
  const intent = params.planIntent;
  return { goalId: params.planGoal, commitmentId: params.planCommitment,
    intent: intent === 'adjust' || intent === 'report' || intent === 'help' ? intent : 'check_in' };
}

export function PlanBack({ label = 'Back to Home' }: { label?: string }) {
  const router = useRouter();
  return <Button label={label} variant="ghost" onPress={() => {
    if (router.canGoBack()) router.back();
    else router.replace('/home');
  }} />;
}

export function PlanRouteProfile({ requested, parameter, children }: {
  requested?: string;
  parameter: 'planProfile' | 'catchUpProfile';
  children: (profileId: Id<'learningProfiles'>) => ReactNode;
}) {
  const { learningProfileId, profiles, loading } = useL2();
  const setActive = useMutation(api.domains.learning_profile.interface.setActive);
  const navigation = useNavigation<NavigationProp<ParamListBase>>();
  const focused = useIsFocused();
  const started = useRef<string | undefined>(undefined);
  const [failed, setFailed] = useState<string>();
  const owned = profiles.find(profile => profile.learningProfileId === requested && profile.setupStatus === 'completed');
  const target = owned?.learningProfileId;
  useEffect(() => {
    if (!requested) { started.current = undefined; return; }
    if (!focused || loading || !target || failed === target) return;
    if (target === learningProfileId) {
      navigation.setParams({ [parameter]: undefined });
      return;
    }
    if (started.current === target) return;
    started.current = target;
    void setActive({ learningProfileId: target }).catch(() => {
      if (started.current === target) setFailed(target);
    });
  }, [failed, focused, learningProfileId, loading, navigation, parameter, requested, setActive, target]);

  if (loading || (target && target !== learningProfileId && failed !== target)) {
    return <Waiting label="Opening your Learning Profile…" />;
  }
  if ((requested && (!target || (failed === target && target !== learningProfileId))) || !learningProfileId) {
    return <Screen title="Learning Profile"><Label>That Learning Profile could not be opened.</Label>
      {target && <Button label="Try again" onPress={() => { started.current = undefined; setFailed(undefined); }} />}
      <PlanBack />
    </Screen>;
  }
  return children(learningProfileId);
}
