import { ConvexHttpClient } from 'convex/browser';
import { useMutation } from 'convex/react';
import Constants from 'expo-constants';
import * as Notifications from 'expo-notifications';
import { useRouter } from 'expo-router';
import { useEffect, useRef } from 'react';
import { AppState, Linking, Platform } from 'react-native';
import { api } from '@backend/_generated/api';
import type { Id } from '@backend/_generated/dataModel';
import { L2_MESSAGE_CATEGORY, readNotificationData, REPLY_ACTION } from '@shared/notifications/model';

export type PushPermission = 'granted' | 'denied' | 'undetermined' | 'unavailable';

export const pushAvailable = Platform.OS === 'ios';

function permissionOf(status: Notifications.NotificationPermissionsStatus): PushPermission {
  if (status.granted || status.ios?.status === Notifications.IosAuthorizationStatus.PROVISIONAL) return 'granted';
  return status.canAskAgain ? 'undetermined' : 'denied';
}

export async function pushPermission(): Promise<PushPermission> {
  if (!pushAvailable) return 'unavailable';
  return permissionOf(await Notifications.getPermissionsAsync());
}

export async function askForPush(): Promise<PushPermission> {
  if (!pushAvailable) return 'unavailable';
  return permissionOf(await Notifications.requestPermissionsAsync({ ios: { allowAlert: true, allowSound: true, allowBadge: false } }));
}

export function openPushSettings() {
  void Linking.openSettings();
}

export async function pushToken() {
  if (await pushPermission() !== 'granted') return null;
  const projectId = (Constants.expoConfig?.extra as { eas?: { projectId?: string } } | undefined)?.eas?.projectId;
  return (await Notifications.getExpoPushTokenAsync({ projectId })).data;
}

function chatToOpen(response: Notifications.NotificationResponse | null | undefined) {
  if (!response || response.actionIdentifier !== Notifications.DEFAULT_ACTION_IDENTIFIER) return null;
  const data = readNotificationData(response.notification.request.content.data);
  return data?.coachSessionId ? { key: response.notification.request.identifier, coachSessionId: data.coachSessionId } : null;
}

export function usePushNotifications() {
  const register = useMutation(api.domains.notifications.interface.registerDevice);
  const router = useRouter();
  const response = Notifications.useLastNotificationResponse();
  const opened = useRef<string | null>(null);

  useEffect(() => {
    if (!pushAvailable) return;
    const sync = () => void pushToken()
      .then(token => token ? register({ token, platform: 'ios' }) : null)
      .catch(() => undefined);
    sync();
    const subscription = AppState.addEventListener('change', state => { if (state === 'active') sync(); });
    return () => subscription.remove();
  }, [register]);

  useEffect(() => {
    const chat = chatToOpen(response);
    if (!chat || opened.current === chat.key) return;
    opened.current = chat.key;
    Notifications.clearLastNotificationResponse();
    router.push({ pathname: '/chat', params: { coachSessionId: chat.coachSessionId, fromHome: '1' } });
  }, [response, router]);
}

export async function enablePush(register: (device: { token: string; platform: 'ios' }) => Promise<unknown>) {
  const permission = await pushPermission() === 'undetermined' ? await askForPush() : await pushPermission();
  if (permission !== 'granted') return permission;
  const token = await pushToken();
  if (token) await register({ token, platform: 'ios' });
  return permission;
}

const convexUrl = process.env.EXPO_PUBLIC_CONVEX_URL;
const replies = convexUrl ? new ConvexHttpClient(convexUrl) : null;
const sentReplies = new Set<string>();

async function sendReply(response: Notifications.NotificationResponse) {
  if (response.actionIdentifier !== REPLY_ACTION || !replies) return;
  const key = response.notification.request.identifier;
  const data = readNotificationData(response.notification.request.content.data);
  const text = response.userText?.trim();
  if (sentReplies.has(key) || !data?.replyKey || !text) return;
  sentReplies.add(key);
  const reply = { notificationId: data.notificationId as Id<'notifications'>, replyKey: data.replyKey, text };
  try {
    await replies.mutation(api.domains.notifications.interface.reply, reply);
  } catch {
    await new Promise(resolve => setTimeout(resolve, 2000));
    await replies.mutation(api.domains.notifications.interface.reply, reply).catch(() => sentReplies.delete(key));
  }
  Notifications.clearLastNotificationResponse();
}

function installNotificationHandling() {
  if (!pushAvailable) return;
  Notifications.setNotificationHandler({
    handleNotification: async notification => {
      const show = readNotificationData(notification.request.content.data)?.kind !== 'scene_ready' || AppState.currentState !== 'active';
      return { shouldShowBanner: show, shouldShowList: show, shouldPlaySound: show, shouldSetBadge: false };
    },
  });
  void Notifications.setNotificationCategoryAsync(L2_MESSAGE_CATEGORY, [{
    identifier: REPLY_ACTION,
    buttonTitle: 'Reply',
    textInput: { submitButtonTitle: 'Send', placeholder: 'Reply to L2' },
    options: { opensAppToForeground: false },
  }]).catch(() => undefined);
  Notifications.addNotificationResponseReceivedListener(response => void sendReply(response));
  const waiting = Notifications.getLastNotificationResponse();
  if (waiting) void sendReply(waiting);
}

installNotificationHandling();
