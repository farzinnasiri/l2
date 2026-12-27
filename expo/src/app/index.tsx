import { duration as motionDuration, easing as motionEasing } from '@/theme/motion';
import { useState } from 'react';
import { Redirect, router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Animated, { FadeInUp, useReducedMotion } from 'react-native-reanimated';
import { LANDING_LANGUAGE_PROFILES, chooseLandingLanguage } from '@/components/landing-page/landing-language';
import { LANGUAGES, type LanguageCode } from '@shared/learning-profile/languages';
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
          <Animated.View key={language} entering={reduced ? undefined : FadeInUp.duration(motionDuration.surface).easing(motionEasing.out)} style={styles.hero}>
            <PreparationFace expression={demo.expression} accessory={demo.accessory} size={136} />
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
                <Text style={styles.flag}>{LANGUAGES[code].flag}</Text>
                <Label variant="caption" numberOfLines={1} color={language === code ? p.onAccentSoft : p.text} style={styles.languageName}>{LANGUAGES[code].label}</Label>
              </Pressable>
            ))}
          </View>
          <View style={styles.actions}>
            <Button label={`Start learning ${LANGUAGES[language].label}`} onPress={() => { chooseLandingLanguage(language); router.push('/sign-up'); }} />
            <Button label="I already have an account" variant="ghost" onPress={() => router.push('/sign-in')} />
          </View>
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
  welcome: { width: '100%', maxWidth: 480, alignSelf: 'center', gap: 16 },
  hero: { alignItems: 'center', gap: 10 },
  actions: { gap: 2 },
  center: { textAlign: 'center' },
  languages: { flexDirection: 'row', gap: 8 },
  language: { flex: 1, minHeight: 64, borderWidth: 1.5, borderRadius: 18, alignItems: 'center', justifyContent: 'center', gap: 2 },
  flag: { fontSize: 22, lineHeight: 28 },
  languageName: { fontFamily: 'Inter-SemiBold' },
});
