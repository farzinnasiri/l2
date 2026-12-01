import { useAuth, useSignIn, useSignUp, useSSO } from '@clerk/expo';
import { makeRedirectUri } from 'expo-auth-session';
import { Image } from 'expo-image';
import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { maybeCompleteAuthSession } from 'expo-web-browser';
import { useRef, useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button, Card, Field, Label, Waiting, useColors } from '@/components/ui';
import { CollectionPaper } from '@/components/collection-header';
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
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const lock = useRef(false);

  async function run(action: () => Promise<void>) {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError('');
    setNotice('');
    try { await action(); }
    catch (failure) { setError(authMessage(failure)); }
    finally { lock.current = false; setBusy(false); }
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

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
        <CollectionPaper />
        <ScrollView keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets={Platform.OS === 'ios'}
          style={{ flex: 1 }} contentContainerStyle={styles.scroll}>
          <View style={styles.column}>
            <Pressable accessibilityRole="link" accessibilityLabel="L2 home" disabled={busy} onPress={() => router.replace('/')}
              style={styles.brand}>
              <Image alt="" accessible={false} source={require('../../../../public/brand/l2-face-smile-transparent.svg')} style={styles.mark} />
            </Pressable>
            <View style={styles.heading}>
              <Label variant="title" style={styles.title}>{title}</Label>
              <Label variant="muted" style={styles.center}>{subtitle}</Label>
            </View>
            <Card variant="raised">
              {step === 'credentials' && <Button label="Continue with Google" variant="secondary" disabled={busy} onPress={() => { void run(google); }} />}
              {showEmail && <Field label="Email address" value={email} onChangeText={setEmail} keyboardType="email-address"
                autoComplete="email" autoCapitalize="none" autoCorrect={false} editable={!busy} />}
              {showCode && <Field label="Verification code" value={code} keyboardType="number-pad" autoComplete="one-time-code"
                onChangeText={text => setCode(text.replace(/\D/g, '').slice(0, 6))} editable={!busy} />}
              {showPassword && <Field label={step === 'reset-code' ? 'New password' : 'Password'} value={password} onChangeText={setPassword}
                secureTextEntry autoComplete={signup || resetting ? 'new-password' : 'current-password'} editable={!busy}
                onSubmitEditing={() => { if (valid) void run(submit); }} />}
              {error !== '' && <Label color={colors.danger} accessibilityLiveRegion="assertive">{error}</Label>}
              {notice !== '' && <Label variant="muted" accessibilityLiveRegion="polite">{notice}</Label>}
              <Button label={busy ? 'One moment…' : step === 'reset-email' ? 'Send code' : 'Continue'}
                onPress={() => { void run(submit); }} disabled={busy || !valid} />
              {showCode && <Button label="Send another code" variant="ghost" onPress={() => { void run(resend); }} disabled={busy} />}
            </Card>
            {step === 'credentials' ? <>
              {!signup && <Button label="Forgot password?" variant="ghost" disabled={busy}
                onPress={() => { setPassword(''); setError(''); setStep('reset-email'); }} />}
              <Button label={signup ? 'Already have an account? Sign in' : 'Create an account'} variant="ghost" disabled={busy}
                onPress={() => router.replace({ pathname: signup ? '/sign-in' : '/sign-up', params: { returnTo: String(destination) } })} />
            </> : <Button label="Back to sign in" variant="ghost" disabled={busy} onPress={() => {
              void signIn?.reset();
              void signUp?.reset();
              setError(''); setNotice(''); setPassword(''); setCode(''); setStep('credentials');
            }} />}
            {!busy && <OtherAuthOptions signup={signup} destination={String(destination)} />}
          </View>
        </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  scroll: { flexGrow: 1, justifyContent: 'center', paddingHorizontal: 16, paddingVertical: 32 },
  column: { width: '100%', maxWidth: 416, alignSelf: 'center', gap: 16 },
  brand: { alignSelf: 'center', borderRadius: 16 },
  mark: { width: 56, height: 56 },
  heading: { gap: 4, marginBottom: 4 },
  title: { fontSize: 24, lineHeight: 32, textAlign: 'center', fontFamily: 'Inter-Bold' },
  center: { textAlign: 'center' },
});
