import { Linking, Platform } from 'react-native';

/** Google Calendar "new event" link, prefilled; works without any account connection. */
export function googleCalendarUrl(title: string, startIso: string, durationMin: number, details = ''): string {
  const start = new Date(startIso);
  const end = new Date(start.getTime() + durationMin * 60000);
  const f = (d: Date) => d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
  const q = new URLSearchParams({ action: 'TEMPLATE', text: title, dates: `${f(start)}/${f(end)}`, details });
  return `https://calendar.google.com/calendar/render?${q.toString()}`;
}

export function openUrl(url: string): void {
  if (Platform.OS === 'web') window.open(url, '_blank', 'noopener');
  else void Linking.openURL(url).catch(() => undefined);
}
