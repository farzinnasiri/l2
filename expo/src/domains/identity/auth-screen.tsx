import { useAuth, useSignIn, useSignUp, useSSO } from '@clerk/expo';
import { makeRedirectUri } from 'expo-auth-session';
import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { maybeCompleteAuthSession } from 'expo-web-browser';
import { useRef, useState } from 'react';
import { ActivityIndicator, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { ChevronLeft } from 'lucide-react-native';
import Svg, { Path } from 'react-native-svg';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button, CircleButton, Field, Label, PressableScale, Waiting, useColors } from '@/components/ui';
import { L2Face } from '@/platform/sensory/l2-face/l2-face';
import { authDestination } from '@/shell/return-destination';
import { clearNativeSsoDestination, rememberNativeSsoDestination } from './native-sso-destination';
import { OtherAuthOptions } from './other-auth-options';

maybeCompleteAuthSession();

function authMessage(error: unknown) {
  if (error && typeof error === 'object' && 'errors' in error && Array.isArray(error.errors)) {
    const first = error.errors[0];
    if (typeof first?.longMessage === 'string') return first.longMessage;
    if (typeof first?.message === 'string') return first.message;
  }
  if (error && typeof error === 'object' && 'message' in error && typeof error.message === 'string') return error.message;
  return 'Could not continue. Please try again.';
}

type Step = 'credentials' | 'verify' | 'device' | 'reset-email' | 'reset-code';

export function AuthScreen({ signup = false }: { signup?: boolean }) {
  const { isLoaded, isSignedIn } = useAuth();
  const { signIn } = useSignIn();
  const { signUp } = useSignUp();
  const { startSSOFlow } = useSSO();
  const params = useLocalSearchParams<{ returnTo?: string; redirect_url?: string }>();
  const destination = authDestination(params);
  const colors = useColors();
  const [step, setStep] = useState<Step>('credentials');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState<'google' | 'email' | 'resend' | null>(null);
  const [withEmail, setWithEmail] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const lock = useRef(false);

  async function run(kind: 'google' | 'email' | 'resend', action: () => Promise<void>) {
    if (lock.current) return;
    lock.current = true;
    setBusy(kind);
    setError('');
    setNotice('');
    try { await action(); }
    catch (failure) { setError(authMessage(failure)); }
    finally { lock.current = false; setBusy(null); }
  }

  async function finishSignIn() {
    if (!signIn) return;
    if (signIn.status === 'needs_client_trust' || signIn.status === 'needs_second_factor') {
      const result = await signIn.mfa.sendEmailCode();
      if (result.error) throw result.error;
      setCode('');
      setStep('device');
      return;
    }
    if (signIn.status !== 'complete') throw new Error('Your account needs another verification method.');
    const result = await signIn.finalize();
    if (result.error) throw result.error;
  }

  async function submit() {
    if (!signIn || !signUp) return;
    if (step === 'verify') {
      const result = await signUp.verifications.verifyEmailCode({ code: code.trim() });
      if (result.error) throw result.error;
      if (signUp.status !== 'complete') throw new Error('Your account needs another verification step.');
      const finished = await signUp.finalize();
      if (finished.error) throw finished.error;
    } else if (step === 'device') {
      const result = await signIn.mfa.verifyEmailCode({ code: code.trim() });
      if (result.error) throw result.error;
      if (signIn.status !== 'complete') throw new Error('Your account needs another verification method.');
      await finishSignIn();
    } else if (step === 'reset-email') {
      const started = await signIn.create({ identifier: email.trim() });
      if (started.error) throw started.error;
      const result = await signIn.resetPasswordEmailCode.sendCode();
      if (result.error) throw result.error;
      setStep('reset-code');
    } else if (step === 'reset-code') {
      const verified = await signIn.resetPasswordEmailCode.verifyCode({ code: code.trim() });
      if (verified.error) throw verified.error;
      const changed = await signIn.resetPasswordEmailCode.submitPassword({ password });
      if (changed.error) throw changed.error;
      await finishSignIn();
    } else if (signup) {
      const result = await signUp.password({ emailAddress: email.trim(), password });
      if (result.error) throw result.error;
      if (signUp.status === 'complete') {
        const finished = await signUp.finalize();
        if (finished.error) throw finished.error;
      } else {
        const sent = await signUp.verifications.sendEmailCode();
        if (sent.error) throw sent.error;
        setStep('verify');
      }
    } else {
      const result = await signIn.password({ emailAddress: email.trim(), password });
      if (result.error) throw result.error;
      await finishSignIn();
    }
  }

  async function resend() {
    const result = step === 'verify' ? await signUp?.verifications.sendEmailCode()
      : step === 'device' ? await signIn?.mfa.sendEmailCode()
      : await signIn?.resetPasswordEmailCode.sendCode();
    if (result?.error) throw result.error;
    setNotice('A new code is on its way.');
  }

  async function google() {
    if (Platform.OS === 'web') {
      const origin = window.location.origin;
      const callback = new URL('/sso-callback', origin);
      callback.searchParams.set('returnTo', String(destination));
      const result = await signIn?.sso({ strategy: 'oauth_google', redirectUrl: origin + destination, redirectCallbackUrl: callback.toString() });
      if (result?.error) throw result.error;
      return;
    }
    await rememberNativeSsoDestination(String(destination));
    try {
      const result = await startSSOFlow({ strategy: 'oauth_google', redirectUrl: makeRedirectUri({ path: 'sso-callback' }) });
      if (result.createdSessionId) await result.setActive?.({ session: result.createdSessionId });
      else if (result.authSessionResult?.type === 'success') throw new Error('Google sign-in needs another verification step.');
    } finally { await clearNativeSsoDestination(); }
  }

  if (!isLoaded) return <Waiting />;
  if (isSignedIn) return <Redirect href={destination} />;
  const working = busy !== null;

  const showCode = step === 'verify' || step === 'device' || step === 'reset-code';
  const showEmail = step === 'credentials' || step === 'reset-email';
  const showPassword = step === 'credentials' || step === 'reset-code';
  const valid = (!showEmail || email.trim().includes('@'))
    && (!showPassword || password.length > 0) && (!showCode || code.length === 6);
  const resetting = step === 'reset-email' || step === 'reset-code';
  const title = resetting ? 'Reset password' : showCode ? 'Check your email' : signup ? 'Start with L2' : 'Welcome back';
  const subtitle = showCode ? `Enter the code sent to ${email.trim()}.`
    : resetting ? 'We’ll email you a code to reset your password.'
      : signup ? 'A few minutes of setup, then your first conversation.' : 'Pick up where you left off.';

  const form = <View style={styles.form}>
    {showEmail && <Field label="Email address" value={email} onChangeText={setEmail} keyboardType="email-address" style={styles.input}
      autoFocus={step === 'credentials'} autoComplete="email" autoCapitalize="none" autoCorrect={false} editable={!working} />}
    {showCode && <Field label="Verification code" value={code} keyboardType="number-pad" autoComplete="one-time-code" style={styles.input}
      autoFocus onChangeText={text => setCode(text.replace(/\D/g, '').slice(0, 6))} editable={!working} />}
    {showPassword && <Field label={step === 'reset-code' ? 'New password' : 'Password'} value={password} onChangeText={setPassword} style={styles.input}
      secureTextEntry autoComplete={signup || resetting ? 'new-password' : 'current-password'} editable={!working}
      onSubmitEditing={() => { if (valid) void run('email', submit); }} />}
    <Button label={busy === 'email' ? 'One moment…' : step === 'reset-email' ? 'Send code' : signup && step === 'credentials' ? 'Create account' : 'Continue'}
      onPress={() => { void run('email', submit); }} disabled={working || !valid} />
    {showCode && <Button label={busy === 'resend' ? 'Sending…' : 'Send another code'} variant="ghost" onPress={() => { void run('resend', resend); }} disabled={working} />}
    {step === 'credentials' && !signup && <Button label="Forgot password?" variant="ghost" disabled={working}
      onPress={() => { setPassword(''); setError(''); setStep('reset-email'); }} />}
  </View>;
  const message = error ? <Label color={colors.danger} accessibilityLiveRegion="assertive" style={styles.center}>{error}</Label>
    : notice ? <Label variant="muted" accessibilityLiveRegion="polite" style={styles.center}>{notice}</Label> : null;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
        <ScrollView keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets={Platform.OS === 'ios'}
          style={{ flex: 1 }} contentContainerStyle={styles.scroll}>
          <View style={styles.back}>
            <CircleButton label="Back" icon={ChevronLeft} onPress={() => {
              if (working) return;
              if (step !== 'credentials') {
                void signIn?.reset();
                void signUp?.reset();
                setError(''); setNotice(''); setPassword(''); setCode(''); setStep('credentials');
              } else if (withEmail) { setError(''); setWithEmail(false); }
              else router.replace('/');
            }} />
          </View>
          <View style={styles.column}>
            <View style={styles.heading}>
              <L2Face size={withEmail || step !== 'credentials' ? 84 : 136} expression={busy ? 'excited' : 'happy'} doing={busy ? 'thinking' : undefined} />
              <Label variant="title" style={styles.title}>{title}</Label>
              <Label variant="muted" style={styles.center}>{subtitle}</Label>
            </View>
            {step === 'credentials' && !withEmail ? <View style={styles.form}>
              <PressableScale accessibilityRole="button" accessibilityLabel="Continue with Google" accessibilityState={{ busy: busy === 'google', disabled: working }}
                disabled={working} onPress={() => { void run('google', google); }}
                contentStyle={[styles.google, { backgroundColor: colors.text }]}>
                {busy === 'google' ? <ActivityIndicator color={colors.background} /> : <GoogleMark />}
                <Label color={colors.background} style={styles.googleLabel}>{busy === 'google' ? 'Opening Google…' : 'Continue with Google'}</Label>
              </PressableScale>
              {message}
              <Button label="Use email instead" variant="secondary" disabled={working} onPress={() => { setError(''); setWithEmail(true); }} />
            </View> : <>{form}{message}</>}
            {step === 'credentials' && <View style={styles.more}>
              <Button label={signup ? 'I already have an account' : 'I’m new here'} variant="ghost" disabled={working}
                onPress={() => router.replace({ pathname: signup ? '/sign-in' : '/sign-up', params: { returnTo: String(destination) } })} />
              {withEmail && <OtherAuthOptions signup={signup} destination={String(destination)} disabled={working} />}
            </View>}
          </View>
        </ScrollView>
    </SafeAreaView>
  );
}

function GoogleMark() {
  return <View style={styles.googleMark}><Svg width={18} height={18} viewBox="0 0 48 48" accessible={false}>
    <Path fill="#4285F4" d="M45.1 24.5c0-1.6-.1-3.1-.4-4.5H24v8.5h11.8c-.5 2.8-2.1 5.1-4.4 6.7v5.5h7.1c4.2-3.8 6.6-9.5 6.6-16.2z" />
    <Path fill="#34A853" d="M24 46c5.9 0 10.9-2 14.5-5.3l-7.1-5.5c-2 1.3-4.5 2.1-7.4 2.1-5.7 0-10.5-3.9-12.3-9.1H4.4v5.7C8 41.1 15.4 46 24 46z" />
    <Path fill="#FBBC05" d="M11.7 28.2c-.4-1.3-.7-2.7-.7-4.2s.3-2.9.7-4.2v-5.7H4.4C2.9 17.1 2 20.4 2 24s.9 6.9 2.4 9.9l7.3-5.7z" />
    <Path fill="#EA4335" d="M24 10.8c3.2 0 6.1 1.1 8.4 3.3l6.3-6.3C34.9 4.2 29.9 2 24 2 15.4 2 8 6.9 4.4 14.1l7.3 5.7c1.8-5.2 6.6-9 12.3-9z" />
  </Svg></View>;
}

const styles = StyleSheet.create({
  scroll: { flexGrow: 1, paddingHorizontal: 20, paddingBottom: 24 },
  back: { minHeight: 52, justifyContent: 'center', alignItems: 'flex-start' },
  column: { flexGrow: 1, width: '100%', maxWidth: 416, alignSelf: 'center', gap: 20, justifyContent: 'center', paddingBottom: 32 },
  heading: { alignItems: 'center', gap: 6 },
  title: { fontSize: 30, lineHeight: 37, letterSpacing: -0.7, textAlign: 'center', fontFamily: 'Inter-Bold', marginTop: 12 },
  center: { textAlign: 'center' },
  form: { gap: 12 },
  input: { minHeight: 52 },
  more: { gap: 2 },
  google: { minHeight: 56, borderRadius: 28, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10 },
  googleMark: { width: 28, height: 28, borderRadius: 14, backgroundColor: '#ffffff', alignItems: 'center', justifyContent: 'center' },
  googleLabel: { fontFamily: 'Inter-SemiBold', fontSize: 17, lineHeight: 22 },
});
