import { useQuery } from 'convex/react';
import { Redirect, useLocalSearchParams, useNavigation, usePreventRemove, useRouter, type ErrorBoundaryProps } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { useIsFocused, type NavigationProp } from 'expo-router/react-navigation';
import { api } from '@backend/_generated/api';
import type { Id } from '@backend/_generated/dataModel';
import { Sheet } from '@/components/sheet';
import { Button, Label, Screen, Waiting } from '@/components/ui';
import { useL2 } from '@/shell/l2-provider';
import { FEATURES } from '@l2/constants/features';
import { LANGUAGES } from '@l2/domains/learning-profile/languages';
import { ExposureForm } from './exposure-form';
import { mainChatPlanningDestination, useLearningOverview } from './learning-progress';
import { PlanTab } from './plan-tab';
import { PlanBack, PlanRouteProfile, planningFollowUp, type PlanningParams } from './plan-route';
import { PlanningConversation } from './planning-conversation';

type PlanParams = PlanningParams & { view?: string; planProfile?: string };

export function LearningPlanScreen() {
  const params = useLocalSearchParams<PlanParams>();
  return <PlanRouteProfile requested={params.planProfile} parameter="planProfile">
    {id => <LearningPlan key={id} learningProfileId={id} params={params} />}
  </PlanRouteProfile>;
}

function LearningPlan({ learningProfileId, params }: { learningProfileId: Id<'learningProfiles'>; params: PlanParams }) {
  const router = useRouter();
  const { profile } = useL2();
  const overview = useLearningOverview(learningProfileId);
  const linkedAddTime = params.view === 'activity';
  const [addTime, setAddTime] = useState(linkedAddTime);
  const [savingExposure, setSavingExposure] = useState(false);
  const exposureWrite = useRef(false);
  usePreventRemove(savingExposure, () => {});
  // Plan is a tab, so a link that asks for Add time can arrive while it is open.
  useEffect(() => { if (linkedAddTime) setAddTime(true); }, [linkedAddTime]);
  function onSavingChange(saving: boolean) {
    exposureWrite.current = saving;
    setSavingExposure(saving);
  }
  const initialFollowUp = planningFollowUp(params);
  const planning = FEATURES.COORDINATED_LEARNING_PLAN_ENABLED && (params.view === 'planning' || !!initialFollowUp);
  const chatPlanning = planning && FEATURES.CHAT_AGENT_HARNESS_V2_ENABLED && (!initialFollowUp || initialFollowUp.intent === 'adjust');
  const adjustment = useQuery(api.domains.learning_plan.planning_interface.get,
    chatPlanning && initialFollowUp ? { learningProfileId, includeConversation: false } : 'skip');

  function close() {
    router.setParams({ view: undefined, planGoal: undefined, planCommitment: undefined, planIntent: undefined });
  }

  if (!profile) return <Waiting label="Opening your Learning Profile…" />;
  if (chatPlanning) {
    if (initialFollowUp && adjustment === undefined) return <Waiting label="Opening your plan in L2…" />;
    const plan = adjustment?.agreement?.agreed;
    const focus = plan?.commitments?.find(item => item.id === initialFollowUp?.commitmentId)?.title
      ?? plan?.goals.find(item => item.id === initialFollowUp?.goalId)?.title;
    return <Redirect href={mainChatPlanningDestination(initialFollowUp?.intent === 'adjust', focus)} />;
  }
  if (planning) return <PlanningWorkspace learningProfileId={learningProfileId} params={params} onClose={close} />;

  return <>
    <PlanTab learningProfileId={learningProfileId} overview={overview} onAddTime={() => setAddTime(true)} />
    <Sheet open={addTime} title="Add time" variant="adaptive" dismissible={!savingExposure}
      onClose={() => { if (!exposureWrite.current) setAddTime(false); }} onClosed={linkedAddTime ? close : undefined}>
      {overview ? <ExposureForm learningProfileId={learningProfileId} summary={overview.outsideL2} onSavingChange={onSavingChange} onSaved={() => setAddTime(false)} />
        : <Label variant="muted">Loading today’s activity…</Label>}
    </Sheet>
  </>;
}

export function PlanningWorkspace({ learningProfileId, params, embedded, onClose }: {
  learningProfileId: Id<'learningProfiles'>; params: PlanningParams; embedded?: boolean; onClose: () => void;
}) {
  const { profile } = useL2();
  const snapshot = useQuery(api.domains.learning_plan.planning_interface.get, { learningProfileId, includeConversation: false });
  const navigation = useNavigation<NavigationProp<{ plan: PlanParams; home: PlanningParams; chat: PlanningParams }>>();
  const focused = useIsFocused();
  const [consumed, setConsumed] = useState<PlanningParams>();
  const { planGoal, planCommitment, planIntent } = params;
  const linked = planningFollowUp(params);
  const followUp = linked ?? (consumed && planningFollowUp(consumed));

  useEffect(() => {
    if (!focused || !profile || !snapshot || !planGoal) return;
    setConsumed({ planGoal, planCommitment, planIntent });
    navigation.setParams({
      planGoal: undefined, planCommitment: undefined, planIntent: undefined, planProfile: undefined,
      ...(!embedded && { view: 'planning' }),
    });
  }, [embedded, focused, navigation, planCommitment, planGoal, planIntent, profile, snapshot]);

  if (!profile || !snapshot) return <Waiting label="Opening your planning conversation…" />;
  return <PlanningConversation key={`${learningProfileId}:${followUp?.goalId ?? ''}:${followUp?.commitmentId ?? ''}:${followUp?.intent ?? ''}`}
    learningProfileId={learningProfileId} language={LANGUAGES[profile.learningLanguage].label} languageCode={profile.learningLanguage}
    initialFollowUp={followUp} snapshot={snapshot} onClose={onClose} embedded={embedded} />;
}

export function LearningPlanErrorBoundary({ retry }: ErrorBoundaryProps) {
  return <Screen title="Could not open your plan">
    <Label variant="muted">Try loading it again.</Label>
    <Button label="Try again" onPress={() => { void retry(); }} />
    <PlanBack />
  </Screen>;
}
