import { duration as motionDuration, easing as motionEasing } from '@/theme/motion';
import { useState } from 'react';
import { Redirect, router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Animated, { FadeInUp, useReducedMotion } from 'react-native-reanimated';
import { LANDING_LANGUAGE_PROFILES } from '@l2/components/landing-page/landing-language';
import { LANGUAGES, type LanguageCode } from '@l2/domains/learning-profile/languages';
import { Button, Card, Label, Screen, Waiting, useColors } from '@/components/ui';
import { PreparationFace } from '@/domains/learning-profile/preparation-face';
import { useL2 } from '@/shell/l2-provider';

export default function WelcomeRoute() {
  const { loading, isSignedIn } = useL2();
  const p = useColors();
  const reduced = useReducedMotion();
  const [language, setLanguage] = useState<LanguageCode>('it');
  const [explained, setExplained] = useState(false);
  const demo = LANDING_LANGUAGE_PROFILES.find(item => item.code === language) ?? LANDING_LANGUAGE_PROFILES[0];
  if (loading) return <Waiting />;
  if (isSignedIn) return <Redirect href="/home" />;
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: p.background }}>
      <Screen>
        <View style={styles.welcome}>
          <View style={styles.header}>
            <Label variant="heading">L2</Label>
            <Button label="Sign in" variant="ghost" onPress={() => router.push('/sign-in')} />
          </View>
          <Animated.View key={language} entering={reduced ? undefined : FadeInUp.duration(motionDuration.surface).easing(motionEasing.out)} style={styles.hero}>
            <PreparationFace expression={demo.expression} accessory={demo.accessory} size={146} />
            <Label color={p.accent}>Hi, I’m L2.</Label>
            <Label variant="title" style={styles.center}>Your {LANGUAGES[language].label} teacher who picks up where you left off.</Label>
            <Label variant="muted" style={styles.center}>{demo.invitation}</Label>
          </Animated.View>
          <View accessibilityRole="radiogroup" accessibilityLabel="Choose a language" style={styles.languages}>
            {LANDING_LANGUAGE_PROFILES.map(({ code }) => (
              <Pressable key={code} accessibilityRole="radio" accessibilityState={{ checked: language === code }}
                onPress={() => { setLanguage(code); setExplained(false); }}
                style={[styles.language, { borderColor: language === code ? p.accent : p.border,
                  backgroundColor: language === code ? p.accentSoft : p.background }]}>
                <Label variant="caption">{LANGUAGES[code].flag} {LANGUAGES[code].label}</Label>
              </Pressable>
            ))}
          </View>
          <Button label={`Start learning ${LANGUAGES[language].label}`} onPress={() => router.push('/sign-up')} />
          <Card>
            <Label variant="heading">See how I teach</Label>
            <Label>{demo.pre}<Label color={p.accent}>{demo.phrase}</Label>{demo.post}</Label>
            <Button label={explained ? 'Hide explanation' : `Explain “${demo.phrase}”`} variant="secondary"
              onPress={() => setExplained(value => !value)} />
            {explained && <View accessibilityLiveRegion="polite">
              <Label>{demo.gloss}</Label>
              <Label variant="muted">{demo.context}</Label>
            </View>}
          </Card>
        </View>
      </Screen>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  welcome: { width: '100%', maxWidth: 480, alignSelf: 'center', gap: 18, paddingBottom: 24 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  hero: { alignItems: 'center', gap: 12, paddingVertical: 10 },
  center: { textAlign: 'center' },
  languages: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 6 },
  language: { minHeight: 44, borderWidth: 1, borderRadius: 20, justifyContent: 'center', paddingHorizontal: 10 },
});
