import { useEffect, useState } from 'react';
import { useMutation } from 'convex/react';
import { api } from '@backend/_generated/api';
import { Button, Label } from '@/components/ui';
import { installWebApp } from '@/platform/browser/service-worker.web';

const publicKey = process.env.EXPO_PUBLIC_WEB_PUSH_VAPID_PUBLIC_KEY;

function webPushKey(value: string): Uint8Array<ArrayBuffer> {
  const padded = value.padEnd(Math.ceil(value.length / 4) * 4, '=').replace(/-/g, '+').replace(/_/g, '/');
  return Uint8Array.from(atob(padded), character => character.charCodeAt(0));
}

async function endpointHash(value: string) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value));
  return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('');
}

type Status = 'checking' | 'ready' | 'working' | 'enabled' | 'denied' | 'unsupported' | 'error';

export function DeviceReminders() {
  const save = useMutation(api.platform.notifications.push_subscriptions_interface.save);
  const [status, setStatus] = useState<Status>('checking');

  useEffect(() => {
    let active = true;
    async function check() {
      const supported = !!publicKey && window.isSecureContext && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
      if (!supported) { if (active) setStatus('unsupported'); return; }
      if (Notification.permission === 'denied') { if (active) setStatus('denied'); return; }
      const existing = await navigator.serviceWorker.getRegistration('/').then(item => item?.pushManager.getSubscription()).catch(() => null);
      if (active) setStatus(existing ? 'enabled' : 'ready');
    }
    void check();
    return () => { active = false; };
  }, []);

  async function enroll() {
    if (!publicKey || status === 'working') return;
    setStatus('working');
    try {
      const permission = await Notification.requestPermission();
      if (permission !== 'granted') { setStatus(permission === 'denied' ? 'denied' : 'ready'); return; }
      await installWebApp();
      const registration = await navigator.serviceWorker.ready;
      const existing = await registration.pushManager.getSubscription();
      const subscription = existing ?? await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: webPushKey(publicKey) });
      const json = subscription.toJSON();
      if (!json.endpoint || !json.keys?.p256dh || !json.keys.auth) throw new Error('Incomplete push subscription');
      await save({ endpointHash: await endpointHash(json.endpoint), endpoint: json.endpoint,
        p256dh: json.keys.p256dh, auth: json.keys.auth, expirationTime: json.expirationTime ?? undefined,
        userAgentCategory: /Mobile/i.test(navigator.userAgent) ? 'mobile' : 'desktop' });
      setStatus('enabled');
    } catch { setStatus('error'); }
  }

  if (status === 'checking' || status === 'unsupported') return null;
  return <>
    <Label variant="caption">{status === 'enabled' ? 'This browser is ready for reminders.' : status === 'denied'
      ? 'Allow notifications in your browser settings to receive reminders.' : status === 'error'
        ? 'Could not enable reminders on this browser.' : 'Get a browser notification before your Coach Appointment.'}</Label>
    {status !== 'enabled' && status !== 'denied' && <Button label={status === 'working' ? 'Enabling…' : status === 'error' ? 'Try again' : 'Enable browser reminders'}
      variant="secondary" disabled={status === 'working'} onPress={() => void enroll()} />}
  </>;
}
