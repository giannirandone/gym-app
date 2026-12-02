import { daysBetween, muscleName } from '@gym/core';
import { fmtDay, fmtDayLong, fmtMinutes, fmtRelativeDay, fmtTime, iso, routinePace } from '@gym/data';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { AbsenceSheet } from '@/components/AbsenceSheet';
import { AppointmentSheet } from '@/components/AppointmentSheet';
import { BadgeChip, StreakTile } from '@/components/Gamification';
import { Icon } from '@/components/icons';
import { SyncDot } from '@/components/SyncDot';
import { TourOverlay, TourTarget } from '@/components/Tour';
import { Button, Card, ListRow, Row, Screen, Sheet, T, toast } from '@/components/ui';
import { useGym } from '@/lib/gym';
import { t } from '@/lib/i18n';
import { useBadges, useLevers } from '@/lib/insights';
import { C, R, S } from '@/lib/theme';

function useNow(ms: number) {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), ms);
    return () => clearInterval(timer);
  }, [ms]);
  return now;
}

export default function Today() {
  const { d, gym } = useGym();
  const router = useRouter();
  const now = useNow(30_000);
  const badges = useBadges();
  const topLever = useLevers(1)[0];
  const [pickOpen, setPickOpen] = useState(false);
  const [illnessFor, setIllnessFor] = useState<{ routineId: string | null } | null>(null);
  const [absenceOpen, setAbsenceOpen] = useState(false);
  const [apptOpen, setApptOpen] = useState(false);

  const last = d.doneSessions[d.doneSessions.length - 1];
  const daysSince = last ? daysBetween(iso(last.started_at), now.toISOString()) : null;
  const next = d.nextRoutine;
  const nextItems = next ? (d.routineItems.get(next.id) ?? []) : [];
  const pace = routinePace(d, next?.id ?? null, '');
  const active = d.activeSession;
  const urgent = (last?.summary?.recommendations ?? []).filter((r) => r.priority >= 60);
  const showUrgent = daysSince != null && daysSince <= 14 && urgent.length > 0;

  const start = (routineId: string | null, illness: 'none' | 'sick' = 'none') => {
    const id = gym.startSession(routineId, { illness });
    router.push(`/session/${id}`);
  };
  const requestStart = (routineId: string | null) => {
    setPickOpen(false);
    if (d.recentIllness) setIllnessFor({ routineId });
    else start(routineId);
  };

  const apptStart = d.upcoming?.planned_start ?? d.suggestion?.start ?? null;
  const duration = pace.avgMin ?? 60;

  return (
    <Screen
      title={fmtDayLong(now)}
      subtitle={daysSince == null ? t('today.noTraining') : daysSince === 0 ? t('today.trainedToday') : t('today.last', { when: fmtRelativeDay(iso(last!.started_at), now) })}
      right={<SyncDot />}
    >
      {active ? (
        <Card tone="accent" onPress={() => router.push(`/session/${active.id}`)}>
          <Row style={{ justifyContent: 'space-between' }}>
            <T v="label" color={C.accentText}>
              {t('today.running')}
            </T>
            <T v="small">{fmtMinutes((now.getTime() - Date.parse(active.started_at)) / 60000)}</T>
          </Row>
          <T v="h2">{active.title}</T>
          <Button title={t('today.continue')} icon="play" onPress={() => router.push(`/session/${active.id}`)} />
        </Card>
      ) : null}

      {d.currentAbsence ? (
        <Card tone="warn">
          <T v="h3">{t('today.absentSince', { type: t(`absence.${d.currentAbsence.type}`), date: fmtDay(d.currentAbsence.from_date + 'T12:00:00') })}</T>
          <Button
            title={t('today.backFit')}
            variant="secondary"
            onPress={() => {
              gym.endAbsence(d.currentAbsence!.id);
              toast(t('today.welcomeBack'));
            }}
          />
        </Card>
      ) : null}

      {!active && next ? (
        <TourTarget id="start">
          <Card>
            <T v="label">{t('today.next')}</T>
            <T v="title" style={{ fontSize: 26 }}>
              {next.name}
            </T>
            <T v="dim">
              {t('today.exercises', { count: nextItems.length })}
              {pace.avgMin ? ` · ≈ ${fmtMinutes(pace.avgMin)}` : ''}
              {d.lastDoneByRoutine.get(next.id) ? ` · ${t('today.lastDone', { when: fmtRelativeDay(d.lastDoneByRoutine.get(next.id)!, now) })}` : ''}
            </T>
            <Button title={t('today.start')} icon="play" big onPress={() => requestStart(next.id)} style={{ marginTop: S.sm }} />
            <Row>
              <Button title={t('today.other')} variant="secondary" flex onPress={() => setPickOpen(true)} />
              <Button title={t('today.free')} variant="ghost" onPress={() => requestStart(null)} />
            </Row>
          </Card>
        </TourTarget>
      ) : null}

      {!active && !next ? (
        <Card>
          <T v="h3">{t('today.noRoutine')}</T>
          <T v="dim">{t('today.noRoutineHint')}</T>
          <Button title={t('today.createRoutine')} onPress={() => router.push('/routines')} />
          <Button title={t('today.free')} variant="secondary" onPress={() => requestStart(null)} />
        </Card>
      ) : null}

      {!active && apptStart ? (
        <TourTarget id="appointment">
          <Pressable
            accessibilityRole="button"
            onPress={() => setApptOpen(true)}
            style={({ pressed }) => [{ flexDirection: 'row', alignItems: 'center', gap: S.md, backgroundColor: C.surface, borderRadius: R.lg, borderWidth: 1, borderColor: C.border, padding: S.lg }, pressed && { opacity: 0.8 }]}
          >
            <Icon name="calendar" size={22} color={d.upcoming ? C.accent : C.dim} />
            <View style={{ flex: 1 }}>
              <T v="label">{d.upcoming ? t('today.planned') : t('today.suggestion')}</T>
              <Text style={{ color: C.text, fontSize: 18, fontWeight: '700' }}>
                {fmtDay(apptStart)} · {fmtTime(apptStart)}
              </Text>
              {!d.upcoming && d.suggestion?.waitFor.length ? <T v="small">{t('today.restFor', { muscles: d.suggestion.waitFor.slice(0, 3).map(muscleName).join(', ') })}</T> : null}
              <T v="small">{d.upcoming ? t('today.tapToChange') : t('today.tapToPlan')}</T>
            </View>
            <Icon name="edit" size={18} color={C.faint} />
          </Pressable>
        </TourTarget>
      ) : null}

      {d.gamification ? (
        <TourTarget id="streak">
          <StreakTile streak={d.streak} onPress={() => router.push('/badges')} />
        </TourTarget>
      ) : null}

      {d.gamification && badges.earned.length ? (
        <View style={{ gap: S.sm }}>
          <Row style={{ justifyContent: 'space-between' }}>
            <T v="label">{t('badges.recent')}</T>
            <Pressable onPress={() => router.push('/badges')} hitSlop={8}>
              <T v="small" color={C.accentText}>
                {t('badges.all', { count: badges.earned.length })}
              </T>
            </Pressable>
          </Row>
          <View style={{ gap: S.sm }}>
            {badges.earned.slice(0, 2).map((b) => (
              <BadgeChip key={b.id} badge={b} />
            ))}
          </View>
        </View>
      ) : null}

      {showUrgent
        ? urgent.slice(0, 2).map((r) => (
            <Card key={r.id} tone={r.priority >= 80 ? 'warn' : undefined}>
              <T v="h3">{r.title}</T>
              <T v="dim">{r.why}</T>
            </Card>
          ))
        : null}

      {topLever ? (
        <Card onPress={() => router.push('/analysis')}>
          <Row gap={S.sm}>
            <Icon name="bolt" size={18} color={C.accent} />
            <T v="label">{t('today.lever')}</T>
          </Row>
          <T v="h3">{topLever.title}</T>
          <T v="dim">{topLever.action}</T>
        </Card>
      ) : null}

      <Pressable onPress={() => setAbsenceOpen(true)} style={{ alignSelf: 'center', padding: S.md }}>
        <T v="small" color={C.dim}>
          {t('today.absenceLink')}
        </T>
      </Pressable>

      <Sheet visible={pickOpen} onClose={() => setPickOpen(false)} title={t('today.pickRoutine')}>
        {d.activeRoutines.map((r) => (
          <ListRow key={r.id} icon="dumbbell" title={r.name} subtitle={t('today.exercises', { count: (d.routineItems.get(r.id) ?? []).length })} onPress={() => requestStart(r.id)} />
        ))}
        <ListRow icon="plus" title={t('today.free')} onPress={() => requestStart(null)} />
      </Sheet>

      <Sheet visible={!!illnessFor} onClose={() => setIllnessFor(null)} title={t('illness.title')}>
        <T v="dim">{t('illness.text', { type: t(`absence.${d.recentIllness?.type ?? 'sick'}`), date: d.recentIllness ? fmtDay(d.recentIllness.from_date + 'T12:00:00') : '' })}</T>
        <Button
          title={t('illness.adjust')}
          onPress={() => {
            const r = illnessFor;
            setIllnessFor(null);
            start(r?.routineId ?? null, 'sick');
          }}
        />
        <Button
          title={t('illness.normal')}
          variant="secondary"
          onPress={() => {
            const r = illnessFor;
            setIllnessFor(null);
            start(r?.routineId ?? null);
          }}
        />
      </Sheet>

      <TourOverlay
        steps={[
          { id: 'start', title: t('tour.startTitle'), text: t('tour.startText') },
          { id: 'appointment', title: t('tour.apptTitle'), text: t('tour.apptText') },
          { id: 'streak', title: t('tour.streakTitle'), text: t('tour.streakText') },
          { id: null, title: t('tour.analysisTitle'), text: t('tour.analysisText') },
        ]}
        onDone={() => gym.updatePrefs({ tourDone: true })}
      />
      <AbsenceSheet visible={absenceOpen} onClose={() => setAbsenceOpen(false)} />
      <AppointmentSheet visible={apptOpen} onClose={() => setApptOpen(false)} startIso={apptStart} scheduledId={d.upcoming?.id ?? null} routineId={d.upcoming?.routine_id ?? next?.id ?? null} routineName={next?.name ?? 'Training'} durationMin={duration} />
    </Screen>
  );
}
