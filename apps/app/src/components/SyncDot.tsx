import { Pressable, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useSync } from '@/lib/gym';
import { t } from '@/lib/i18n';
import { C } from '@/lib/theme';
import { T } from './ui';

/** Sync is expected to just work: this only shows up when something needs attention. */
export function SyncDot() {
  const s = useSync();
  const router = useRouter();
  const problem = s.status === 'error' || (s.status === 'offline' && s.pending > 0);
  if (!problem) return null;
  const color = s.status === 'error' ? C.bad : C.warn;
  const label = s.status === 'error' ? t('sync.error') : t('sync.offlinePending', { count: s.pending });
  return (
    <Pressable onPress={() => router.push('/settings')} hitSlop={10} style={{ flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 999, backgroundColor: C.surface }}>
      <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: color }} />
      <T v="small">{label}</T>
    </Pressable>
  );
}
