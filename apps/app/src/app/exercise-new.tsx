import { MUSCLE_KEYS, muscleName, type TrackingType, type Unit } from '@gym/core';
import { fmtNum } from '@gym/data';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Button, Card, Chip, Field, Row, Screen, T, toast } from '@/components/ui';
import { useGym } from '@/lib/gym';
import { t } from '@/lib/i18n';
import { S } from '@/lib/theme';

const EQUIP = ['machine', 'cable', 'dumbbell', 'barbell', 'plate', 'none', 'other'];
const TRACK: TrackingType[] = ['weight_reps', 'reps_only', 'duration', 'distance_duration'];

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
    toast(t('exNew.created', { name: name.trim() }));
    if (pick && router.canDismiss()) router.dismiss(2);
    else router.back();
  };

  return (
    <Screen edges={[]}>
      <Card style={{ gap: S.md }}>
        <Field label={t('exNew.name')} value={name} onChangeText={setName} placeholder={t('exNew.namePh')} autoFocus />
        <T v="label">{t('exNew.muscle')}</T>
        <Row wrap>
          {MUSCLE_KEYS.map((k) => (
            <Chip key={k} label={muscleName(k)} selected={muscle === k} onPress={() => setMuscle(k)} />
          ))}
        </Row>
        <T v="label">{t('exNew.equipment')}</T>
        <Row wrap>
          {EQUIP.map((k) => (
            <Chip key={k} label={t(`equip.${k}`)} selected={equipment === k} onPress={() => setEquipment(k)} />
          ))}
        </Row>
        <T v="label">{t('exNew.tracking')}</T>
        <Row wrap>
          {TRACK.map((k) => (
            <Chip key={k} label={t(`track.${k}`)} selected={tracking === k} onPress={() => setTracking(k)} />
          ))}
        </Row>
        {tracking === 'weight_reps' ? (
          <>
            <T v="label">{t('exNew.unit')}</T>
            <Row>
              <Chip label="kg" selected={unit === 'kg'} onPress={() => setUnit('kg')} />
              <Chip label="lb" selected={unit === 'lb'} onPress={() => setUnit('lb')} />
            </Row>
            <T v="label">{t('exNew.step')}</T>
            <Row wrap>
              {[1, 1.25, 2, 2.5, 5, 10].map((x) => (
                <Chip key={x} label={fmtNum(x)} selected={increment === x} onPress={() => setIncrement(x)} />
              ))}
            </Row>
          </>
        ) : null}
      </Card>
      <Button title={t('exNew.create')} icon="check" big onPress={save} disabled={!name.trim() || !muscle} />
    </Screen>
  );
}
