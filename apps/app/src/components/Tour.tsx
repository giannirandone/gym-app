import { useEffect, useRef, useState, useSyncExternalStore, type ComponentRef, type ReactNode } from 'react';
import { Modal, Pressable, Text, useWindowDimensions, View } from 'react-native';
import { t } from '@/lib/i18n';
import { C, R, S } from '@/lib/theme';
import { Button, Row } from './ui';

/** Short guided tour: dims the screen and lights up one element at a time. Skippable at any step. */

type ViewRef = ComponentRef<typeof View>;
const targets = new Map<string, ViewRef | null>();
let state = { active: false, step: 0 };
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

export function startTour() {
  state = { active: true, step: 0 };
  emit();
}

function setStep(step: number | null) {
  state = step == null ? { active: false, step: 0 } : { active: true, step };
  emit();
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

export function TourTarget({ id, children }: { id: string; children: ReactNode }) {
  const ref = useRef<ViewRef>(null);
  useEffect(() => {
    targets.set(id, ref.current);
    return () => {
      targets.delete(id);
    };
  }, [id]);
  return (
    <View ref={ref} collapsable={false}>
      {children}
    </View>
  );
}

export interface TourStep {
  /** element to light up; without one the text shows in the middle */
  id: string | null;
  title: string;
  text: string;
}

export function TourOverlay({ steps, onDone }: { steps: TourStep[]; onDone: () => void }) {
  const s = useSyncExternalStore(subscribe, () => state, () => state);
  const { width, height } = useWindowDimensions();
  const [rect, setRect] = useState<{ x: number; y: number; w: number; h: number } | null>(null);
  const step = s.active ? steps[s.step] : undefined;

  useEffect(() => {
    if (!step) return;
    setRect(null);
    const node = step.id ? targets.get(step.id) : null;
    if (!node) return;
    node.measureInWindow((x: number, y: number, w: number, h: number) => {
      if (w > 0 && h > 0) setRect({ x, y, w, h });
    });
  }, [step, width, height]);

  if (!s.active || !step) return null;
  const finish = () => {
    setStep(null);
    onDone();
  };
  const next = () => (s.step + 1 < steps.length ? setStep(s.step + 1) : finish());
  const pad = 8;
  const hole = rect ? { x: Math.max(0, rect.x - pad), y: Math.max(0, rect.y - pad), w: Math.min(width, rect.w + 2 * pad), h: rect.h + 2 * pad } : null;
  const below = hole ? hole.y + hole.h + 180 < height : true;

  return (
    <Modal transparent visible animationType="fade" onRequestClose={finish} statusBarTranslucent>
      <View style={{ flex: 1 }}>
        {hole ? (
          <>
            <View style={[shade, { left: 0, top: 0, width, height: hole.y }]} />
            <View style={[shade, { left: 0, top: hole.y, width: hole.x, height: hole.h }]} />
            <View style={[shade, { left: hole.x + hole.w, top: hole.y, width: Math.max(0, width - hole.x - hole.w), height: hole.h }]} />
            <View style={[shade, { left: 0, top: hole.y + hole.h, width, height: Math.max(0, height - hole.y - hole.h) }]} />
            <View pointerEvents="none" style={{ position: 'absolute', left: hole.x, top: hole.y, width: hole.w, height: hole.h, borderRadius: R.lg, borderWidth: 2, borderColor: C.accent }} />
          </>
        ) : (
          <View style={[shade, { left: 0, top: 0, width, height }]} />
        )}
        <View
          style={{
            position: 'absolute',
            left: S.lg,
            right: S.lg,
            ...(hole ? (below ? { top: hole.y + hole.h + S.md } : { top: Math.max(S.xl, hole.y - 190) }) : { top: height / 2 - 100 }),
            alignItems: 'center',
          }}
        >
          <View style={{ width: '100%', maxWidth: 420, backgroundColor: C.surface, borderRadius: R.lg, padding: S.lg, gap: S.sm, borderWidth: 1, borderColor: C.border }}>
            <Text style={{ color: C.faint, fontSize: 12, fontWeight: '700' }}>
              {s.step + 1} / {steps.length}
            </Text>
            <Text style={{ color: C.text, fontSize: 18, fontWeight: '800' }}>{step.title}</Text>
            <Text style={{ color: C.dim, fontSize: 15, lineHeight: 21 }}>{step.text}</Text>
            <Row style={{ marginTop: S.xs }}>
              <Pressable onPress={finish} hitSlop={8} style={{ paddingVertical: 10, paddingRight: S.md }}>
                <Text style={{ color: C.dim, fontWeight: '700' }}>{t('tour.skip')}</Text>
              </Pressable>
              <View style={{ flex: 1 }} />
              <Button title={s.step + 1 < steps.length ? t('tour.next') : t('tour.done')} onPress={next} />
            </Row>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const shade = { position: 'absolute' as const, backgroundColor: C.overlay };
