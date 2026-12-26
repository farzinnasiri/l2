import { useHostedAuth } from '@clerk/expo/hosted-auth';
import { makeRedirectUri } from 'expo-auth-session';
import { useState } from 'react';
import { Button, Label, useColors } from '@/components/ui';
import { clearNativeSsoDestination, rememberNativeSsoDestination } from './native-sso-destination';

export function OtherAuthOptions({ signup, destination, disabled }: { signup: boolean; destination: string; disabled?: boolean }) {
  const colors = useColors();
  const { startHostedAuth } = useHostedAuth();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);

  async function open() {
    setBusy(true); setError(false);
    try {
      await rememberNativeSsoDestination(destination);
      const result = await startHostedAuth({ mode: signup ? 'sign-up' : 'sign-in', redirectUrl: makeRedirectUri({ path: 'sso-callback' }) });
      if (!result.createdSessionId && result.authSessionResult?.type === 'success') setError(true);
    } catch { setError(true); }
    finally { await clearNativeSsoDestination(); setBusy(false); }
  }

  return <>
    <Button label={busy ? 'Opening…' : 'Other account options'} variant="ghost" disabled={busy || disabled} onPress={() => void open()} />
    {error && <Label variant="caption" color={colors.danger}>Could not finish account verification. Please try again.</Label>}
  </>;
}
