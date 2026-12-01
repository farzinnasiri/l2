import { randomUUID } from 'expo-crypto';
import { usePathname } from 'expo-router';
import { useEffect } from 'react';
import { Platform } from 'react-native';
import { useL2 } from '@/shell/l2-provider';
import { createWideEvent, initWideEvents, type WideEventSink } from '@l2/platform/observability/wide-events';
import { safeWideEventProperties } from '@l2/platform/observability/wide-events/privacy';

const token = process.env.EXPO_PUBLIC_POSTHOG_PROJECT_TOKEN;
const host = process.env.EXPO_PUBLIC_POSTHOG_HOST;
let started = false;
let anonymousId: string;

function initialize() {
  if (started) return;
  started = true;
  if (!token || !host) { initWideEvents({ enabled: false }); return; }
  let endpoint: URL;
  try { endpoint = new URL('/i/v0/e/', host); }
  catch { initWideEvents({ enabled: false }); return; }

  const sink: WideEventSink = {
    send(event) {
      const properties = safeWideEventProperties(event);
      anonymousId ??= randomUUID();
      void fetch(endpoint.href, { method: 'POST', credentials: 'omit', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token, event: 'client_wide_event', timestamp: event['event.timestamp'],
          properties: { ...properties, distinct_id: event['user.id'] ?? anonymousId, $process_person_profile: !!event['user.id'] },
        }),
      }).catch(() => { /* An unreachable analytics endpoint must not block a session. */ });
    },
  };
  initWideEvents({ sinks: [sink], serviceVersion: '0.1.0' });
}

type ErrorHandler = (error: Error, fatal?: boolean) => void;
const nativeErrors = (globalThis as typeof globalThis & { ErrorUtils?: {
  getGlobalHandler: () => ErrorHandler; setGlobalHandler: (handler: ErrorHandler) => void;
} }).ErrorUtils;

export function ClientObservability() {
  const path = usePathname();
  const route = path.replace(/^\/(term|reading)\/[^/]+$/, '/$1/[id]');
  const { user, profile, loading } = useL2();
  const id = user?._id;
  const language = profile?.learningLanguage;
  const level = profile?.proficiencyLevel;
  useEffect(() => {
    if (!token || !host || loading) return;
    initialize();
    const event = createWideEvent('route_view').set('event.kind', 'navigation').set('http.route', route);
    if (id) event.setUser(id, { learningLanguage: language, proficiencyLevel: level });
    event.success().emit();

    function report(slug: string) {
      const failure = createWideEvent('client_error').set('http.route', route);
      if (id) failure.setUser(id);
      failure.failure('Expo client error', slug).emit();
    }
    if (Platform.OS === 'web') {
      const onError = () => report('browser-window-error');
      const onRejection = () => report('browser-unhandled-rejection');
      window.addEventListener('error', onError);
      window.addEventListener('unhandledrejection', onRejection);
      return () => {
        window.removeEventListener('error', onError);
        window.removeEventListener('unhandledrejection', onRejection);
      };
    }
    if (!nativeErrors) return;
    const previous = nativeErrors.getGlobalHandler();
    const handler: ErrorHandler = (error, fatal) => {
      report(fatal ? 'native-fatal-error' : 'native-error');
      previous?.(error, fatal);
    };
    nativeErrors.setGlobalHandler(handler);
    return () => { if (nativeErrors.getGlobalHandler() === handler) nativeErrors.setGlobalHandler(previous); };
  }, [id, language, level, loading, route]);
  return null;
}
