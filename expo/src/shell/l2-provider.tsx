import { useAuth, useUser } from '@clerk/expo';
import { useConvexAuth, useMutation, useQuery } from 'convex/react';
import type { FunctionReturnType } from 'convex/server';
import { createContext, useContext, useEffect, useLayoutEffect, useState, type ReactNode } from 'react';
import { Platform } from 'react-native';
import { useSystemColorScheme } from '@/theme/color-scheme';
import { api } from '@backend/_generated/api';
import type { LanguageCode } from '@l2/domains/learning-profile/languages';
import { ExaminationDrafts } from '@/domains/assessment/examination-drafts';
import { InteractionSoundProvider } from '@/platform/audio/interaction-sound';
import { type Appearance, ColorsContext, palette } from '@/theme/appearance';
import { DEFAULT_THEME_COLOR, isThemeColor, type ThemeColor } from '@l2/platform/browser/theme-colors';
import { syncBrowserAppearance } from '@/theme/browser-appearance';

type Profile = NonNullable<FunctionReturnType<typeof api.domains.learning_profile.interface.getActive>>;
type SettingsPreview = { mode?: Appearance; color?: ThemeColor; sound?: boolean };

type L2State = {
  setSettingsPreview: (preview: SettingsPreview | null) => void;
  user: FunctionReturnType<typeof api.domains.identity.interface.getCurrentProfile>;
  profile: Profile | null;
  profiles: Profile[];
  learningProfileId: Profile['learningProfileId'] | null;
  loading: boolean;
  isAuthenticated: boolean;
  isSignedIn: boolean;
  setupError: string | null;
  retryAccount: () => void;
  setLearningLanguage: (language: LanguageCode) => Promise<Profile | null>;
  settings: FunctionReturnType<typeof api.domains.identity.settings_interface.get>;
};

const L2Context = createContext<L2State | null>(null);

export function useL2() {
  const value = useContext(L2Context);
  if (!value) throw new Error('useL2 requires L2Provider');
  return value;
}

export function L2Provider({ children }: { children: ReactNode }) {
  const { isAuthenticated, isLoading } = useConvexAuth();
  const { user: clerkUser, isSignedIn, isLoaded } = useUser();
  const { sessionId } = useAuth();
  const signedIn = isSignedIn === true;
  const account = useQuery(api.domains.identity.interface.getCurrentProfile, isAuthenticated ? {} : 'skip');
  const ensureAccount = useMutation(api.domains.identity.interface.ensureCurrentUser);
  const user = account ?? null;
  const profiles = useQuery(api.domains.learning_profile.interface.list, user ? {} : 'skip');
  const profile = useQuery(api.domains.learning_profile.interface.getActive, user ? {} : 'skip');
  const settings = useQuery(api.domains.identity.settings_interface.get, user ? {} : 'skip');
  const createProfile = useMutation(api.domains.learning_profile.interface.create);
  const setActive = useMutation(api.domains.learning_profile.interface.setActive);
  const system = useSystemColorScheme();
  const [preview, setSettingsPreview] = useState<SettingsPreview | null>(null);
  const [synced, setSynced] = useState<string | null>(null);
  const [failed, setFailed] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  const email = clerkUser?.primaryEmailAddress?.emailAddress;
  const displayName = clerkUser?.fullName ?? undefined;
  const imageUrl = clerkUser?.imageUrl;
  const accountReady = account !== undefined;
  const bootstrapKey = sessionId && clerkUser?.id ? `${sessionId}:${attempt}` : null;
  const setupError = bootstrapKey && failed === bootstrapKey ? 'Could not load your L2 account. Please try again.' : null;

  useEffect(() => {
    if (!isAuthenticated || !accountReady || !bootstrapKey || synced === bootstrapKey || failed === bootstrapKey) return;
    let active = true;
    void ensureAccount({ email, displayName, imageUrl, timezoneOffsetMinutes: new Date().getTimezoneOffset() })
      .then(() => { if (active) setSynced(bootstrapKey); })
      .catch(() => { if (active) setFailed(bootstrapKey); });
    return () => { active = false; };
  }, [accountReady, bootstrapKey, displayName, email, ensureAccount, failed, imageUrl, isAuthenticated, synced]);

  const loading = !isLoaded || isLoading || (isAuthenticated && !setupError && (
    !bootstrapKey || synced !== bootstrapKey || !user || profiles === undefined || profile === undefined || settings === undefined
  ));
  const savedAppearance: Appearance = settings?.theme === 'light' || settings?.theme === 'dark' ? settings.theme : 'system';
  const savedColor = isThemeColor(settings?.themeColor) ? settings.themeColor : DEFAULT_THEME_COLOR;
  const appearance = preview?.mode ?? savedAppearance;
  const themeColor = preview?.color ?? savedColor;
  const dark = (appearance === 'system' ? system : appearance) === 'dark';
  useLayoutEffect(() => {
    if (Platform.OS !== 'web' || loading) return;
    syncBrowserAppearance(savedAppearance, savedColor, (savedAppearance === 'system' ? system : savedAppearance) === 'dark');
    if (preview?.mode || preview?.color) {
      const root = document.documentElement;
      root.dataset.appearanceMode = appearance;
      root.dataset.themeColor = themeColor;
      root.classList.toggle('dark', dark);
      root.style.colorScheme = dark ? 'dark' : 'light';
    }
  }, [appearance, dark, loading, preview, savedAppearance, savedColor, system, themeColor]);

  return (
    <L2Context.Provider value={{
      user, profile: profile ?? null, profiles: profiles ?? [], learningProfileId: profile?.learningProfileId ?? null,
      isAuthenticated, isSignedIn: signedIn, loading, setupError,
      retryAccount: () => setAttempt(value => value + 1),
      settings: settings ?? null, setSettingsPreview,
      setLearningLanguage: async language => {
        const existing = profiles?.find(candidate => candidate.learningLanguage === language);
        return existing
          ? setActive({ learningProfileId: existing.learningProfileId })
          : createProfile({ learningLanguage: language });
      },
    }}>
      <ColorsContext.Provider value={palette(dark, themeColor)}>
        <InteractionSoundProvider enabled={signedIn && (preview?.sound ?? settings?.soundEffectsEnabled !== false)}>
          <ExaminationDrafts key={clerkUser?.id ?? 'signed-out'} accountId={clerkUser?.id}>{children}</ExaminationDrafts>
        </InteractionSoundProvider>
      </ColorsContext.Provider>
    </L2Context.Provider>
  );
}
