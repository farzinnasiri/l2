import type { MiddlewareFunction, MiddlewareSettings } from 'expo-server';

export const unstable_settings: MiddlewareSettings = {
  matcher: { methods: ['GET', 'HEAD'], patterns: ['/'] },
};

const openReturningSession: MiddlewareFunction = request => {
  const cookies = request.headers.get('cookie') ?? '';
  if (!/(?:^|;\s*)__client_uat=[1-9]\d*(?:;|$)/.test(cookies)) return;
  return new Response(null, {
    status: 307,
    headers: { Location: '/home', 'Cache-Control': 'private, no-store' },
  });
};

export default openReturningSession;
