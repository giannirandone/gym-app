import { ABSENCE_LABEL, fmtDay, localDate } from '@gym/data';
import { useState } from 'react';
import { View } from 'react-native';
import { AbsenceSheet } from '@/components/AbsenceSheet';
import { Button, Card, Empty, IconButton, Row, Screen, T, toast } from '@/components/ui';
import { useGym } from '@/lib/gym';
import { C } from '@/lib/theme';

const day = (ymd: string) => fmtDay(ymd + 'T12:00:00');

export default function Absences() {
  const { d, gym } = useGym();
  const [open, setOpen] = useState(false);
  const today = localDate();
  return (
    <Screen edges={[]}>
      <T v="dim">Wochen mit mindestens drei Abwesenheitstagen pausieren deine Serie, statt sie zu brechen.</T>
      <Button title="Abwesenheit melden" icon="plus" onPress={() => setOpen(true)} />
      {!d.absences.length ? <Empty icon="calendar" text="Keine Abwesenheiten eingetragen." /> : null}
      {d.absences.map((a) => {
        const ongoing = a.to_date == null || a.to_date >= today;
        return (
          <Card key={a.id}>
            <Row style={{ justifyContent: 'space-between' }}>
              <View style={{ flex: 1 }}>
                <T v="h3">{ABSENCE_LABEL[a.type]}</T>
                <T v="dim">
                  {day(a.from_date)} – {a.to_date ? day(a.to_date) : 'heute'}
                </T>
                {a.note ? <T v="small">{a.note}</T> : null}
              </View>
              <IconButton
                name="trash"
                label="Löschen"
                color={C.bad}
                onPress={() => {
                  gym.deleteAbsence(a.id);
                  toast('Gelöscht');
                }}
              />
            </Row>
            {ongoing && a.to_date == null ? <Button title="Beenden (bis heute)" variant="secondary" onPress={() => gym.endAbsence(a.id)} /> : null}
          </Card>
        );
      })}
      <AbsenceSheet visible={open} onClose={() => setOpen(false)} />
    </Screen>
  );
}
