import type { Href } from 'expo-router';
import { PRACTICE_MODES } from '@/domains/practice/config';
import { isProfileEditSection } from '@/domains/learning-profile/profile-sections';

const id = /^[a-z0-9]{20,64}$/;
const route = /^\/(?:home|chat|explore|library|practice|feed|assessment|settings|plan|life|zone|onboarding|welcome|term\/[a-z0-9]{20,64}|reading\/[a-z0-9]{20,64})$/;
const practiceModes: string[] = Object.values(PRACTICE_MODES);
const planSection = /^[a-zA-Z0-9_.:-]{1,128}$/;
type Params = Record<string, string | string[] | undefined>;

export function appDestination(path: string, params: Params = {}): Href {
  if (!route.test(path)) return '/home';
  const query = new URLSearchParams();

  function copy(name: string, valid: (value: string) => boolean) {
    const value = params[name];
    if (typeof value === 'string' && valid(value)) query.set(name, value);
  }

  if (path === '/chat' || path === '/home') {
    copy('coachSessionId', value => id.test(value));
    if (!query.has('coachSessionId') && typeof params.sessionId === 'string' && id.test(params.sessionId)) {
      query.set('coachSessionId', params.sessionId);
    }
    copy('readingLab', value => value === '1');
    copy('readingFocus', value => value === '1');
    copy('fromHome', value => value === '1');
    copy('mode', value => ['roleplay', 'guided_learning', 'scene_description', 'speaking'].includes(value));
    copy('activity', value => id.test(value));
  }
  if (path === '/plan') {
    copy('planProfile', value => id.test(value));
    copy('view', value => ['today', 'progress', 'activity'].includes(value));
  }
  if (path === '/settings' || path === '/onboarding') copy('edit', isProfileEditSection);
  if (path === '/onboarding' || path === '/welcome') {
    copy('destination', value => value.length <= 1800 && route.test(value.split('?', 1)[0]) && !/^\/(?:onboarding|welcome)(?:[?]|$)/.test(value));
  }
  if (path === '/assessment') {
    copy('id', value => id.test(value));
    copy('begin', value => value === '1');
  }
  if (path.startsWith('/reading/')) copy('kind', value => value === 'lab');
  if (path === '/feed') copy('reading', value => id.test(value));
  if (path === '/library') copy('tab', value => ['words', 'challenges', 'readings'].includes(value));
  if (path === '/explore' || path === '/library') copy('challengeKey', value => planSection.test(value));
  if (path === '/library' || path === '/feed' || path === '/practice' || /^\/(?:reading|term)\//.test(path)) {
    copy('activity', value => id.test(value));
  }
  if (path === '/practice') {
    copy('mode', value => practiceModes.includes(value));
    copy('scope', value => value === 'everyday_1000' || value === 'all');
    copy('size', value => value === '5' || value === '10' || value === '15');
    copy('terms', value => value.length <= 700 && value.split(',').every(term => id.test(term.trim())));
  }

  const search = query.toString();
  return (search ? `${path}?${search}` : path) as Href;
}

function parseAppDestination(value: Params[string]): Href | undefined {
  if (typeof value !== 'string' || value.length > 1800) return undefined;
  const [path, search] = value.split('?', 2);
  if (!route.test(path)) return undefined;
  return appDestination(path, Object.fromEntries(new URLSearchParams(search)));
}

export function restoreAppDestination(value: Params[string]): Href {
  return parseAppDestination(value) ?? '/home';
}

export function authDestination({ returnTo, redirect_url }: Params): Href {
  return parseAppDestination(returnTo) ?? parseAppDestination(redirect_url) ?? '/home';
}

export function setupDestination(value: string | string[] | undefined): Href {
  if (typeof value !== 'string' || /^\/(?:onboarding|welcome)(?:[?]|$)/.test(value)) return '/home';
  return restoreAppDestination(value);
}
