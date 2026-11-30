// Web: the browser cannot wake a locked phone, so the timer works in the open tab only.
export async function notificationsAllowed(_ask: boolean): Promise<boolean> {
  return false;
}
export async function scheduleRest(_endsAt: number, _text: { title: string; body: string; pre: string }): Promise<void> {}
export async function cancelRest(): Promise<void> {}
export async function scheduleReminder(_at: number, _title: string, _body: string): Promise<void> {}
export async function cancelReminder(): Promise<void> {}
export const notificationsSupported = false;
