import { reloadAppAsync } from 'expo';
import { Platform } from 'react-native';

/** Design and language are applied at start: reload the app after changing them. */
export function restartApp(): void {
  if (Platform.OS === 'web') {
    window.location.reload();
    return;
  }
  reloadAppAsync().catch(() => undefined);
}
