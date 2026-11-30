import { fmtDay, fmtRelativeDay, fmtTime, localDate } from '@gym/data';
import { useEffect, useMemo, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { googleCalendarUrl, openUrl } from '@/lib/calendar';
import { useGym } from '@/lib/gym';
import { t } from '@/lib/i18n';
import { C, S } from '@/lib/theme';
import { Button, Chip, Row, Sheet, Stepper, T, toast } from './ui';

const pad = (n: number) => String(n).padStart(2, '0');

/** Pick or move the next session: day and time, then optionally into Google Calendar. */
export function AppointmentSheet({
  visible,
  onClose,
  startIso,
  scheduledId,
  routineId,
  routineName,
  durationMin,
}: {
  visible: boolean;
  onClose: () => void;
  startIso: string | null;
  scheduledId: string | null;
  routineId: string | null;
  routineName: string;
  durationMin: number;
}) {
  const { d, gym } = useGym();
  const [day, setDay] = useState(localDate());
  const [minutes, setMinutes] = useState(19 * 60);

  useEffect(() => {
    if (!visible) return;
    const base = startIso ? new Date(startIso) : null;
    const dayStr = base ? localDate(base) : localDate();
    setDay(dayStr);
    if (base) setMinutes(base.getHours() * 60 + base.getMinutes());
    else setMinutes(defaultFor(dayStr));
  }, [visible, startIso]);

  function defaultFor(ymd: string): number {
    const [y, m, dd] = ymd.split('-').map(Number);
    const wd = new Date(y!, (m ?? 1) - 1, dd ?? 1).getDay();
    const hm = wd === 0 || wd === 6 ? d.schedule.weekend : d.schedule.weekday;
    const [h, mi] = hm.split(':').map(Number);
    return (h ?? 19) * 60 + (mi ?? 0);
  }

  const days = useMemo(() => {
    const out: string[] = [];
    const now = new Date();
    for (let i = 0; i < 14; i++) out.push(localDate(new Date(now.getFullYear(), now.getMonth(), now.getDate() + i)));
    return out;
  }, []);

  const start = useMemo(() => {
    const [y, m, dd] = day.split('-').map(Number);
    return new Date(y!, (m ?? 1) - 1, dd ?? 1, Math.floor(minutes / 60), minutes % 60).toISOString();
  }, [day, minutes]);

  const save = () => {
    if (scheduledId) gym.moveScheduled(scheduledId, start);
    else gym.scheduleSession(start, routineId, durationMin);
    toast(t('appt.saved', { when: `${fmtDay(start)} ${fmtTime(start)}` }));
    onClose();
  };

  const presets = Array.from(new Set([d.schedule.weekday, d.schedule.weekend, '17:00', '18:00', '19:00', '20:00'])).sort();

  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      title={scheduledId ? t('appt.move') : t('appt.plan')}
      footer={
        <View style={{ gap: S.sm }}>
          <Button title={t('appt.save', { when: `${fmtDay(start)} · ${fmtTime(start)}` })} onPress={save} big />
          <Row>
            <Button
              title={t('appt.google')}
              icon="calendar"
              variant="secondary"
              flex
              onPress={() => openUrl(googleCalendarUrl(`Gym: ${routineName}`, start, durationMin, t('appt.details')))}
            />
            {scheduledId ? (
              <Button
                title={t('appt.delete')}
                variant="danger"
                onPress={() => {
                  gym.cancelScheduled(scheduledId);
                  toast(t('appt.deleted'));
                  onClose();
                }}
              />
            ) : null}
          </Row>
        </View>
      }
    >
      <T v="label">{t('appt.day')}</T>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: S.sm }}>
        {days.map((ymd) => {
          const dt = new Date(`${ymd}T12:00:00`);
          return <Chip key={ymd} label={`${fmtDay(dt)}${ymd === days[0] || ymd === days[1] ? ` · ${fmtRelativeDay(dt)}` : ''}`} selected={ymd === day} onPress={() => setDay(ymd)} />;
        })}
      </ScrollView>
      <T v="label">{t('appt.time')}</T>
      <Row wrap>
        {presets.map((p) => {
          const [h, m] = p.split(':').map(Number);
          const v = (h ?? 0) * 60 + (m ?? 0);
          return <Chip key={p} label={p} selected={v === minutes} onPress={() => setMinutes(v)} />;
        })}
      </Row>
      <Stepper label={t('appt.fine')} value={`${pad(Math.floor(minutes / 60))}:${pad(minutes % 60)}`} onMinus={() => setMinutes((v) => (v + 1440 - 15) % 1440)} onPlus={() => setMinutes((v) => (v + 15) % 1440)} />
      <T v="small" color={C.dim}>
        {t('appt.hint')}
      </T>
    </Sheet>
  );
}
