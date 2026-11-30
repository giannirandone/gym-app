import { Pressable, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useSync } from '@/lib/gym';
import { C } from '@/lib/theme';
import { T } from './ui';

export function SyncDot() {
  const s = useSync();
  const router = useRouter();
  const color = s.status === 'error' ? C.bad : s.status === 'offline' ? C.faint : s.status === 'syncing' || s.pending > 0 ? C.warn : s.live ? C.good : C.dim;
  const label = s.status === 'offline' ? 'Offline' : s.status === 'error' ? 'Sync-Fehler' : s.pending > 0 ? `${s.pending} offen` : s.live ? 'Live' : 'Sync';
  return (
    <Pressable onPress={() => router.push('/more')} hitSlop={10} style={{ flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 999, backgroundColor: C.surface }}>
      <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: color }} />
      <T v="small">{label}</T>
    </Pressable>
  );
}
