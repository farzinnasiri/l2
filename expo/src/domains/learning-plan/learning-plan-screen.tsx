import { useLocalSearchParams, usePreventRemove, useRouter, type ErrorBoundaryProps } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import type { Id } from '@backend/_generated/dataModel';
import { Sheet } from '@/components/sheet';
import { Button, Label, Screen, Waiting } from '@/components/ui';
import { useL2 } from '@/shell/l2-provider';
import { ExposureForm } from './exposure-form';
import { useLearningOverview } from './learning-progress';
import { PlanTab } from './plan-tab';
import { PlanBack, PlanRouteProfile } from './plan-route';

type PlanParams = { view?: string; planProfile?: string };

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

  if (!profile) return <Waiting label="Opening your Learning Profile…" />;
  return <>
    <PlanTab learningProfileId={learningProfileId} overview={overview} onAddTime={() => setAddTime(true)} />
    <Sheet open={addTime} title="Add time" variant="adaptive" dismissible={!savingExposure}
      onClose={() => { if (!exposureWrite.current) setAddTime(false); }}
      onClosed={linkedAddTime ? () => router.setParams({ view: undefined }) : undefined}>
      {overview ? <ExposureForm learningProfileId={learningProfileId} summary={overview.outsideL2} onSavingChange={onSavingChange} onSaved={() => setAddTime(false)} />
        : <Label variant="muted">Loading today’s activity…</Label>}
    </Sheet>
  </>;
}

export function LearningPlanErrorBoundary({ retry }: ErrorBoundaryProps) {
  return <Screen title="Could not open your plan">
    <Label variant="muted">Try loading it again.</Label>
    <Button label="Try again" onPress={() => { void retry(); }} />
    <PlanBack />
  </Screen>;
}
