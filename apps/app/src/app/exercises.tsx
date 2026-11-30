import { muscleName } from '@gym/core';
import { fmtNum } from '@gym/data';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { View } from 'react-native';
import { Badge, Button, Card, Empty, Field, ListRow, Screen, Section, toast } from '@/components/ui';
import { useGym } from '@/lib/gym';
import { t } from '@/lib/i18n';
import { C, S } from '@/lib/theme';

export default function Exercises() {
  const { pick, target } = useLocalSearchParams<{ pick?: string; target?: string }>();
  const { d, gym } = useGym();
  const router = useRouter();
  const [q, setQ] = useState('');
  const inRoutine = useMemo(() => new Set(pick === 'routine' && target ? (d.routineItems.get(target) ?? []).map((r) => r.exercise_id) : []), [d, pick, target]);
  const inSession = useMemo(() => new Set(pick === 'session' && target ? (d.sessionExercises.get(target) ?? []).map((r) => r.exercise_id) : []), [d, pick, target]);

  const groups = useMemo(() => {
    const needle = q.trim().toLowerCase();
    const list = d.exercises.filter((e) => !needle || e.name.toLowerCase().includes(needle) || (e.name_en ?? '').toLowerCase().includes(needle));
    const m = new Map<string, typeof list>();
    for (const e of list) {
      const k = e.primary_muscle ? muscleName(e.primary_muscle) : muscleName('other');
      m.set(k, [...(m.get(k) ?? []), e]);
    }
    return [...m.entries()].sort((a, b) => a[0].localeCompare(b[0]));
  }, [d, q]);

  const choose = (exId: string, name: string) => {
    if (pick === 'session' && target) {
      gym.addExerciseToSession(target, exId);
      toast(t('exercises.added', { name }));
      router.back();
    } else if (pick === 'routine' && target) {
      gym.addRoutineExercise(target, exId);
      toast(t('exercises.added', { name }));
      router.back();
    } else router.push(`/exercise/${exId}`);
  };

  return (
    <Screen edges={[]}>
      <Stack.Screen options={{ title: pick ? t('exercises.pick') : t('titles.exercises') }} />
      <Field value={q} onChangeText={setQ} placeholder={t('exercises.search')} autoCorrect={false} />
      <Button title={t('exercises.new')} icon="plus" variant="secondary" onPress={() => router.push(pick && target ? `/exercise-new?pick=${pick}&target=${target}` : '/exercise-new')} />
      {!groups.length ? <Empty icon="search" text={t('exercises.none')} /> : null}
      {groups.map(([muscle, list]) => (
        <Section key={muscle} title={muscle.toUpperCase()}>
          <Card style={{ paddingVertical: S.xs, gap: 0 }}>
            {list.map((e, i) => (
              <View key={e.id} style={i ? { borderTopWidth: 1, borderTopColor: C.border } : null}>
                <ListRow
                  title={e.name}
                  subtitle={[e.unit, e.tracking_type === 'weight_reps' ? t('exercises.step', { step: fmtNum(Number(e.increment)) }) : t('exercises.noLoad')].join(' · ')}
                  right={inRoutine.has(e.id) || inSession.has(e.id) ? <Badge label={t('exercises.already')} tone="good" /> : null}
                  onPress={() => choose(e.id, e.name)}
                />
              </View>
            ))}
          </Card>
        </Section>
      ))}
    </Screen>
  );
}
