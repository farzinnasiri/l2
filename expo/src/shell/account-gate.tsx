import { useClerk } from '@clerk/expo';
import { Redirect, usePathname, useGlobalSearchParams } from 'expo-router';
import type { ReactNode } from 'react';
import { Button, Label, Screen, Waiting } from '@/components/ui';
import { useL2 } from '@/shell/l2-provider';
import { appDestination } from './return-destination';
import { useContext } from 'react';
import { ClerkConnectionContext } from '@/platform/convex/clerk-auth';

export function AccountGate({ children }: { children: ReactNode }) {
  const { loading, isSignedIn, isAuthenticated, setupError, retryAccount } = useL2();
  const { signOut } = useClerk();
  const pathname = usePathname();
  const params = useGlobalSearchParams();
  const returnTo = String(appDestination(pathname, params));
  const { retry: retryConnection } = useContext(ClerkConnectionContext);
  if (loading) return <Waiting />;
  if (!isSignedIn) return <Redirect href={{ pathname: '/sign-in', params: { returnTo } }} />;
  if (!isAuthenticated || setupError) return (
    <Screen title="Connecting your account">
      <Label>{setupError ?? 'L2 is waiting for a secure connection. Check your internet connection.'}</Label>
      <Button label="Try again" onPress={setupError ? retryAccount : retryConnection} />
      <Button label="Sign out" variant="ghost" onPress={() => { void signOut(); }} />
    </Screen>
  );
  return <>{children}</>;
}
