import { fmtDay, fmtNum, fmtShortDate, localDate } from '@gym/data';
import { useMemo, useState } from 'react';
import { View } from 'react-native';
import { LineChart } from '@/components/charts';
import { DayPicker } from '@/components/DayPicker';
import { NumberStepper } from '@/components/SetEditor';
import { Button, Card, Chip, Empty, IconButton, Row, Screen, Section, T, toast } from '@/components/ui';
import { useGym } from '@/lib/gym';
import { C, S } from '@/lib/theme';

type Range = 30 | 90 | 365 | 0;

function movingAvg(points: { x: number; y: number }[], days = 7): { x: number; y: number }[] {
  return points.map((p) => {
    const win = points.filter((q) => q.x <= p.x && q.x > p.x - days * 86400000);
    return { x: p.x, y: win.reduce((s, q) => s + q.y, 0) / win.length };
  });
}

function delta(points: { x: number; y: number }[], days: number): number | null {
  if (points.length < 2) return null;
  const last = points[points.length - 1]!;
  const ref = [...points].reverse().find((p) => p.x <= last.x - days * 86400000);
  return ref ? last.y - ref.y : null;
}

export default function Body() {
  const { d, gym } = useGym();
  const today = localDate();
  const lastWeight = [...d.body].reverse().find((b) => b.weight_kg != null)?.weight_kg ?? null;
  const lastWaist = [...d.body].reverse().find((b) => b.waist_cm != null)?.waist_cm ?? null;
  const [date, setDate] = useState(today);
  const [weight, setWeight] = useState<number | null>(lastWeight != null ? Number(lastWeight) : null);
  const [waist, setWaist] = useState<number | null>(null);
  const [range, setRange] = useState<Range>(90);

  const from = range ? Date.now() - range * 86400000 : 0;
  const wPts = useMemo(() => d.body.filter((b) => b.weight_kg != null).map((b) => ({ x: Date.parse(b.measured_at), y: Number(b.weight_kg) })), [d.body]);
  const cPts = useMemo(() => d.body.filter((b) => b.waist_cm != null).map((b) => ({ x: Date.parse(b.measured_at), y: Number(b.waist_cm) })), [d.body]);
  const wShown = wPts.filter((p) => p.x >= from);
  const cShown = cPts.filter((p) => p.x >= from);
  const d30 = delta(wPts, 30);
  const c30 = delta(cPts, 30);

  const save = () => {
    if (weight == null && waist == null) return;
    gym.addMeasurement({ date, weightKg: weight, waistCm: waist });
    toast('Gespeichert');
    setWaist(null);
  };

  return (
    <Screen title="Körper">
      <Card style={{ gap: S.md }}>
        <DayPicker value={date} onChange={setDate} maxDate={today} />
        <NumberStepper label="Gewicht" suffix="kg" value={weight} step={0.1} decimals={1} onChange={setWeight} />
        <NumberStepper label="Taillenumfang (optional)" suffix={lastWaist != null ? `cm · zuletzt ${fmtNum(Number(lastWaist), 1)}` : 'cm, auf Nabelhöhe'} value={waist} step={0.5} decimals={1} onChange={setWaist} />
        <Button title="Speichern" icon="check" onPress={save} disabled={weight == null && waist == null} />
        <T v="small">Am besten morgens nach dem Aufstehen, immer gleich. Ein Eintrag pro Tag, Werte werden zusammengeführt.</T>
      </Card>

      <Row wrap>
        <Chip label="30 Tage" selected={range === 30} onPress={() => setRange(30)} />
        <Chip label="90 Tage" selected={range === 90} onPress={() => setRange(90)} />
        <Chip label="1 Jahr" selected={range === 365} onPress={() => setRange(365)} />
        <Chip label="Alles" selected={range === 0} onPress={() => setRange(0)} />
      </Row>

      <Section title="GEWICHT">
        <Card>
          {wShown.length ? (
            <>
              <Row style={{ justifyContent: 'space-between' }}>
                <T v="h2">{fmtNum(wPts[wPts.length - 1]!.y, 1)} kg</T>
                {d30 != null ? (
                  <T v="dim">
                    {d30 > 0 ? '+' : ''}
                    {fmtNum(d30, 1)} kg in 30 Tagen
                  </T>
                ) : null}
              </Row>
              <LineChart
                series={[
                  { points: wShown, color: C.blue + '99', dots: wShown.length < 60, strokeWidth: 1.5 },
                  { points: movingAvg(wShown), color: C.accent, strokeWidth: 3 },
                ]}
                yFmt={(v) => fmtNum(v, 1)}
                xFmt={(x) => fmtShortDate(new Date(x))}
              />
              <T v="small">Orange: Durchschnitt der letzten 7 Tage. Tagesschwankungen sind normal.</T>
            </>
          ) : (
            <Empty icon="body" text="Noch keine Werte im Zeitraum." />
          )}
        </Card>
      </Section>

      <Section title="TAILLE">
        <Card>
          {cShown.length ? (
            <>
              <Row style={{ justifyContent: 'space-between' }}>
                <T v="h2">{fmtNum(cPts[cPts.length - 1]!.y, 1)} cm</T>
                {c30 != null ? (
                  <T v="dim">
                    {c30 > 0 ? '+' : ''}
                    {fmtNum(c30, 1)} cm in 30 Tagen
                  </T>
                ) : null}
              </Row>
              <LineChart series={[{ points: cShown, color: C.good, dots: true }]} yFmt={(v) => fmtNum(v, 1)} xFmt={(x) => fmtShortDate(new Date(x))} />
              <T v="small">Taille sinkt und Gewicht bleibt? Dann baust du wahrscheinlich Fett ab und Muskeln auf.</T>
            </>
          ) : (
            <Empty icon="body" text="Miss einmal pro Woche, dann wird es aussagekräftig." />
          )}
        </Card>
      </Section>

      {d.body.length ? (
        <Section title="EINTRÄGE">
          <Card style={{ gap: 0, paddingVertical: S.xs }}>
            {[...d.body]
              .reverse()
              .slice(0, 30)
              .map((b, i) => (
                <View key={b.id} style={[{ flexDirection: 'row', alignItems: 'center', minHeight: 48, gap: S.md }, i ? { borderTopWidth: 1, borderTopColor: C.border } : null]}>
                  <T v="small" style={{ width: 90 }}>
                    {fmtDay(b.measured_at)}
                  </T>
                  <T style={{ flex: 1 }}>{[b.weight_kg != null ? `${fmtNum(Number(b.weight_kg), 1)} kg` : null, b.waist_cm != null ? `${fmtNum(Number(b.waist_cm), 1)} cm Taille` : null].filter(Boolean).join(' · ')}</T>
                  <IconButton
                    name="trash"
                    label="Eintrag löschen"
                    onPress={() => {
                      gym.deleteMeasurement(b.id);
                      toast('Eintrag gelöscht');
                    }}
                  />
                </View>
              ))}
          </Card>
        </Section>
      ) : null}

      <Card tone="blue">
        <T v="h3">Fortschrittsfotos</T>
        <T v="dim">Kommen in einer der nächsten Versionen: gleiche Pose mit Überblendung des letzten Fotos und Lichtcheck.</T>
      </Card>
    </Screen>
  );
}
