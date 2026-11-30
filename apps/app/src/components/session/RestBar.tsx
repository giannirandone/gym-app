import { fmtClock } from '@gym/data';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Pressable, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon } from '@/components/icons';
import { Progress } from '@/components/ui';
import { alarm, pre } from '@/lib/haptics';
import { t } from '@/lib/i18n';
import { cancelRest, scheduleRest } from '@/lib/notify';
import { C, MAX_WIDTH, R, S } from '@/lib/theme';

export interface RestState {
  endAt: number;
  total: number;
  /** what comes next, e.g. the superset partner */
  next: string | null;
}

/**
 * Rest countdown above the bottom edge. With the phone locked, Android notifications take over:
 * a short buzz 5 s before the end, then the real notification.
 */
export function RestBar({ rest, onChange, notify, footer }: { rest: RestState | null; onChange: (r: RestState | null) => void; notify: boolean; footer?: ReactNode }) {
  const insets = useSafeAreaInsets();
  const [now, setNow] = useState(() => Date.now());
  const preFired = useRef<number | null>(null);
  const endFired = useRef<number | null>(null);

  useEffect(() => {
    if (!rest) {
      void cancelRest();
      return;
    }
    setNow(Date.now());
    if (notify) void scheduleRest(rest.endAt, { title: t('rest.overTitle'), body: rest.next ? t('rest.next', { name: rest.next }) : t('rest.overBody'), pre: t('rest.preTitle') });
    const timer = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(timer);
  }, [rest, notify]);

  useEffect(() => () => void cancelRest(), []);

  const left = rest ? Math.ceil((rest.endAt - now) / 1000) : 0;
  useEffect(() => {
    if (!rest) return;
    if (left <= 5 && left > 0 && preFired.current !== rest.endAt && rest.total > 8) {
      preFired.current = rest.endAt;
      pre();
    }
    if (left <= 0 && endFired.current !== rest.endAt) {
      endFired.current = rest.endAt;
      alarm();
      const timer = setTimeout(() => onChange(null), 5000);
      return () => clearTimeout(timer);
    }
  }, [left, rest, onChange]);

  const pad = { paddingHorizontal: S.lg, paddingBottom: Math.max(insets.bottom, S.sm), paddingTop: S.sm, backgroundColor: C.bg, borderTopWidth: 1, borderTopColor: C.border };
  if (!rest) return footer ? <View style={pad}>{footer}</View> : null;
  const done = left <= 0;
  const adjust = (sec: number) => onChange({ ...rest, endAt: Math.max(Date.now() + 1000, rest.endAt + sec * 1000), total: Math.max(5, rest.total + sec) });

  return (
    <View style={pad}>
      <View style={{ width: '100%', maxWidth: MAX_WIDTH, alignSelf: 'center', gap: S.sm }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: S.sm }}>
          <Icon name="timer" size={24} color={done ? C.good : C.accent} />
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={{ color: done ? C.good : C.text, fontSize: 28, fontWeight: '800', fontVariant: ['tabular-nums'] }}>{done ? t('rest.go') : fmtClock(left)}</Text>
            <Text style={{ color: C.dim, fontSize: 13 }} numberOfLines={1}>
              {rest.next ? t('rest.next', { name: rest.next }) : done ? t('rest.overBody') : t('rest.label')}
            </Text>
          </View>
          {!done ? (
            <>
              <Small label="−15" onPress={() => adjust(-15)} />
              <Small label="+15" onPress={() => adjust(15)} />
            </>
          ) : null}
          <Pressable accessibilityRole="button" accessibilityLabel={t('rest.skip')} onPress={() => onChange(null)} hitSlop={8} style={({ pressed }) => [{ height: 44, paddingHorizontal: 12, borderRadius: R.md, alignItems: 'center', justifyContent: 'center', backgroundColor: C.surface2 }, pressed && { opacity: 0.6 }]}>
            <Text style={{ color: C.text, fontWeight: '700' }}>{t('rest.skip')}</Text>
          </Pressable>
        </View>
        {!done ? <Progress value={1 - left / rest.total} height={5} /> : null}
        {footer}
      </View>
    </View>
  );
}

function Small({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [{ minWidth: 50, height: 44, borderRadius: R.md, backgroundColor: C.surface2, alignItems: 'center', justifyContent: 'center' }, pressed && { opacity: 0.6 }]}>
      <Text style={{ color: C.text, fontWeight: '700', fontSize: 15 }}>{label}</Text>
    </Pressable>
  );
}
