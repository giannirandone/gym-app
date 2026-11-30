import { ABSENCE_LABEL, localDate, type AbsenceType } from '@gym/data';
import { useState } from 'react';
import { useGym } from '@/lib/gym';
import { S } from '@/lib/theme';
import { DayPicker } from './DayPicker';
import { Button, Chip, Field, Row, Sheet, T, toast } from './ui';

const TYPES: AbsenceType[] = ['sick', 'injury', 'vacation', 'travel', 'no_time', 'other'];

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
    toast('Abwesenheit gespeichert. Deine Serie pausiert.');
    setNote('');
    onClose();
  };

  return (
    <Sheet visible={visible} onClose={onClose} title="Abwesenheit melden" footer={<Button title="Speichern" onPress={save} big />}>
      <T v="dim">Krank oder unterwegs? Die Woche zählt dann nicht gegen deine Serie, und das nächste Training startet passend leichter.</T>
      <Row wrap>
        {TYPES.map((t) => (
          <Chip key={t} label={ABSENCE_LABEL[t]} selected={type === t} onPress={() => setType(t)} />
        ))}
      </Row>
      <DayPicker label="Seit" value={from} onChange={setFrom} maxDate={today} />
      <Row>
        <Chip label="Dauert noch an" selected={open} onPress={() => setOpen(true)} />
        <Chip label="Ende bekannt" selected={!open} onPress={() => setOpen(false)} />
      </Row>
      {!open ? <DayPicker label="Bis einschließlich" value={to} onChange={setTo} minDate={from} /> : null}
      <Field label="Notiz (optional)" value={note} onChangeText={setNote} placeholder="z. B. Erkältung" style={{ marginBottom: S.xs }} />
    </Sheet>
  );
}
