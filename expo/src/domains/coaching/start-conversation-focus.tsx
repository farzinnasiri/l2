import { useMutation, useQuery } from 'convex/react';
import type { FunctionArgs } from 'convex/server';
import { router } from 'expo-router';
import { useRef, useState } from 'react';
import { api } from '@backend/_generated/api';
import type { Id } from '@backend/_generated/dataModel';
import { FEATURES } from '@backend/platform/features';
import { Button, Label, useColors } from '@/components/ui';

const createFocus = api.domains.coaching.interface.createFocusedGeneral;
type Focus = FunctionArgs<typeof createFocus>['focus'];

export function StartConversationFocus({ profileId, focus, disabled }: {
  profileId: Id<'learningProfiles'>; focus: Focus; disabled?: boolean;
}) {
  const colors = useColors();
  const create = useMutation(createFocus);
  const [now] = useState(Date.now);
  const access = useQuery(api.domains.coach_access.availability_interface.getStatus,
    FEATURES.CONVERSATION_FOCUS_ENABLED ? { learningProfileId: profileId, presentationNow: now } : 'skip');
  const [working, setWorking] = useState(false);
  const [error, setError] = useState(false);
  const lock = useRef(false);
  if (!access?.capabilities.conversation_focus.allowed) return null;

  async function open() {
    if (disabled || lock.current) return;
    lock.current = true; setWorking(true); setError(false);
    try {
      const session = await create({ learningProfileId: profileId, focus });
      router.push({ pathname: '/chat', params: { coachSessionId: session.id, fromHome: '1' } });
    } catch { setError(true); }
    finally { lock.current = false; setWorking(false); }
  }

  return <>
    <Button label={working ? 'Opening…' : 'Start a Conversation Focus'} variant="secondary" disabled={working || disabled} onPress={() => void open()} />
    {error && <Label variant="caption" color={colors.danger}>Could not start this Conversation Focus. Check your Coach Appointment.</Label>}
  </>;
}
