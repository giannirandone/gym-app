import { fmtDay, fmtDayLong, fmtMinutes, fmtNum, fmtTime, fmtVolume, plural } from '@gym/data';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { Icon } from '@/components/icons';
import { Badge, Button, Card, Chip, Field, Row, Screen, Section, T, toast } from '@/components/ui';
import { compactTargets } from '@/lib/fmt';
import { useGym } from '@/lib/gym';
import { goHome } from '@/lib/nav';
import { C, S } from '@/lib/theme';

const PR_LABEL = { load: 'Gewicht', e1rm: '1RM', reps: 'Wdh.' } as const;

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

  if (!session) {
    return (
      <Screen title="Nicht gefunden">
        <Button title="Zur Übersicht" onPress={() => router.replace('/')} />
      </Screen>
    );
  }
  const sum = session.summary;
  const name = (exId: string) => d.exerciseById.get(exId)?.name ?? 'Übung';
  const unitOf = (exId: string) => d.exerciseById.get(exId)?.unit ?? 'kg';
  const done = () => {
    gym.updateSession(session.id, { rating, notes: notes.trim() || null });
    goHome(router);
  };
  const diff = sum?.previous && sum.previous.volumeKg > 0 ? Math.round(((sum.volumeKg - sum.previous.volumeKg) / sum.previous.volumeKg) * 100) : null;

  return (
    <Screen title="Training erledigt" subtitle={`${session.title} · ${fmtDayLong(session.started_at)}`} edges={['top', 'bottom']}>
      <Row wrap gap={S.sm}>
        <Stat label="DAUER" value={fmtMinutes(sum?.durationMin)} />
        <Stat label="ARBEITSSÄTZE" value={String(sum?.workSets ?? 0)} />
        <Stat label="VOLUMEN" value={fmtVolume(sum?.volumeKg ?? 0)} />
        <Stat label="REKORDE" value={String(sum?.prs.length ?? 0)} />
      </Row>
      {diff != null ? (
        <T v="dim">
          {diff >= 0 ? `${diff} % mehr` : `${-diff} % weniger`} Volumen als beim letzten {session.title}.
        </T>
      ) : null}

      {sum?.prs.length ? (
        <Section title="NEUE REKORDE">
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
                  <Badge key={k} label={PR_LABEL[k]} tone="warn" />
                ))}
              </Row>
            </Card>
          ))}
        </Section>
      ) : null}

      {sum?.next.length ? (
        <Section title="NÄCHSTES MAL">
          <Card style={{ gap: S.md }}>
            {sum.next.map((n) => (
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

      {sum?.recommendations.length ? (
        <Section title="EMPFEHLUNGEN">
          {sum.recommendations.map((r) => (
            <Card key={r.id} style={{ borderLeftWidth: 3, borderLeftColor: r.priority >= 60 ? C.warn : C.blue }}>
              <T v="h3">{r.title}</T>
              <T v="dim">{r.why}</T>
            </Card>
          ))}
        </Section>
      ) : null}

      {sum?.suggestion ? (
        <Section title="NÄCHSTES TRAINING">
          <Card>
            <T v="small">{sum.suggestion.reason}</T>
            <Row wrap>
              {[sum.suggestion.start, ...sum.suggestion.alternatives].map((s) => (
                <Chip key={s} label={`${fmtDay(s)} ${fmtTime(s)}`} selected={slot === s} onPress={() => setSlot(s)} icon="calendar" />
              ))}
            </Row>
            <Button
              title={planned ? 'Eingeplant' : 'Termin übernehmen'}
              icon="check"
              variant={planned ? 'secondary' : 'primary'}
              disabled={!slot || planned}
              onPress={() => {
                if (!slot) return;
                gym.scheduleSession(slot, session.routine_id);
                setPlanned(true);
                toast(`Eingeplant: ${fmtDay(slot)} ${fmtTime(slot)} Uhr`);
              }}
            />
          </Card>
        </Section>
      ) : null}

      <Section title="WIE WAR’S? (OPTIONAL)">
        <Row gap={S.xs}>
          {[1, 2, 3, 4, 5].map((n) => (
            <Pressable key={n} onPress={() => setRating(rating === n ? null : n)} hitSlop={6} style={{ padding: 6 }} accessibilityLabel={`${n} Sterne`}>
              <Icon name={rating != null && n <= rating ? 'starFilled' : 'star'} size={32} color={rating != null && n <= rating ? C.warn : C.faint} />
            </Pressable>
          ))}
        </Row>
        <Field value={notes} onChangeText={setNotes} placeholder="Notiz zum Training" multiline />
      </Section>

      <Button title="Fertig" big onPress={done} style={{ marginTop: S.md }} />
      <T v="small" center>
        {plural(sum?.next.length ?? 0, 'Ziel', 'Ziele')} für das nächste Training aktualisiert.
      </T>
    </Screen>
  );
}
