import { fmtDay, localDate } from '@gym/data';
import { useState } from 'react';
import { View } from 'react-native';
import { AbsenceSheet } from '@/components/AbsenceSheet';
import { Button, Card, Empty, IconButton, Row, Screen, T, toast } from '@/components/ui';
import { useGym } from '@/lib/gym';
import { t } from '@/lib/i18n';
import { C } from '@/lib/theme';

const day = (ymd: string) => fmtDay(ymd + 'T12:00:00');

export default function Absences() {
  const { d, gym } = useGym();
  const [open, setOpen] = useState(false);
  const today = localDate();
  return (
    <Screen edges={[]}>
      <T v="dim">{t('absence.listHint')}</T>
      <Button title={t('absence.title')} icon="plus" onPress={() => setOpen(true)} />
      {!d.absences.length ? <Empty icon="calendar" text={t('absence.none')} /> : null}
      {d.absences.map((a) => {
        const ongoing = a.to_date == null || a.to_date >= today;
        return (
          <Card key={a.id}>
            <Row style={{ justifyContent: 'space-between' }}>
              <View style={{ flex: 1 }}>
                <T v="h3">{t(`absence.${a.type}`)}</T>
                <T v="dim">
                  {day(a.from_date)} – {a.to_date ? day(a.to_date) : t('absence.today')}
                </T>
                {a.note ? <T v="small">{a.note}</T> : null}
              </View>
              <IconButton
                name="trash"
                label={t('ui.delete')}
                color={C.bad}
                onPress={() => {
                  gym.deleteAbsence(a.id);
                  toast(t('ui.deleted'));
                }}
              />
            </Row>
            {ongoing && a.to_date == null ? <Button title={t('absence.endToday')} variant="secondary" onPress={() => gym.endAbsence(a.id)} /> : null}
          </Card>
        );
      })}
      <AbsenceSheet visible={open} onClose={() => setOpen(false)} />
    </Screen>
  );
}
