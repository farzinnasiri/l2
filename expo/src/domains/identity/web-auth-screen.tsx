import { useAuth } from '@clerk/expo';
import { SignIn, SignUp } from '@clerk/expo/web';
import { Image } from 'expo-image';
import { Link, Redirect, useLocalSearchParams } from 'expo-router';
import { Waiting } from '@/components/ui';
import { authDestination } from '@/shell/return-destination';
import { useColors } from '@/theme/appearance';
import { AuthShell, L2_AUTH_APPEARANCE } from '@l2/domains/identity/ui/auth-shell';

export function WebAuthScreen({ signup = false }: { signup?: boolean }) {
  const { isLoaded, isSignedIn } = useAuth();
  const params = useLocalSearchParams<{ returnTo?: string; redirect_url?: string }>();
  const destination = authDestination(params);
  const colors = useColors();

  if (!isLoaded) return <Waiting />;
  if (isSignedIn) return <Redirect href={destination} />;

  const query = `?returnTo=${encodeURIComponent(String(destination))}`;
  const appearance = {
    colorScheme: colors.dark ? 'dark' : 'light',
    '--primary-surface': colors.accentSurface,
    '--background': colors.background,
    '--foreground': colors.text,
    '--primary': colors.accent,
    '--primary-foreground': colors.onAccent,
    '--card': colors.card,
    '--muted': colors.mutedSurface,
    '--muted-foreground': colors.muted,
    '--border': colors.border,
    '--ring': colors.focus,
    '--destructive': colors.danger,
    '--success': colors.success,
    '--font-inter': 'Inter',
    '--auth-title-font': 'Inter-Bold',
  } as const;
  const homeLink = <Link href="/" asChild><a aria-label="L2 home">
    <Image source={require('../../../../public/brand/l2-face-smile-transparent.svg')} alt="L2" style={{ width: 56, height: 56 }} />
  </a></Link>;

  return <div style={{ flex: 1, minHeight: 0, overflowY: 'auto' }}>
    <AuthShell mode={signup ? 'signUp' : 'signIn'} homeLink={homeLink} style={appearance}>
      {signup
        ? <SignUp appearance={L2_AUTH_APPEARANCE} routing="hash" forceRedirectUrl={String(destination)}
            signInUrl={`/sign-in${query}`} />
        : <SignIn appearance={L2_AUTH_APPEARANCE} routing="hash" forceRedirectUrl={String(destination)}
            signUpUrl={`/sign-up${query}`} />}
    </AuthShell>
  </div>;
}
