import { fmtClock } from '@gym/data';
import { useEffect, useRef, useState } from 'react';
import { Pressable, Text, Vibration, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { success } from '@/lib/haptics';
import { C, MAX_WIDTH, R, S } from '@/lib/theme';
import { Icon } from './icons';
import { Progress } from './ui';

export interface RestState {
  endAt: number;
  total: number;
  label: string;
}

export function RestTimer({ rest, onChange }: { rest: RestState | null; onChange: (r: RestState | null) => void }) {
  const insets = useSafeAreaInsets();
  const [now, setNow] = useState(() => Date.now());
  const fired = useRef<number | null>(null);

  useEffect(() => {
    if (!rest) return;
    setNow(Date.now());
    const t = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(t);
  }, [rest]);

  const left = rest ? Math.ceil((rest.endAt - now) / 1000) : 0;
  useEffect(() => {
    if (!rest || left > 0 || fired.current === rest.endAt) return;
    fired.current = rest.endAt;
    Vibration.vibrate([0, 350, 150, 350]);
    success();
    const t = setTimeout(() => onChange(null), 4000);
    return () => clearTimeout(t);
  }, [left, rest, onChange]);

  if (!rest) return null;
  const done = left <= 0;
  const adjust = (sec: number) => onChange({ ...rest, endAt: Math.max(Date.now(), rest.endAt + sec * 1000), total: Math.max(5, rest.total + sec) });

  return (
    <View style={{ paddingHorizontal: S.lg, paddingBottom: Math.max(insets.bottom, S.sm), paddingTop: S.sm, backgroundColor: C.bg }}>
      <View style={{ width: '100%', maxWidth: MAX_WIDTH, alignSelf: 'center', backgroundColor: done ? C.goodSoft : C.surface2, borderRadius: R.lg, borderWidth: 1, borderColor: done ? C.good : C.border, padding: S.md, gap: S.sm }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: S.sm }}>
          <Icon name="timer" size={22} color={done ? C.good : C.accent} />
          <View style={{ flex: 1 }}>
            <Text style={{ color: C.text, fontSize: 24, fontWeight: '800', fontVariant: ['tabular-nums'] }}>{done ? 'Weiter geht’s' : fmtClock(left)}</Text>
            <Text style={{ color: C.dim, fontSize: 13 }} numberOfLines={1}>
              {done ? 'Pause vorbei' : `Pause · ${rest.label}`}
            </Text>
          </View>
          {!done ? (
            <>
              <Chip15 label="−15" onPress={() => adjust(-15)} />
              <Chip15 label="+15" onPress={() => adjust(15)} />
            </>
          ) : null}
          <Pressable accessibilityLabel="Pause beenden" onPress={() => onChange(null)} hitSlop={8} style={{ width: 40, height: 40, alignItems: 'center', justifyContent: 'center' }}>
            <Icon name="close" size={20} color={C.dim} />
          </Pressable>
        </View>
        {!done ? <Progress value={1 - left / rest.total} height={6} /> : null}
      </View>
    </View>
  );
}

function Chip15({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [{ minWidth: 48, height: 40, borderRadius: R.md, backgroundColor: C.surface3, alignItems: 'center', justifyContent: 'center' }, pressed && { opacity: 0.6 }]}>
      <Text style={{ color: C.text, fontWeight: '700', fontSize: 15 }}>{label}</Text>
    </Pressable>
  );
}
