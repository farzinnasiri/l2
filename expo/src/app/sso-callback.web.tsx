import { useClerk } from '@clerk/expo';
import { useEffect, useRef, useState } from 'react';
import { router, useLocalSearchParams } from 'expo-router';
import { Button, Screen, Waiting } from '@/components/ui';
import { authDestination } from '@/shell/return-destination';

export default function SSOCallbackRoute() {
  const clerk = useClerk();
  const params = useLocalSearchParams<{ returnTo?: string; redirect_url?: string }>();
  const destination = String(authDestination(params));
  const handled = useRef(false);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (!clerk.loaded || handled.current) return;
    handled.current = true;
    void clerk.handleRedirectCallback({
      signInUrl: '/sign-in',
      signUpUrl: '/sign-up',
      signInFallbackRedirectUrl: destination,
      signUpFallbackRedirectUrl: destination,
    }).catch(() => setFailed(true));
  }, [clerk, clerk.loaded, destination]);
  return failed
    ? <Screen title="Could not finish signing in"><Button label="Try again" onPress={() => router.replace({ pathname: '/sign-in', params: { returnTo: destination } })} /></Screen>
    : <Waiting label="Signing you in…" />;
}
