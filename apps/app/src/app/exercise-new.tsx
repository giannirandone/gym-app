import { MUSCLE_DE, type TrackingType, type Unit } from '@gym/core';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Button, Card, Chip, Field, Row, Screen, T, toast } from '@/components/ui';
import { useGym } from '@/lib/gym';
import { S } from '@/lib/theme';

const EQUIP: [string, string][] = [
  ['machine', 'Maschine'],
  ['cable', 'Kabelzug'],
  ['dumbbell', 'Kurzhantel'],
  ['barbell', 'Langhantel'],
  ['plate', 'Scheiben'],
  ['none', 'Körpergewicht'],
  ['other', 'Sonstiges'],
];
const TRACK: [TrackingType, string][] = [
  ['weight_reps', 'Gewicht × Wdh.'],
  ['reps_only', 'Nur Wdh.'],
  ['duration', 'Zeit (z. B. Plank)'],
  ['distance_duration', 'Cardio: Zeit + Strecke'],
];

export default function NewExercise() {
  const { pick, target } = useLocalSearchParams<{ pick?: string; target?: string }>();
  const { gym } = useGym();
  const router = useRouter();
  const [name, setName] = useState('');
  const [muscle, setMuscle] = useState<string | null>(null);
  const [equipment, setEquipment] = useState('machine');
  const [tracking, setTracking] = useState<TrackingType>('weight_reps');
  const [unit, setUnit] = useState<Unit>('kg');
  const [increment, setIncrement] = useState(2.5);

  const save = () => {
    const id = gym.createExercise({ name, primaryMuscle: muscle, equipment, trackingType: tracking, unit, increment });
    if (pick === 'session' && target) gym.addExerciseToSession(target, id);
    if (pick === 'routine' && target) gym.addRoutineExercise(target, id);
    toast(`${name.trim()} angelegt`);
    if (pick && router.canDismiss()) router.dismiss(2);
    else router.back();
  };

  return (
    <Screen edges={[]}>
      <Card style={{ gap: S.md }}>
        <Field label="Name" value={name} onChangeText={setName} placeholder="z. B. Butterfly (Maschine)" autoFocus />
        <T v="label">Hauptmuskel</T>
        <Row wrap>
          {Object.entries(MUSCLE_DE).map(([k, label]) => (
            <Chip key={k} label={label} selected={muscle === k} onPress={() => setMuscle(k)} />
          ))}
        </Row>
        <T v="label">Gerät</T>
        <Row wrap>
          {EQUIP.map(([k, label]) => (
            <Chip key={k} label={label} selected={equipment === k} onPress={() => setEquipment(k)} />
          ))}
        </Row>
        <T v="label">Erfassung</T>
        <Row wrap>
          {TRACK.map(([k, label]) => (
            <Chip key={k} label={label} selected={tracking === k} onPress={() => setTracking(k)} />
          ))}
        </Row>
        {tracking === 'weight_reps' ? (
          <>
            <T v="label">Einheit</T>
            <Row>
              <Chip label="kg" selected={unit === 'kg'} onPress={() => setUnit('kg')} />
              <Chip label="lb" selected={unit === 'lb'} onPress={() => setUnit('lb')} />
            </Row>
            <T v="label">Gewichtsstufe</T>
            <Row wrap>
              {[1, 1.25, 2.5, 5, 10].map((x) => (
                <Chip key={x} label={String(x).replace('.', ',')} selected={increment === x} onPress={() => setIncrement(x)} />
              ))}
            </Row>
          </>
        ) : null}
      </Card>
      <Button title="Anlegen" icon="check" big onPress={save} disabled={!name.trim() || !muscle} />
    </Screen>
  );
}
