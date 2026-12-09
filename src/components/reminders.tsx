import { router, useRootNavigationState } from 'expo-router';
import * as Notifications from 'expo-notifications';
import { useEffect, useState } from 'react';
import { AppState, Platform } from 'react-native';
import { usePao } from '../db/pao';
import { habitOptions, reminderDates, routines } from '../pao/habit';
import type { PaoData } from '../pao/types';

const channel = 'z99-habit';
const prefix = 'z99-habit-';
let pending = Promise.resolve();

export async function allowReminders() {
  if (Platform.OS !== 'android') return false;
  await Notifications.setNotificationChannelAsync(channel, { name: 'Rappel quotidien Z99', importance: Notifications.AndroidImportance.DEFAULT });
  return (await Notifications.requestPermissionsAsync()).granted;
}

export function syncReminders(data: PaoData) {
  const job = pending.catch(() => {}).then(async () => {
    if (Platform.OS !== 'android') return;
    const settings = habitOptions(data);
    const granted = settings.enabled && (await Notifications.getPermissionsAsync()).granted;
    const dates = granted ? reminderDates(data, new Date()) : [];
    const intended = new Map(dates.map((date) => [prefix + date.getTime(), date]));
    const scheduled = (await Notifications.getAllScheduledNotificationsAsync()).filter((item) => item.identifier.startsWith(prefix));
    const knownRoutine = routines.find((routine) => routine === settings.routine);
    const message = 'Quelques rappels actifs ?' + (knownRoutine ? ` · ${knownRoutine}` : settings.routine ? ' À ton moment habituel.' : '');
    for (const item of scheduled) {
      if (intended.has(item.identifier) && item.content.body === message) intended.delete(item.identifier);
      else await Notifications.cancelScheduledNotificationAsync(item.identifier);
    }
    for (const [identifier, date] of intended) {
      await Notifications.scheduleNotificationAsync({ identifier, content: {
        title: 'Un moment pour Z99', body: message, data: { screen: 'daily' },
      }, trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date, channelId: channel } });
    }
  });
  pending = job;
  return job;
}

export function ReminderLifecycle() {
  const { data } = usePao();
  const rootKey = useRootNavigationState()?.key;
  const [wake, setWake] = useState(0);
  useEffect(() => {
    if (Platform.OS !== 'android' || !rootKey) return;
    Notifications.setNotificationHandler({ handleNotification: async () => ({
      shouldShowBanner: true, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: false,
    }) });
    const resume = AppState.addEventListener('change', (state) => { if (state === 'active') setWake((value) => value + 1); });
    const open = (response: Notifications.NotificationResponse | null) => {
      if (response?.notification.request.content.data?.screen === 'daily') {
        Notifications.clearLastNotificationResponse();
        router.navigate('/quotidien');
      }
    };
    open(Notifications.getLastNotificationResponse());
    const tap = Notifications.addNotificationResponseReceivedListener(open);
    const timer = setInterval(() => { if (AppState.currentState === 'active') setWake((value) => value + 1); }, 60000);
    return () => { resume.remove(); tap.remove(); clearInterval(timer); };
  }, [rootKey]);
  useEffect(() => {
    void syncReminders(data).catch(() => console.warn('Le rappel Z99 n’a pas pu être planifié.'));
  }, [data.preferences.habit, data.reviews, data.scenes, data.challenges, wake]);
  return null;
}
