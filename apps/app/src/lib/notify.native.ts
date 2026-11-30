import * as Notifications from 'expo-notifications';
import { AppState } from 'react-native';

// In the app the timer shows and vibrates itself; banners only when the app is in the background.
Notifications.setNotificationHandler({
  handleNotification: async () => {
    const bg = AppState.currentState !== 'active';
    return { shouldShowBanner: bg, shouldShowList: bg, shouldPlaySound: bg, shouldSetBadge: false };
  },
});

let channelsReady = false;
async function channels(): Promise<void> {
  if (channelsReady) return;
  await Notifications.setNotificationChannelAsync('rest', {
    name: 'Pause vorbei / Rest over',
    importance: Notifications.AndroidImportance.HIGH,
    vibrationPattern: [0, 350, 150, 350],
    sound: 'default',
  });
  await Notifications.setNotificationChannelAsync('rest-pre', {
    name: 'Pause gleich vorbei / Rest almost over',
    importance: Notifications.AndroidImportance.HIGH,
    vibrationPattern: [0, 120],
    sound: null,
  });
  await Notifications.setNotificationChannelAsync('reminder', {
    name: 'Training',
    importance: Notifications.AndroidImportance.DEFAULT,
  });
  channelsReady = true;
}

export async function notificationsAllowed(ask: boolean): Promise<boolean> {
  try {
    const cur = await Notifications.getPermissionsAsync();
    if (cur.granted) return true;
    if (!ask || !cur.canAskAgain) return false;
    const res = await Notifications.requestPermissionsAsync();
    return res.granted;
  } catch {
    return false;
  }
}

let restIds: string[] = [];

/** Short vibration 5 s before the end, then the real notification. */
export async function scheduleRest(endsAt: number, text: { title: string; body: string; pre: string }): Promise<void> {
  await cancelRest();
  if (!(await notificationsAllowed(false))) return;
  await channels();
  const secs = Math.round((endsAt - Date.now()) / 1000);
  if (secs < 2) return;
  const ids: string[] = [];
  if (secs > 7) {
    ids.push(
      await Notifications.scheduleNotificationAsync({
        content: { title: text.pre, body: '', sound: false },
        trigger: { type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL, seconds: secs - 5, channelId: 'rest-pre' },
      }),
    );
  }
  ids.push(
    await Notifications.scheduleNotificationAsync({
      content: { title: text.title, body: text.body, sound: 'default' },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL, seconds: secs, channelId: 'rest' },
    }),
  );
  restIds = ids;
}

export async function cancelRest(): Promise<void> {
  const ids = restIds;
  restIds = [];
  await Promise.all(ids.map((id) => Notifications.cancelScheduledNotificationAsync(id).catch(() => undefined)));
  await Notifications.dismissAllNotificationsAsync().catch(() => undefined);
}

let reminderId: string | null = null;

export async function scheduleReminder(at: number, title: string, body: string): Promise<void> {
  await cancelReminder();
  if (at <= Date.now() + 5000) return;
  if (!(await notificationsAllowed(false))) return;
  await channels();
  reminderId = await Notifications.scheduleNotificationAsync({
    content: { title, body },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: new Date(at), channelId: 'reminder' },
  });
}

export async function cancelReminder(): Promise<void> {
  if (reminderId) await Notifications.cancelScheduledNotificationAsync(reminderId).catch(() => undefined);
  reminderId = null;
}

export const notificationsSupported = true;
