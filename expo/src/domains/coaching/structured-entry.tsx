import { useMutation } from 'convex/react';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { api } from '@backend/_generated/api';
import type { Id } from '@backend/_generated/dataModel';
import { Button, Label, Waiting } from '@/components/ui';
import { resolveCoachLearningActivityEntry } from '@/domains/coaching/learning-activity-entry';
import { structuredEnabled, structuredError, structuredMode, type ActivityEntry, type Availability, type CoachProfile, type SpeakingAvailability } from './structured-model';
import { StructuredSetup } from './structured-setup';
import { SpeakingSetup } from './structured-speaking';
import { ReadingLabSetup } from './reading-lab';
import { StructuredError, StructuredPage } from './structured-ui';

export function StructuredActivityEntry({ id, profile, availability, speakingAvailability, onOpen, onOpenReading, onExit }: {
  id: Id<'masteryMissions'>;
  profile: CoachProfile;
  availability: Availability | undefined;
  speakingAvailability: SpeakingAvailability | undefined;
  onOpen: (id: Id<'coachSessions'>) => void;
  onOpenReading: (id: Id<'coachSessions'>) => void;
  onExit: () => void;
}) {
  const open = useMutation(api.domains.learning_plan.interface.openActivity);
  const [activity, setActivity] = useState<ActivityEntry>();
  const [error, setError] = useState<string | null>(null);
  const [version, setVersion] = useState(0);
  const request = useRef<ReturnType<typeof open> | null>(null);
  const latestOnOpen = useRef(onOpen);
  useLayoutEffect(() => { latestOnOpen.current = onOpen; });
  const learningProfileId = profile.learningProfileId;

  useEffect(() => {
    let subscribed = true;
    request.current ??= open({ learningProfileId, activityId: id });
    void request.current.then(launch => {
      if (!subscribed) return;
      if ('examSessionId' in launch) {
        latestOnOpen.current(launch.examSessionId);
        return;
      }
      const coachLaunch = resolveCoachLearningActivityEntry(launch);
      if (!coachLaunch) {
        setError('This activity opens somewhere else.');
        return;
      }
      setActivity({ id, launch: coachLaunch });
    }).catch(reason => {
      if (subscribed) setError(structuredError(reason, 'Couldn’t open this activity.'));
    });
    return () => { subscribed = false; };
  }, [id, learningProfileId, open, version]);

  if (error) return <StructuredPage>
    <StructuredError message={error} />
    <Button label="Try again" variant="secondary" onPress={() => {
      request.current = null;
      setError(null);
      setVersion(current => current + 1);
    }} />
  </StructuredPage>;
  if (!activity) return <Waiting label="Opening your activity…" />;
  if (activity.launch.kind === 'reading_lab') return <StructuredPage setup>
    <ReadingLabSetup learningProfileId={learningProfileId} activityId={id} interestAreas={profile.interestAreas}
      preset={activity.launch} allowed={availability?.capabilities.reading_lab_start.allowed === true} onSession={onOpenReading} onExit={onExit} />
  </StructuredPage>;
  const mode = structuredMode(activity.launch.kind);
  if (!mode || !structuredEnabled(mode, profile)) return <StructuredPage><Label>This activity isn’t available.</Label></StructuredPage>;
  return mode === 'speaking'
    ? <SpeakingSetup profile={profile} availability={speakingAvailability} activity={activity} onExit={onExit} />
    : <StructuredSetup key={mode} mode={mode} profile={profile} availability={availability} activity={activity} onOpen={onOpen} onExit={onExit} />;
}
