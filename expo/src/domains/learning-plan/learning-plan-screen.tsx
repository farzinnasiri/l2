import { useQuery } from 'convex/react';
import { Redirect, useLocalSearchParams, useNavigation, usePreventRemove, useRouter, type ErrorBoundaryProps } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { useIsFocused, type NavigationProp } from 'expo-router/react-navigation';
import { View } from 'react-native';
import { api } from '@backend/_generated/api';
import type { Id } from '@backend/_generated/dataModel';
import { Sheet } from '@/components/sheet';
import { Button, Label, Screen, Waiting } from '@/components/ui';
import { useL2 } from '@/shell/l2-provider';
import { FEATURES } from '@l2/constants/features';
import { LANGUAGES } from '@l2/domains/learning-profile/languages';
import { ExposureForm } from './exposure-form';
import { LearningProgress, mainChatPlanningDestination, useLearningOverview } from './learning-progress';
import { PlanBack, PlanRouteProfile, planningFollowUp, type PlanningParams } from './plan-route';
import { PlanningConversation } from './planning-conversation';
import { TodayActivities } from './today-activities';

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
  const directAddTime = params.view === 'activity';
  const [addTime, setAddTime] = useState(directAddTime);
  const [savingExposure, setSavingExposure] = useState(false);
  const exposureWrite = useRef(false);
  usePreventRemove(savingExposure, () => {});
  function onSavingChange(saving: boolean) {
    exposureWrite.current = saving;
    setSavingExposure(saving);
  }
  const initialFollowUp = planningFollowUp(params);
  const planning = FEATURES.COORDINATED_LEARNING_PLAN_ENABLED && (params.view === 'planning' || !!initialFollowUp);
  const progress = params.view === 'progress';
  const chatPlanning = planning && FEATURES.CHAT_AGENT_HARNESS_V2_ENABLED && (!initialFollowUp || initialFollowUp.intent === 'adjust');
  const adjustment = useQuery(api.domains.learning_plan.planning_interface.get,
    chatPlanning && initialFollowUp ? { learningProfileId, includeConversation: false } : 'skip');

  function close() {
    if (router.canGoBack()) router.back();
    else router.replace('/home');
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

  const progressLabel = FEATURES.CHAT_AGENT_HARNESS_V2_ENABLED ? 'Plan & Progress' : 'Your progress';
  return <>
    <Screen title={progress ? progressLabel : 'Learning Plan'}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
        <PlanBack />
        <Button label={progress ? 'Today’s activities' : progressLabel} variant="ghost"
          onPress={() => router.setParams({ view: progress ? 'today' : 'progress' })} />
      </View>
      {!overview ? <Label variant="muted">Loading your Learning Plan…</Label>
        : progress ? <LearningProgress learningProfileId={learningProfileId} overview={overview} />
          : <TodayActivities learningProfileId={learningProfileId} overview={overview} presentation="page"
            onAddTime={() => setAddTime(true)} />}
    </Screen>
    <Sheet open={addTime} title="Add time" variant="adaptive" dismissible={!savingExposure}
      onClose={() => { if (!exposureWrite.current) setAddTime(false); }} onClosed={directAddTime ? close : undefined}>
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
