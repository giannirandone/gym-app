import { REFS } from '@gym/core';
import { fmtDay, fmtDayLong, fmtMinutes, fmtNum, fmtTime, fmtVolume } from '@gym/data';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { Icon } from '@/components/icons';
import { AppointmentSheet } from '@/components/AppointmentSheet';
import { Badge, Button, Card, Chip, Field, Row, Screen, Section, T, toast } from '@/components/ui';
import { openUrl } from '@/lib/calendar';
import { t } from '@/lib/i18n';
import { compactTargets } from '@/lib/fmt';
import { useGym } from '@/lib/gym';
import { goHome } from '@/lib/nav';
import { C, S } from '@/lib/theme';


function Stat({ label, value }: { label: string; value: string }) {
  return (
    <View style={{ flex: 1, minWidth: 140, backgroundColor: C.surface, borderRadius: 14, padding: S.md, borderWidth: 1, borderColor: C.border, gap: 2 }}>
      <T v="label">{label}</T>
      <T v="h2">{value}</T>
    </View>
  );
}

export default function Summary() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { d, gym } = useGym();
  const router = useRouter();
  const session = d.sessions.find((s) => s.id === id);
  const [rating, setRating] = useState<number | null>(session?.rating ?? null);
  const [notes, setNotes] = useState(session?.notes ?? '');
  const [slot, setSlot] = useState<string | null>(session?.summary?.suggestion?.start ?? null);
  const [planned, setPlanned] = useState(false);
  const [editSlot, setEditSlot] = useState(false);

  if (!session) {
    return (
      <Screen title={t('session.notFound')}>
        <Button title={t('session.toOverview')} onPress={() => router.replace('/')} />
      </Screen>
    );
  }
  const sum = session.summary;
  const name = (exId: string) => d.exerciseById.get(exId)?.name ?? t('exercise.fallback');
  const unitOf = (exId: string) => d.exerciseById.get(exId)?.unit ?? 'kg';
  const done = () => {
    gym.updateSession(session.id, { rating, notes: notes.trim() || null });
    goHome(router);
  };
  const diff = sum?.previous && sum.previous.volumeKg > 0 ? Math.round(((sum.volumeKg - sum.previous.volumeKg) / sum.previous.volumeKg) * 100) : null;

  return (
    <Screen title={t('summary.title')} subtitle={`${session.title} · ${fmtDayLong(session.started_at)}`} edges={['top', 'bottom']}>
      <Row wrap gap={S.sm}>
        <Stat label={t('summary.duration')} value={fmtMinutes(sum?.durationMin)} />
        <Stat label={t('summary.workSets')} value={String(sum?.workSets ?? 0)} />
        <Stat label={t('summary.volume')} value={fmtVolume(sum?.volumeKg ?? 0)} />
        <Stat label={t('summary.records')} value={String(sum?.prs.length ?? 0)} />
      </Row>
      {diff != null ? <T v="dim">{diff >= 0 ? t('summary.more', { pct: diff, name: session.title }) : t('summary.less', { pct: -diff, name: session.title })}</T> : null}
      {sum?.ranking ? (
        <T v="dim">
          {sum.ranking.volumeRank === 1 ? t('summary.rankFirst', { of: sum.ranking.of }) : t('analysis.lastRank', { rank: sum.ranking.volumeRank, of: sum.ranking.of })}
          {sum.ranking.avgDurationMin != null && sum.durationMin != null ? ` ${t('summary.durationVs', { avg: fmtMinutes(sum.ranking.avgDurationMin) })}` : ''}
        </T>
      ) : null}

      {sum?.prs.length ? (
        <Section title={t('summary.newRecords')}>
          {sum.prs.map((p, i) => (
            <Card key={i} tone="warn" style={{ flexDirection: 'row', alignItems: 'center', gap: S.md }}>
              <Icon name="trophy" size={26} color={C.warn} />
              <View style={{ flex: 1 }}>
                <T v="h3">{name(p.exerciseId)}</T>
                <T v="dim">
                  {p.set.load == null ? '' : `${fmtNum(p.set.load)} ${p.set.unit} × `}
                  {p.set.reps}
                </T>
              </View>
              <Row gap={4}>
                {p.kinds.map((k) => (
                  <Badge key={k} label={t(`pr.${k}`)} tone="warn" />
                ))}
              </Row>
            </Card>
          ))}
        </Section>
      ) : null}

      {sum?.next.some((n) => !n.routineId) ? (
        <Section title={t('summary.nextTime')}>
          <Card style={{ gap: S.md }}>
            {sum.next.filter((n) => !n.routineId).map((n) => (
              <View key={n.exerciseId} style={{ gap: 2 }}>
                <T v="h3">{name(n.exerciseId)}</T>
                <T>
                  <T v="dim">{compactTargets(n.before, unitOf(n.exerciseId))}</T>
                  <T color={C.accent}>{'  →  '}</T>
                  <T style={{ fontWeight: '700' }}>{compactTargets(n.after, unitOf(n.exerciseId))}</T>
                </T>
                <T v="small">{n.reason}</T>
              </View>
            ))}
          </Card>
        </Section>
      ) : null}

      {sum?.next.some((n) => n.routineId) ? (
        <Section title={t('summary.otherRoutines')}>
          <Card style={{ gap: S.md }}>
            {sum.next.filter((n) => n.routineId).map((n) => (
              <View key={`${n.routineId}-${n.exerciseId}`} style={{ gap: 2 }}>
                <T v="h3">
                  {name(n.exerciseId)}
                  <T v="dim">{` · ${d.routines.find((r) => r.id === n.routineId)?.name ?? ''}`}</T>
                </T>
                <T>
                  <T v="dim">{compactTargets(n.before, unitOf(n.exerciseId))}</T>
                  <T color={C.accent}>{'  →  '}</T>
                  <T style={{ fontWeight: '700' }}>{compactTargets(n.after, unitOf(n.exerciseId))}</T>
                </T>
              </View>
            ))}
            <T v="small">{t('summary.otherRoutinesHow')}</T>
          </Card>
        </Section>
      ) : null}

      {sum?.recommendations.length ? (
        <Section title={t('summary.recs')}>
          {sum.recommendations.map((r) => (
            <Card key={r.id} style={{ borderLeftWidth: 3, borderLeftColor: r.priority >= 60 ? C.warn : C.blue }}>
              <T v="h3">{r.title}</T>
              <T v="dim">{r.why}</T>
            </Card>
          ))}
        </Section>
      ) : null}

      {sum?.suggestion ? (
        <Section title={t('summary.nextSession')}>
          <Card>
            <T v="small">{sum.suggestion.reason}</T>
            {sum.suggestion.waitFor ? (
              <Pressable onPress={() => openUrl(REFS.recovery.url)} hitSlop={6}>
                <T v="small" color={C.accentText}>
                  {t('analysis.source')}: {REFS.recovery.short}
                </T>
              </Pressable>
            ) : null}
            <Row wrap>
              {[sum.suggestion.start, ...sum.suggestion.alternatives].map((s) => (
                <Chip key={s} label={`${fmtDay(s)} ${fmtTime(s)}`} selected={slot === s} onPress={() => setSlot(s)} icon="calendar" />
              ))}
              <Chip label={t('summary.otherTime')} icon="edit" onPress={() => setEditSlot(true)} />
            </Row>
            <Button
              title={planned ? t('summary.planned') : t('summary.takeSlot')}
              icon="check"
              variant={planned ? 'secondary' : 'primary'}
              disabled={!slot || planned}
              onPress={() => {
                if (!slot) return;
                gym.scheduleSession(slot, session.routine_id, sum.durationMin);
                setPlanned(true);
                toast(t('appt.saved', { when: `${fmtDay(slot)} ${fmtTime(slot)}` }));
              }}
            />
          </Card>
          <AppointmentSheet
            visible={editSlot}
            onClose={() => {
              setEditSlot(false);
              if (d.upcoming) setPlanned(true);
            }}
            startIso={slot}
            scheduledId={null}
            routineId={d.nextRoutine?.id ?? session.routine_id}
            routineName={d.nextRoutine?.name ?? session.title}
            durationMin={sum.durationMin ?? 60}
          />
        </Section>
      ) : null}

      <Section title={t('summary.how')}>
        <Row gap={S.xs}>
          {[1, 2, 3, 4, 5].map((n) => (
            <Pressable key={n} onPress={() => setRating(rating === n ? null : n)} hitSlop={6} style={{ padding: 6 }} accessibilityLabel={t('summary.rate', { n })}>
              <Icon name={rating != null && n <= rating ? 'starFilled' : 'star'} size={32} color={rating != null && n <= rating ? C.warn : C.faint} />
            </Pressable>
          ))}
        </Row>
        <Field value={notes} onChangeText={setNotes} placeholder={t('summary.notePh')} multiline />
      </Section>

      <Button title={t('summary.done')} big onPress={done} style={{ marginTop: S.md }} />
      <T v="small" center>
        {t('summary.updated', { count: sum?.next.length ?? 0 })}
      </T>
    </Screen>
  );
}
