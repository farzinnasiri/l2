import { useAuth } from '@clerk/expo';
import { useSignIn, useSignUp } from '@clerk/expo/legacy';
import { Redirect, useLocalSearchParams, type Href } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Waiting } from '@/components/ui';
import { restoreAppDestination } from '@/shell/return-destination';
import { clearNativeSsoDestination, readNativeSsoDestination } from '@/domains/identity/native-sso-destination';

export default function SSOCallbackRoute() {
  const { isLoaded, isSignedIn } = useAuth();
  const { rotating_token_nonce: nonce, created_session_id: hostedSession } = useLocalSearchParams<{
    rotating_token_nonce?: string; created_session_id?: string;
  }>();
  const { signIn, setActive } = useSignIn();
  const { signUp } = useSignUp();
  const [storedDestination, setStoredDestination] = useState<string | null>();
  const [failed, setFailed] = useState(false);
  const handled = useRef(false);

  useEffect(() => {
    void readNativeSsoDestination().then(setStoredDestination, () => setStoredDestination(null));
  }, []);

  useEffect(() => {
    if (storedDestination === undefined || !isLoaded) return;
    if (isSignedIn) {
      void clearNativeSsoDestination();
      return;
    }
    // Hosted Auth's in-process SDK owns its state and PKCE verifier.
    if (!storedDestination || !nonce || hostedSession) {
      setFailed(true);
      return;
    }
    if (!signIn || !signUp || !setActive || handled.current) return;
    handled.current = true;
    void (async () => {
      const attempt = await signIn.reload({ rotatingTokenNonce: nonce });
      const session = attempt.firstFactorVerification.status === 'transferable'
        ? (await signUp.create({ transfer: true })).createdSessionId
        : attempt.createdSessionId;
      if (!session) throw new Error('Google sign-in needs another verification step.');
      await setActive({ session });
    })().catch(() => {
      void clearNativeSsoDestination();
      setFailed(true);
    });
  }, [hostedSession, isLoaded, isSignedIn, nonce, setActive, signIn, signUp, storedDestination]);

  if (!isLoaded || storedDestination === undefined) return <Waiting label="Signing you in…" />;
  const destination: Href = restoreAppDestination(storedDestination ?? undefined);
  if (isSignedIn) return <Redirect href={destination} />;
  if (failed) return <Redirect href={{ pathname: '/sign-in', params: { returnTo: String(destination) } }} />;
  return <Waiting label="Signing you in…" />;
}
