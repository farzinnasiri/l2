import { useClerk } from '@clerk/expo';
import { Redirect, usePathname, useGlobalSearchParams } from 'expo-router';
import { useContext, useEffect, useState, type ReactNode } from 'react';
import { Button, Label, Screen, Waiting } from '@/components/ui';
import { useL2 } from '@/shell/l2-provider';
import { appDestination } from './return-destination';
import { ClerkConnectionContext } from '@/platform/convex/clerk-auth';

const CONNECTION_PATIENCE_MS = 10_000;

export function AccountGate({ children }: { children: ReactNode }) {
  const { loading, isSignedIn, isAuthenticated, setupError, retryAccount } = useL2();
  const { signOut } = useClerk();
  const pathname = usePathname();
  const params = useGlobalSearchParams();
  const returnTo = String(appDestination(pathname, params));
  const { retry: retryConnection } = useContext(ClerkConnectionContext);
  const connecting = !loading && isSignedIn && !isAuthenticated;
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    if (!connecting) return;
    const timer = setTimeout(() => setSlow(true), CONNECTION_PATIENCE_MS);
    return () => { clearTimeout(timer); setSlow(false); };
  }, [connecting]);
  if (loading) return <Waiting />;
  if (!isSignedIn) return <Redirect href={{ pathname: '/sign-in', params: { returnTo } }} />;
  if (!isAuthenticated && !setupError && !slow) return <Waiting />;
  if (!isAuthenticated || setupError) return (
    <Screen title="L2 can’t connect">
      <Label>{setupError ?? 'Check your internet connection. L2 keeps trying on its own.'}</Label>
      <Button label="Try again" onPress={setupError ? retryAccount : retryConnection} />
      <Button label="Sign out" variant="ghost" onPress={() => { void signOut(); }} />
    </Screen>
  );
  return <>{children}</>;
}
