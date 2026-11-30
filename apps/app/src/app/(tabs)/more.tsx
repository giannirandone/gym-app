import { fmtDay, fmtRelativeDay, fmtTime, plural } from '@gym/data';
import Constants from 'expo-constants';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { Button, Card, Chip, Confirm, Field, ListRow, Row, Screen, Section, Sheet, Stepper, T } from '@/components/ui';
import { useGym, useSync } from '@/lib/gym';
import { C, S } from '@/lib/theme';

export default function More() {
  const { d, gym, sync, email, signOut } = useGym();
  const s = useSync();
  const router = useRouter();
  const [newOpen, setNewOpen] = useState(false);
  const [name, setName] = useState('');
  const [logout, setLogout] = useState(false);
  const build = (Constants.expoConfig?.extra as { build?: number } | undefined)?.build;

  const statusText =
    s.status === 'syncing'
      ? 'Synchronisiert …'
      : s.status === 'offline'
        ? 'Offline. Änderungen werden gesendet, sobald du wieder Netz hast.'
        : s.status === 'error'
          ? `Fehler: ${s.error ?? 'unbekannt'}`
          : s.pending
            ? `${s.pending} Änderungen warten`
            : 'Alles synchron';

  return (
    <Screen title="Mehr">
      <Section title="ROUTINEN">
        <Card style={{ paddingVertical: S.xs, gap: 0 }}>
          {d.routines.map((r, i) => (
            <View key={r.id} style={i ? { borderTopWidth: 1, borderTopColor: C.border } : null}>
              <ListRow
                title={r.name}
                subtitle={`${plural((d.routineItems.get(r.id) ?? []).length, 'Übung', 'Übungen')}${r.archived ? ' · archiviert' : ''}${d.lastDoneByRoutine.get(r.id) ? ` · zuletzt ${fmtRelativeDay(d.lastDoneByRoutine.get(r.id)!)}` : ''}`}
                onPress={() => router.push(`/routine/${r.id}`)}
              />
            </View>
          ))}
        </Card>
        <Button title="Neue Routine" icon="plus" variant="secondary" onPress={() => setNewOpen(true)} />
      </Section>

      <Section title="BIBLIOTHEK">
        <Card style={{ paddingVertical: S.xs, gap: 0 }}>
          <ListRow icon="dumbbell" title="Übungen" subtitle={plural(d.exercises.length, 'Übung', 'Übungen')} onPress={() => router.push('/exercises')} />
          <View style={{ borderTopWidth: 1, borderTopColor: C.border }}>
            <ListRow icon="pause" title="Abwesenheiten" subtitle="Krankheit, Urlaub, keine Zeit" onPress={() => router.push('/absences')} />
          </View>
        </Card>
      </Section>

      <Section title="ZIELE">
        <Card style={{ gap: S.md }}>
          <Stepper
            label="Trainings pro Woche"
            value={String(d.weeklyGoal)}
            onMinus={() => gym.updateSettings({ weekly_goal: Math.max(1, d.weeklyGoal - 1) })}
            onPlus={() => gym.updateSettings({ weekly_goal: Math.min(7, d.weeklyGoal + 1) })}
            hint="Grundlage für Serie, Wochenziel und Empfehlungen."
          />
          <T v="label">Serie und Wochenziel anzeigen</T>
          <Row>
            <Chip label="An" selected={d.gamification} onPress={() => gym.updateSettings({ gamification: true })} />
            <Chip label="Aus" selected={!d.gamification} onPress={() => gym.updateSettings({ gamification: false })} />
          </Row>
        </Card>
      </Section>

      <Section title="SYNCHRONISATION">
        <Card>
          <Row style={{ justifyContent: 'space-between' }}>
            <T v="h3">{s.live ? 'Live verbunden' : 'Nicht live'}</T>
            <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: s.live ? C.good : C.faint }} />
          </Row>
          <T v="dim" color={s.status === 'error' ? C.bad : undefined}>
            {statusText}
          </T>
          {s.lastSyncAt ? (
            <T v="small">
              Zuletzt {fmtDay(s.lastSyncAt)} um {fmtTime(s.lastSyncAt)}
            </T>
          ) : null}
          <Button title="Jetzt synchronisieren" variant="secondary" icon="sync" onPress={() => void sync.syncNow()} />
          <T v="small">Handy und Webversion teilen dieselben Daten. Ohne Netz speichert die App lokal und sendet später.</T>
        </Card>
      </Section>

      <Section title="KONTO">
        <Card>
          <T>{email ?? '–'}</T>
          <Button title="Abmelden" variant="danger" onPress={() => setLogout(true)} />
        </Card>
        <T v="small" center>
          Gym {Constants.expoConfig?.version ?? ''}
          {build ? ` (Build ${build})` : ''} · Daten in Supabase (Frankfurt)
        </T>
      </Section>

      <Sheet
        visible={newOpen}
        onClose={() => setNewOpen(false)}
        title="Neue Routine"
        footer={
          <Button
            title="Anlegen"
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
        <Field label="Name" value={name} onChangeText={setName} placeholder="z. B. Oberkörper" autoFocus />
      </Sheet>
      <Confirm
        visible={logout}
        onClose={() => setLogout(false)}
        title="Abmelden?"
        text={s.pending ? `${s.pending} Änderungen sind noch nicht gesendet und gehen verloren.` : 'Deine Daten bleiben in der Cloud.'}
        confirm="Abmelden"
        danger
        onConfirm={() => void signOut()}
      />
    </Screen>
  );
}
