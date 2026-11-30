import * as Haptics from 'expo-haptics';
import { Vibration } from 'react-native';

export const tap = () => void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => undefined);
export const success = () => void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
export const pre = () => void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => undefined);
export const alarm = () => Vibration.vibrate([0, 350, 150, 350]);
