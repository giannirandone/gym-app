import { daysBetween } from '@gym/core';
import { iso, type Illness } from '@gym/data';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { useGym } from '@/lib/gym';
import { tap } from '@/lib/haptics';
import { Button, Card, Chip, Row, Sheet, T } from './ui';

export function StartSheet({ routineId, visible, onClose }: { routineId: string | null; visible: boolean; onClose: () => void }) {
  const { gym, d } = useGym();
  const router = useRouter();
  const [illness, setIllness] = useState<Illness>('none');
  const [variant, setVariant] = useState<'full' | 'short'>('full');
  const routine = routineId ? d.routines.find((r) => r.id === routineId) : undefined;
  const items = routineId ? (d.routineItems.get(routineId) ?? []) : [];
  const core = items.filter((i) => i.is_core).length;
  const last = d.doneSessions[d.doneSessions.length - 1];
  const days = last ? daysBetween(iso(last.started_at), new Date().toISOString()) : null;

  const start = () => {
    tap();
    const id = gym.startSession(routineId, { variant, checkin: { illness } });
    onClose();
    setIllness('none');
    setVariant('full');
    router.push(`/session/${id}`);
  };

  return (
    <Sheet visible={visible} onClose={onClose} title={routine?.name ?? 'Freies Training'} footer={<Button title="Los geht's" icon="play" onPress={start} big />}>
      {days != null && days > 10 ? (
        <Card tone="blue">
          <T>
            {days} Tage seit dem letzten Training. Die Gewichte starten etwas leichter und steigen danach wieder auf dein Niveau.
          </T>
        </Card>
      ) : null}
      <T v="label">Wie fühlst du dich?</T>
      <Row wrap>
        <Chip label="Fit" selected={illness === 'none'} onPress={() => setIllness('none')} tone="good" />
        <Chip label="Leicht angeschlagen" selected={illness === 'mild'} onPress={() => setIllness('mild')} tone="warn" />
        <Chip label="War richtig krank" selected={illness === 'severe'} onPress={() => setIllness('severe')} tone="bad" />
      </Row>
      {routine && core > 0 && core < items.length ? (
        <>
          <T v="label">Umfang</T>
          <Row wrap>
            <Chip label={`Komplett (${items.length})`} selected={variant === 'full'} onPress={() => setVariant('full')} />
            <Chip label={`Kurz: nur Kernübungen (${core})`} selected={variant === 'short'} onPress={() => setVariant('short')} />
          </Row>
        </>
      ) : null}
      {!routine ? <T v="dim">Du fügst die Übungen im Training selbst hinzu.</T> : null}
      <T v="small">Alles optional. Ohne Angabe startet das normale Training.</T>
    </Sheet>
  );
}
