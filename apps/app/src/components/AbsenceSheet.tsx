import { ABSENCE_TYPES, localDate, type AbsenceType } from '@gym/data';
import { useState } from 'react';
import { useGym } from '@/lib/gym';
import { t } from '@/lib/i18n';
import { S } from '@/lib/theme';
import { DayPicker } from './DayPicker';
import { Button, Chip, Field, Row, Sheet, T, toast } from './ui';

export function AbsenceSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const { gym } = useGym();
  const today = localDate();
  const [type, setType] = useState<AbsenceType>('sick');
  const [from, setFrom] = useState(today);
  const [open, setOpen] = useState(true);
  const [to, setTo] = useState(today);
  const [note, setNote] = useState('');

  const save = () => {
    gym.addAbsence({ fromDate: from, toDate: open ? null : to < from ? from : to, type, note: note.trim() || null });
    toast(t('absence.saved'));
    setNote('');
    onClose();
  };

  return (
    <Sheet visible={visible} onClose={onClose} title={t('absence.title')} footer={<Button title={t('ui.save')} onPress={save} big />}>
      <T v="dim">{t('absence.explain')}</T>
      <Row wrap>
        {ABSENCE_TYPES.map((k) => (
          <Chip key={k} label={t(`absence.${k}`)} selected={type === k} onPress={() => setType(k)} />
        ))}
      </Row>
      <DayPicker label={t('absence.since')} value={from} onChange={setFrom} maxDate={today} />
      <Row>
        <Chip label={t('absence.ongoing')} selected={open} onPress={() => setOpen(true)} />
        <Chip label={t('absence.endKnown')} selected={!open} onPress={() => setOpen(false)} />
      </Row>
      {!open ? <DayPicker label={t('absence.until')} value={to} onChange={setTo} minDate={from} /> : null}
      <Field label={t('absence.note')} value={note} onChangeText={setNote} placeholder={t('absence.notePh')} style={{ marginBottom: S.xs }} />
    </Sheet>
  );
}
