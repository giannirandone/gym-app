import { daysBetween } from '@gym/core';
import { fmtDay, fmtDayLong, fmtMinutes, fmtRelativeDay, fmtTime, iso, plural } from '@gym/data';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { AbsenceSheet } from '@/components/AbsenceSheet';
import { Icon } from '@/components/icons';
import { StartSheet } from '@/components/StartSheet';
import { SyncDot } from '@/components/SyncDot';
import { Button, Card, IconButton, Progress, Row, Screen, Section, T, toast } from '@/components/ui';
import { useGym } from '@/lib/gym';
import { C, S } from '@/lib/theme';
import { ABSENCE_LABEL } from '@gym/data';

function useNow(ms: number) {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), ms);
    return () => clearInterval(t);
  }, [ms]);
  return now;
}

export default function Today() {
  const { d, gym } = useGym();
  const router = useRouter();
  const now = useNow(30_000);
  const [startFor, setStartFor] = useState<{ routineId: string | null } | null>(null);
  const [absenceOpen, setAbsenceOpen] = useState(false);

  const last = d.doneSessions[d.doneSessions.length - 1];
  const daysSince = last ? daysBetween(iso(last.started_at), now.toISOString()) : null;
  const next = d.nextRoutine;
  const nextItems = next ? (d.routineItems.get(next.id) ?? []) : [];
  const others = d.activeRoutines.filter((r) => r.id !== next?.id);
  const recs = last?.summary?.recommendations ?? [];
  const showRecs = last && daysSince != null && daysSince <= 14 && recs.length > 0;
  const active = d.activeSession;

  return (
    <Screen
      title={fmtDayLong(now)}
      subtitle={daysSince == null ? 'Noch kein Training erfasst' : daysSince === 0 ? 'Heute schon trainiert' : `Letztes Training ${fmtRelativeDay(iso(last!.started_at), now)}`}
      right={<SyncDot />}
    >
      {active ? (
        <Card tone="accent" onPress={() => router.push(`/session/${active.id}`)}>
          <Row style={{ justifyContent: 'space-between' }}>
            <T v="label" color={C.accentText}>
              TRAINING LÄUFT
            </T>
            <T v="small">{fmtMinutes((now.getTime() - Date.parse(active.started_at)) / 60000)}</T>
          </Row>
          <T v="h2">{active.title}</T>
          <Button title="Fortsetzen" icon="play" onPress={() => router.push(`/session/${active.id}`)} />
        </Card>
      ) : null}

      {d.currentAbsence ? (
        <Card tone="warn">
          <T v="h3">
            {ABSENCE_LABEL[d.currentAbsence.type]} seit {fmtDay(d.currentAbsence.from_date + 'T12:00:00')}
          </T>
          <T v="dim">Deine Serie ist pausiert. Gute Besserung.</T>
          <Button
            title="Bin wieder fit"
            variant="secondary"
            onPress={() => {
              gym.endAbsence(d.currentAbsence!.id);
              toast('Willkommen zurück. Das nächste Training startet etwas leichter.');
            }}
          />
        </Card>
      ) : null}

      {!active && next ? (
        <Card>
          <T v="label">NÄCHSTES TRAINING</T>
          <T v="title" style={{ fontSize: 26 }}>
            {next.name}
          </T>
          <T v="dim">
            {plural(nextItems.length, 'Übung', 'Übungen')}
            {d.lastDoneByRoutine.get(next.id) ? ` · zuletzt ${fmtRelativeDay(d.lastDoneByRoutine.get(next.id)!, now)}` : ''}
          </T>
          <Button title="Training starten" icon="play" big onPress={() => setStartFor({ routineId: next.id })} style={{ marginTop: S.sm }} />
          {others.length ? (
            <Row wrap style={{ marginTop: S.xs }}>
              {others.map((r) => (
                <Button key={r.id} title={r.name} variant="secondary" onPress={() => setStartFor({ routineId: r.id })} />
              ))}
            </Row>
          ) : null}
          <Button title="Freies Training" variant="ghost" onPress={() => setStartFor({ routineId: null })} />
        </Card>
      ) : null}

      {!active && !next ? (
        <Card>
          <T v="h3">Noch keine Routine</T>
          <T v="dim">Leg unter „Mehr“ eine Routine an oder starte ein freies Training.</T>
          <Button title="Freies Training" onPress={() => setStartFor({ routineId: null })} />
        </Card>
      ) : null}

      {d.upcoming ? (
        <Card>
          <Row style={{ justifyContent: 'space-between' }}>
            <Row>
              <Icon name="calendar" size={20} color={C.accent} />
              <T v="label">GEPLANT</T>
            </Row>
            <IconButton
              name="close"
              label="Termin entfernen"
              onPress={() => {
                gym.cancelScheduled(d.upcoming!.id);
                toast('Termin entfernt');
              }}
            />
          </Row>
          <T v="h2">
            {fmtDay(d.upcoming.planned_start)} · {fmtTime(d.upcoming.planned_start)} Uhr
          </T>
          <T v="dim">{fmtRelativeDay(d.upcoming.planned_start, now)}</T>
        </Card>
      ) : d.suggestion && !active ? (
        <Card>
          <Row>
            <Icon name="calendar" size={20} color={C.dim} />
            <T v="label">VORSCHLAG</T>
          </Row>
          <T v="h2">
            {fmtDay(d.suggestion.start)} · {fmtTime(d.suggestion.start)} Uhr
          </T>
          <T v="small">{d.suggestion.reason}</T>
          <Button
            title="Einplanen"
            variant="secondary"
            icon="check"
            onPress={() => {
              gym.scheduleSession(d.suggestion!.start, next?.id ?? null);
              toast('Eingeplant');
            }}
          />
        </Card>
      ) : null}

      {d.gamification ? (
        <Card>
          <Row style={{ justifyContent: 'space-between' }}>
            <T v="label">DIESE WOCHE</T>
            <Row gap={6}>
              <Icon name="flame" size={18} color={d.streak.current > 0 ? C.accent : C.faint} />
              <T v="small" color={C.text}>
                {d.streak.current > 0 ? `Serie: ${plural(d.streak.current, 'Woche', 'Wochen')}` : 'Neue Serie starten'}
              </T>
            </Row>
          </Row>
          <Row style={{ alignItems: 'flex-end' }}>
            <T v="big">{d.streak.thisWeek}</T>
            <T v="dim" style={{ marginBottom: 5 }}>
              von {d.streak.goal} Einheiten
            </T>
          </Row>
          <Progress value={d.streak.thisWeek / Math.max(1, d.streak.goal)} color={d.streak.thisWeek >= d.streak.goal ? C.good : C.accent} />
          {d.streak.thisWeekFrozen ? <T v="small">Diese Woche ist wegen Abwesenheit pausiert und bricht keine Serie.</T> : null}
        </Card>
      ) : null}

      {showRecs ? (
        <Section title="EMPFEHLUNGEN AUS DEM LETZTEN TRAINING">
          {recs.map((r) => (
            <Card key={r.id} style={{ borderLeftWidth: 3, borderLeftColor: r.priority >= 60 ? C.warn : C.blue }}>
              <T v="h3">{r.title}</T>
              <T v="dim">{r.why}</T>
            </Card>
          ))}
        </Section>
      ) : null}

      <View style={{ marginTop: S.sm }}>
        <Button title="Abwesenheit melden" variant="secondary" icon="pause" onPress={() => setAbsenceOpen(true)} />
      </View>

      <StartSheet routineId={startFor?.routineId ?? null} visible={!!startFor} onClose={() => setStartFor(null)} />
      <AbsenceSheet visible={absenceOpen} onClose={() => setAbsenceOpen(false)} />
    </Screen>
  );
}
