import { fmtRelativeDay } from '@gym/data';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Button, Card, Empty, Field, ListRow, Screen, Section, Sheet } from '@/components/ui';
import { useGym } from '@/lib/gym';
import { t } from '@/lib/i18n';

export default function Routines() {
  const { d, gym } = useGym();
  const router = useRouter();
  const [newOpen, setNewOpen] = useState(false);
  const [name, setName] = useState('');
  const active = d.routines.filter((r) => !r.archived);
  const archived = d.routines.filter((r) => r.archived);

  const row = (r: (typeof d.routines)[number]) => (
    <ListRow
      key={r.id}
      title={r.name}
      subtitle={`${t('today.exercises', { count: (d.routineItems.get(r.id) ?? []).length })}${d.lastDoneByRoutine.get(r.id) ? ` · ${t('today.lastDone', { when: fmtRelativeDay(d.lastDoneByRoutine.get(r.id)!) })}` : ''}`}
      onPress={() => router.push(`/routine/${r.id}`)}
    />
  );

  return (
    <Screen edges={[]}>
      <Section title={t('routines.active')}>
        <Card>{active.length ? active.map(row) : <Empty icon="dumbbell" text={t('routines.empty')} />}</Card>
        <Button title={t('routines.new')} icon="plus" variant="secondary" onPress={() => setNewOpen(true)} />
      </Section>
      {archived.length ? (
        <Section title={t('routines.archived')}>
          <Card>{archived.map(row)}</Card>
        </Section>
      ) : null}
      <Sheet
        visible={newOpen}
        onClose={() => setNewOpen(false)}
        title={t('routines.new')}
        footer={
          <Button
            title={t('routines.create')}
            disabled={!name.trim()}
            onPress={() => {
              const id = gym.createRoutine(name);
              setName('');
              setNewOpen(false);
              router.push(`/routine/${id}`);
            }}
          />
        }
      >
        <Field label={t('routines.name')} value={name} onChangeText={setName} placeholder={t('routines.namePh')} autoFocus />
      </Sheet>
    </Screen>
  );
}
