import { sessionVolumeKg } from '@gym/core';
import { fmtClock, fmtMinutes, fmtTime, fmtVolume, routinePace, shortenSuggestion, SKIP_REASONS, timingOf, type SessionExerciseRow, type SetLogRow } from '@gym/data';
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Platform, Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Icon } from '@/components/icons';
import { ExerciseBlock, skipLabel } from '@/components/session/ExerciseBlock';
import { RestBar, type RestState } from '@/components/session/RestBar';
import { Button, Chip, Confirm, Field, IconButton, ListRow, Row, Sheet, T, toast } from '@/components/ui';
import { useGym } from '@/lib/gym';
import { success } from '@/lib/haptics';
import { t } from '@/lib/i18n';
import { goHome } from '@/lib/nav';
import { C, MAX_WIDTH, R, S, SUPERSET_COLORS, SUPERSET_LABEL } from '@/lib/theme';

function useNow(ms = 1000) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), ms);
    return () => clearInterval(timer);
  }, [ms]);
  return now;
}

export default function SessionScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { d, gym } = useGym();
  const router = useRouter();
  const now = useNow();
  const session = d.sessions.find((s) => s.id === id);
  const ses = useMemo(() => d.sessionExercises.get(id ?? '') ?? [], [d, id]);
  const [rest, setRest] = useState<RestState | null>(null);
  const [menuFor, setMenuFor] = useState<SessionExerciseRow | null>(null);
  const [setMenu, setSetMenu] = useState<{ se: SessionExerciseRow; set: SetLogRow } | null>(null);
  const [skipFor, setSkipFor] = useState<SessionExerciseRow | null>(null);
  const [skipText, setSkipText] = useState('');
  const [note, setNote] = useState<{ se: SessionExerciseRow; kind: 'carry' | 'today'; text: string } | null>(null);
  const [feedbackFor, setFeedbackFor] = useState<SessionExerciseRow | null>(null);
  const [sessionMenu, setSessionMenu] = useState(false);
  const [shortOpen, setShortOpen] = useState<string[] | null>(null);
  const [timingOpen, setTimingOpen] = useState(false);
  const [finishOpen, setFinishOpen] = useState(false);
  const [discardOpen, setDiscardOpen] = useState(false);
  const notifyRest = d.prefs.restAlerts !== false;

  useEffect(() => {
    if (Platform.OS === 'web') return;
    activateKeepAwakeAsync('session').catch(() => undefined);
    return () => {
      void deactivateKeepAwake('session');
    };
  }, []);

  useEffect(() => {
    if (session?.status === 'done') router.replace(`/summary/${session.id}`);
  }, [session?.status, session?.id, router]);

  // superset groups: label, color and the partner's name
  const groups = useMemo(() => {
    const byGroup = new Map<number, SessionExerciseRow[]>();
    for (const se of ses) {
      if (se.superset_group == null) continue;
      byGroup.set(se.superset_group, [...(byGroup.get(se.superset_group) ?? []), se]);
    }
    const out = new Map<string, { label: string; color: string; partner: string | null }>();
    let n = 0;
    for (const [, list] of byGroup) {
      if (list.length < 2) continue;
      const letter = SUPERSET_LABEL[n % SUPERSET_LABEL.length]!;
      const color = SUPERSET_COLORS[n % SUPERSET_COLORS.length]!;
      n++;
      list.forEach((se, i) => {
        const other = list.filter((x) => x.id !== se.id).map((x) => d.exerciseById.get(x.exercise_id)?.name ?? '');
        out.set(se.id, { label: `${letter}${i + 1}`, color, partner: other.join(', ') || null });
      });
    }
    return out;
  }, [ses, d.exerciseById]);

  const onLog = useCallback(
    (se: SessionExerciseRow, input: { kind?: SetLogRow['kind']; load: number | null; reps: number | null }) => {
      const ex = d.exerciseById.get(se.exercise_id);
      const set = gym.logSet(se.id, { kind: input.kind, load: input.load, reps: input.reps, unit: ex?.unit ?? 'kg' });
      if (!set) return;
      if (set.is_pr) toast(t('session.pr'));
      if (set.kind === 'warmup') return;
      // superset: go straight to the partner, rest after the round
      if (se.superset_group != null && input.kind !== 'drop') {
        const members = ses.filter((x) => x.superset_group === se.superset_group && x.status !== 'skipped');
        const idx = members.findIndex((x) => x.id === se.id);
        const doneHere = (d.setsBySe.get(se.id) ?? []).filter((s) => s.kind === 'normal' || s.kind === 'failure').length + 1;
        const nextMember = members.slice(idx + 1).find((m) => (d.setsBySe.get(m.id) ?? []).filter((s) => s.kind === 'normal' || s.kind === 'failure').length < doneHere);
        if (nextMember && members.length > 1) {
          setRest(null);
          toast(t('rest.next', { name: d.exerciseById.get(nextMember.exercise_id)?.name ?? '' }));
          return;
        }
      }
      const secs = se.plan?.restSeconds ?? 90;
      const nextEx = ses.find((x) => x.position > se.position && x.status !== 'skipped' && !(d.setsBySe.get(x.id) ?? []).length);
      const planned = se.plan?.targets.length ?? 0;
      const doneWork = (d.setsBySe.get(se.id) ?? []).filter((s) => s.kind === 'normal' || s.kind === 'failure').length + (input.kind === 'drop' ? 0 : 1);
      const next = doneWork >= planned && nextEx ? (d.exerciseById.get(nextEx.exercise_id)?.name ?? null) : null;
      if (secs > 0) setRest({ endAt: Date.now() + secs * 1000, total: secs, next });
    },
    [d, gym, ses],
  );

  const onUpdate = useCallback((set: SetLogRow, changes: Partial<Pick<SetLogRow, 'load_value' | 'reps'>>) => gym.updateSet(set.id, changes), [gym]);
  const onUnlog = useCallback(
    (set: SetLogRow) => {
      gym.deleteSet(set.id, 'set');
      toast(t('session.setRemoved'), { label: t('ui.undo'), onPress: () => gym.undo() });
    },
    [gym],
  );
  const onSetMenu = useCallback((se: SessionExerciseRow, set: SetLogRow) => setSetMenu({ se, set }), []);
  const onMenu = useCallback((se: SessionExerciseRow) => setMenuFor(se), []);
  const onResolveCarry = useCallback((cid: string) => gym.resolveCarryNote(cid), [gym]);

  if (!session || !id) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: C.bg, padding: S.lg, gap: S.md }}>
        <T v="h2">{t('session.notFound')}</T>
        <Button title={t('session.toOverview')} onPress={() => router.replace('/')} />
      </SafeAreaView>
    );
  }

  const record = d.recordById.get(id);
  const volume = record ? sessionVolumeKg(record.performances) : 0;
  const timing = timingOf(d, id, new Date(now).toISOString());
  const pace = routinePace(d, session.routine_id, id);
  const planned = ses.filter((se) => se.status !== 'skipped').reduce((n, se) => n + (se.plan?.targets.length ?? 0), 0);
  const doneSets = ses.flatMap((se) => d.setsBySe.get(se.id) ?? []).filter((s) => s.kind === 'normal' || s.kind === 'failure').length;

  const finish = () => {
    gym.finishSession(id);
    success();
    router.replace(`/summary/${id}`);
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: C.bg }} edges={['top']}>
      {/* header: what you need at a glance, tap for the timing */}
      <View style={{ borderBottomWidth: 1, borderBottomColor: C.border }}>
        <View style={{ width: '100%', maxWidth: MAX_WIDTH, alignSelf: 'center', paddingHorizontal: S.sm, paddingTop: S.xs, paddingBottom: S.sm, gap: S.xs }}>
          <Row gap={S.xs}>
            <IconButton name="left" label={t('ui.back')} onPress={() => (router.canGoBack() ? router.back() : goHome(router))} color={C.text} />
            <T v="h3" numberOfLines={1} style={{ flex: 1 }}>
              {session.title}
            </T>
            <IconButton name="dots" label={t('session.menu')} onPress={() => setSessionMenu(true)} color={C.text} />
            <Button title={t('session.finish')} onPress={() => setFinishOpen(true)} />
          </Row>
          <Pressable accessibilityRole="button" accessibilityLabel={t('session.timing')} onPress={() => setTimingOpen(true)} style={({ pressed }) => [{ flexDirection: 'row', paddingHorizontal: S.sm, gap: S.lg }, pressed && { opacity: 0.6 }]}>
            <HeadStat label={t('session.time')} value={fmtClock((now - Date.parse(session.started_at)) / 1000)} />
            <HeadStat label={t('session.volume')} value={fmtVolume(volume)} />
            <HeadStat label={t('session.sets')} value={`${doneSets}/${planned || doneSets}`} />
            <HeadStat label={t('session.end')} value={timing?.predictedEnd ? `~${fmtTime(timing.predictedEnd)}` : '–'} />
          </Pressable>
        </View>
      </View>

      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingHorizontal: S.lg, paddingTop: S.md, paddingBottom: 48 }} keyboardShouldPersistTaps="handled">
        <View style={{ width: '100%', maxWidth: MAX_WIDTH, alignSelf: 'center', gap: S.lg }}>
          {session.checkin?.illness && session.checkin.illness !== 'none' ? (
            <View style={{ flexDirection: 'row', gap: S.sm, backgroundColor: C.blueSoft, borderRadius: R.md, padding: S.md }}>
              <Icon name="info" size={18} color={C.blue} />
              <T v="small" color={C.text} style={{ flex: 1 }}>
                {t('session.illnessNote')}
              </T>
            </View>
          ) : null}
          {ses.length === 0 ? <T v="dim">{t('session.empty')}</T> : null}
          {ses.map((se, i) => {
            const ex = d.exerciseById.get(se.exercise_id);
            if (!ex) return null;
            const sameGroupAsPrev = i > 0 && se.superset_group != null && ses[i - 1]!.superset_group === se.superset_group;
            return (
              <View key={se.id} style={sameGroupAsPrev ? { marginTop: -S.sm } : null}>
                {i > 0 && !sameGroupAsPrev ? <View style={{ height: 1, backgroundColor: C.border, marginBottom: S.lg }} /> : null}
                <ExerciseBlock
                  se={se}
                  ex={ex}
                  sets={d.setsBySe.get(se.id) ?? []}
                  lastPerf={(d.performances.get(se.exercise_id) ?? []).find((p) => p.sessionId !== id)}
                  superset={groups.get(se.id) ?? null}
                  carry={d.carryNotes.get(se.exercise_id) ?? []}
                  routineNote={se.plan?.notes ?? (se.plan?.routineExerciseId ? (gym.store.get('routine_exercises', se.plan.routineExerciseId)?.notes ?? null) : null)}
                  onLog={onLog}
                  onUpdate={onUpdate}
                  onUnlog={onUnlog}
                  onSetMenu={onSetMenu}
                  onMenu={onMenu}
                  onResolveCarry={onResolveCarry}
                />
              </View>
            );
          })}
          <Button title={t('session.addExercise')} icon="plus" variant="secondary" onPress={() => router.push(`/exercises?pick=session&target=${id}`)} />
        </View>
      </ScrollView>

      <RestBar rest={rest} onChange={setRest} notify={notifyRest} />

      {/* timing overview */}
      <Sheet visible={timingOpen} onClose={() => setTimingOpen(false)} title={t('timing.title')}>
        {timing ? (
          <>
            <Row wrap gap={S.lg}>
              <HeadStat label={t('timing.elapsed')} value={fmtMinutes(timing.elapsedMin)} />
              <HeadStat label={t('timing.perSet')} value={timing.cycleS ? fmtClock(timing.cycleS) : '–'} />
              <HeadStat label={t('timing.remaining')} value={String(timing.remainingSets)} />
              <HeadStat label={t('timing.end')} value={timing.predictedEnd ? fmtTime(timing.predictedEnd) : '–'} />
            </Row>
            {pace.avgMin != null || pace.cycleS != null ? (
              <T v="small">
                {t('timing.compare', { min: pace.avgMin != null ? fmtMinutes(pace.avgMin) : '–', cycle: pace.cycleS != null ? fmtClock(pace.cycleS) : '–' })}
              </T>
            ) : (
              <T v="small">{t('timing.noHistory')}</T>
            )}
            <View style={{ gap: 2 }}>
              {timing.exercises.map((e) => (
                <Row key={e.id} style={{ justifyContent: 'space-between', paddingVertical: 6, borderBottomWidth: 1, borderBottomColor: C.border }}>
                  <T style={{ flex: 1 }} numberOfLines={1}>
                    {e.name}
                  </T>
                  <T v="small" style={{ fontVariant: ['tabular-nums'] }}>
                    {e.minutes != null ? `${e.minutes} min` : '–'}
                    {e.avgRestS != null ? ` · ${t('timing.between', { time: fmtClock(e.avgRestS) })}` : ''}
                  </T>
                </Row>
              ))}
            </View>
            <T v="small">{t('timing.how')}</T>
          </>
        ) : null}
      </Sheet>

      {/* session menu */}
      <Sheet visible={sessionMenu} onClose={() => setSessionMenu(false)} title={session.title}>
        <ListRow
          icon="skip"
          title={t('session.shorter')}
          subtitle={t('session.shorterHint')}
          onPress={() => {
            setSessionMenu(false);
            setShortOpen(shortenSuggestion(d, id, new Date().toISOString()));
          }}
        />
        <ListRow icon="plus" title={t('session.addExercise')} onPress={() => (setSessionMenu(false), router.push(`/exercises?pick=session&target=${id}`))} />
        <ListRow icon="trash" title={t('session.discard')} subtitle={t('session.discardHint')} onPress={() => (setSessionMenu(false), setDiscardOpen(true))} />
      </Sheet>

      {/* train shorter: pre-selected suggestion, you decide */}
      <Sheet
        visible={!!shortOpen}
        onClose={() => setShortOpen(null)}
        title={t('session.shorter')}
        footer={
          <Button
            title={t('session.shorterApply', { count: shortOpen?.length ?? 0 })}
            disabled={!shortOpen?.length}
            onPress={() => {
              gym.shortenSession(id, shortOpen ?? []);
              setShortOpen(null);
              toast(t('session.shorterDone'), { label: t('ui.undo'), onPress: () => gym.undo() });
            }}
          />
        }
      >
        <T v="dim">{t('session.shorterExplain')}</T>
        {ses
          .filter((se) => se.status !== 'skipped' && !(d.setsBySe.get(se.id) ?? []).length)
          .map((se) => {
            const on = shortOpen?.includes(se.id) ?? false;
            return (
              <Chip
                key={se.id}
                label={d.exerciseById.get(se.exercise_id)?.name ?? ''}
                selected={on}
                icon={on ? 'skip' : undefined}
                onPress={() => setShortOpen((cur) => (cur ? (on ? cur.filter((x) => x !== se.id) : [...cur, se.id]) : cur))}
              />
            );
          })}
      </Sheet>

      {/* exercise menu */}
      <Sheet visible={!!menuFor} onClose={() => setMenuFor(null)} title={menuFor ? (d.exerciseById.get(menuFor.exercise_id)?.name ?? '') : ''}>
        {menuFor ? (
          <>
            <ListRow icon="warning" title={t('session.feedback')} subtitle={t('session.feedbackHint')} onPress={() => (setFeedbackFor(menuFor), setMenuFor(null))} />
            <ListRow icon="plus" title={t('session.addWarmup')} onPress={() => {
              const ex = d.exerciseById.get(menuFor.exercise_id);
              const first = menuFor.plan?.targets[0]?.load ?? null;
              gym.logSet(menuFor.id, { kind: 'warmup', load: first != null ? Math.round(first * 0.5 * 2) / 2 : null, reps: 10, unit: ex?.unit ?? 'kg' });
              setMenuFor(null);
            }} />
            <ListRow icon="note" title={t('session.noteNext')} subtitle={t('session.noteNextHint')} onPress={() => (setNote({ se: menuFor, kind: 'carry', text: '' }), setMenuFor(null))} />
            <ListRow icon="edit" title={t('session.noteToday')} subtitle={menuFor.notes ?? undefined} onPress={() => (setNote({ se: menuFor, kind: 'today', text: menuFor.notes ?? '' }), setMenuFor(null))} />
            {menuFor.status === 'skipped' ? (
              <ListRow icon="play" title={t('session.unskip')} onPress={() => (gym.unskipExercise(menuFor.id), setMenuFor(null))} />
            ) : !(d.setsBySe.get(menuFor.id) ?? []).length ? (
              <ListRow icon="skip" title={t('session.skip')} subtitle={t('session.skipHint')} onPress={() => (setSkipFor(menuFor), setSkipText(''), setMenuFor(null))} />
            ) : null}
            <ListRow icon="chart" title={t('session.history')} onPress={() => (router.push(`/exercise/${menuFor.exercise_id}`), setMenuFor(null))} />
            <ListRow
              icon="trash"
              title={t('session.remove')}
              onPress={() => {
                gym.removeSessionExercise(menuFor.id, 'remove');
                setMenuFor(null);
                toast(t('session.removed'), { label: t('ui.undo'), onPress: () => gym.undo() });
              }}
            />
          </>
        ) : null}
      </Sheet>

      {/* one set: kind, reps in reserve, delete */}
      <Sheet visible={!!setMenu} onClose={() => setSetMenu(null)} title={t('session.setTitle')}>
        {setMenu ? (
          <>
            <T v="label">{t('session.kind')}</T>
            <Row wrap>
              {(['warmup', 'normal', 'drop', 'failure'] as const).map((k) => (
                <Chip key={k} label={t(`setKind.${k}`)} selected={setMenu.set.kind === k} onPress={() => (gym.updateSet(setMenu.set.id, { kind: k }), setSetMenu({ ...setMenu, set: { ...setMenu.set, kind: k } }))} />
              ))}
            </Row>
            <T v="label">{t('session.rir')}</T>
            <T v="small">{t('session.rirHint')}</T>
            <Row wrap>
              {[0, 1, 2, 3, 4].map((r) => (
                <Chip key={r} label={r === 4 ? '4+' : String(r)} selected={setMenu.set.rir === r} onPress={() => (gym.updateSet(setMenu.set.id, { rir: setMenu.set.rir === r ? null : r }), setSetMenu({ ...setMenu, set: { ...setMenu.set, rir: setMenu.set.rir === r ? null : r } }))} />
              ))}
            </Row>
            <Button
              title={t('session.deleteSet')}
              variant="danger"
              icon="trash"
              onPress={() => {
                onUnlog(setMenu.set);
                setSetMenu(null);
              }}
            />
          </>
        ) : null}
      </Sheet>

      {/* pain and technique: optional */}
      <Sheet visible={!!feedbackFor} onClose={() => setFeedbackFor(null)} title={t('session.feedback')}>
        {feedbackFor ? (
          <>
            <T v="label">{t('fb.pain')}</T>
            <Row wrap>
              {(['none', 'mild', 'clear'] as const).map((v) => (
                <Chip key={v} label={t(`fb.pain_${v}`)} tone={v === 'clear' ? 'bad' : v === 'mild' ? 'warn' : 'good'} selected={(d.sessionExercises.get(id) ?? []).find((x) => x.id === feedbackFor.id)?.feedback?.pain === v} onPress={() => gym.setFeedback(feedbackFor.id, { pain: v })} />
              ))}
            </Row>
            <T v="label">{t('fb.form')}</T>
            <Row wrap>
              {(['clean', 'ok', 'poor'] as const).map((v) => (
                <Chip key={v} label={t(`fb.form_${v}`)} tone={v === 'poor' ? 'warn' : 'good'} selected={(d.sessionExercises.get(id) ?? []).find((x) => x.id === feedbackFor.id)?.feedback?.form === v} onPress={() => gym.setFeedback(feedbackFor.id, { form: v })} />
              ))}
            </Row>
            <T v="small">{t('fb.hint')}</T>
          </>
        ) : null}
      </Sheet>

      {/* skip with a reason */}
      <Sheet
        visible={!!skipFor}
        onClose={() => setSkipFor(null)}
        title={t('session.skip')}
        footer={
          <Button
            title={t('session.skip')}
            onPress={() => {
              if (skipFor) gym.skipExercise(skipFor.id, skipText.trim() || null);
              setSkipFor(null);
            }}
          />
        }
      >
        <Row wrap>
          {SKIP_REASONS.map((r) => (
            <Chip key={r} label={skipLabel(r)} selected={skipText === r} onPress={() => setSkipText(r)} />
          ))}
        </Row>
        <Field label={t('session.ownReason')} value={(SKIP_REASONS as readonly string[]).includes(skipText) ? '' : skipText} onChangeText={setSkipText} placeholder={t('ui.optional')} />
      </Sheet>

      {/* notes */}
      <Sheet
        visible={!!note}
        onClose={() => setNote(null)}
        title={note?.kind === 'carry' ? t('session.noteNext') : t('session.noteToday')}
        footer={
          <Button
            title={t('ui.save')}
            onPress={() => {
              if (note?.kind === 'carry') gym.addCarryNote(note.se.exercise_id, note.text, id);
              else if (note) gym.setExerciseNote(note.se.id, note.text);
              setNote(null);
            }}
          />
        }
      >
        <Field value={note?.text ?? ''} onChangeText={(text) => setNote((n) => (n ? { ...n, text } : n))} multiline autoFocus placeholder={note?.kind === 'carry' ? t('session.noteNextPh') : t('session.noteTodayPh')} />
      </Sheet>

      <Confirm
        visible={finishOpen}
        title={t('session.finishTitle')}
        text={planned > doneSets ? t('session.finishOpen', { count: planned - doneSets }) : t('session.finishText')}
        confirm={t('session.finish')}
        onConfirm={finish}
        onClose={() => setFinishOpen(false)}
      />
      <Confirm
        visible={discardOpen}
        title={t('session.discardTitle')}
        text={t('session.discardText')}
        confirm={t('session.discard')}
        danger
        onConfirm={() => {
          gym.discardSession(id);
          goHome(router);
        }}
        onClose={() => setDiscardOpen(false)}
      />
    </SafeAreaView>
  );
}

function HeadStat({ label, value }: { label: string; value: string }) {
  return (
    <View style={{ gap: 1 }}>
      <Text style={{ color: C.faint, fontSize: 11, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.4 }}>{label}</Text>
      <Text style={{ color: C.text, fontSize: 17, fontWeight: '800', fontVariant: ['tabular-nums'] }}>{value}</Text>
    </View>
  );
}
