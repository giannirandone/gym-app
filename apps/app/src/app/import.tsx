import { buildImport, guessColumns, METRICS, parseCsv, type ColumnMap, type ParsedCsv } from '@gym/data';
import { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { Button, Card, Chip, Row, Screen, Section, T, toast } from '@/components/ui';
import { useGym } from '@/lib/gym';
import { t } from '@/lib/i18n';
import { metricLabel } from '@/lib/insights';
import { pickTextFile } from '@/lib/pickFile';
import { C, S } from '@/lib/theme';

/** CSV import from other apps (Hevy measurements, scales, sleep apps), done entirely in the app. */
export default function Import() {
  const { gym } = useGym();
  const [file, setFile] = useState<{ name: string; parsed: ParsedCsv } | null>(null);
  const [dateCol, setDateCol] = useState<number | null>(null);
  const [cols, setCols] = useState<ColumnMap[]>([]);
  const [result, setResult] = useState<string | null>(null);

  const pick = async () => {
    setResult(null);
    try {
      const f = await pickTextFile();
      if (!f) return;
      const parsed = parseCsv(f.text);
      if (!parsed.headers.length) {
        toast(t('import.empty'));
        return;
      }
      const g = guessColumns(parsed.headers);
      setFile({ name: f.name, parsed });
      setDateCol(g.date);
      setCols(g.columns);
    } catch {
      toast(t('import.readError'));
    }
  };

  const preview = file && dateCol != null ? buildImport(file.parsed, dateCol, cols) : null;
  const kinds = METRICS.map((m) => m.kind);

  const run = () => {
    if (!file || !preview) return;
    const source = `import:${file.name.replace(/\.[^.]+$/, '').slice(0, 40)}`;
    const r = gym.importMetrics(preview.rows, source);
    setResult(t('import.done', { added: r.added, updated: r.updated, unchanged: r.unchanged }));
    toast(t('import.toast', { count: r.added + r.updated }));
  };

  return (
    <Screen edges={[]}>
      <Card>
        <T v="h3">{t('import.title')}</T>
        <T v="dim">{t('import.explain')}</T>
        <T v="small">{t('import.hevy')}</T>
        <Button title={file ? t('import.other') : t('import.pick')} icon="upload" onPress={() => void pick()} />
      </Card>

      {file ? (
        <>
          <Section title={t('import.columns', { name: file.name })}>
            <Card style={{ gap: S.md }}>
              <T v="small">{t('import.rows', { count: file.parsed.rows.length })}</T>
              <T v="label">{t('import.dateCol')}</T>
              <Row wrap>
                {file.parsed.headers.map((h, i) => (
                  <Chip key={i} label={h || `#${i + 1}`} selected={dateCol === i} onPress={() => setDateCol(i)} />
                ))}
              </Row>
              {cols
                .filter((c) => c.index !== dateCol)
                .map((c) => (
                  <View key={c.index} style={{ gap: 6 }}>
                    <T style={{ fontWeight: '700' }}>
                      {c.header}
                      {c.factor !== 1 ? <T v="small"> · {t('import.converted')}</T> : null}
                    </T>
                    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: S.sm }}>
                      <Chip label={t('import.ignore')} selected={!c.kind} onPress={() => setCols((all) => all.map((x) => (x.index === c.index ? { ...x, kind: null } : x)))} />
                      {kinds.map((k) => (
                        <Chip key={k} label={metricLabel(k)} selected={c.kind === k} onPress={() => setCols((all) => all.map((x) => (x.index === c.index ? { ...x, kind: k } : x)))} />
                      ))}
                    </ScrollView>
                  </View>
                ))}
            </Card>
          </Section>

          {preview ? (
            <Card>
              <T>{t('import.preview', { count: preview.rows.length, skipped: preview.skipped })}</T>
              {preview.rows.slice(0, 5).map((r, i) => (
                <T key={i} v="small">
                  {r.local_date} · {metricLabel(r.kind)} {String(r.value).replace('.', t('ui.decimal'))} {r.unit ?? ''}
                </T>
              ))}
              <Button title={t('import.run', { count: preview.rows.length })} disabled={!preview.rows.length} onPress={run} big />
              {result ? <T color={C.good}>{result}</T> : null}
            </Card>
          ) : (
            <Card>
              <T v="dim">{t('import.noDate')}</T>
            </Card>
          )}
        </>
      ) : null}
    </Screen>
  );
}
