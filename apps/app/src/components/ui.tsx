import { useEffect, useState, type ReactNode } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type StyleProp,
  type TextInputProps,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { C, MAX_WIDTH, R, S } from '@/lib/theme';
import { t } from '@/lib/i18n';
import { Icon, type IconName } from './icons';

// ---------------------------------------------------------------- text

type TVariant = 'title' | 'h2' | 'h3' | 'body' | 'dim' | 'small' | 'label' | 'big';

export function T({
  v = 'body',
  color,
  style,
  children,
  numberOfLines,
  center,
}: {
  v?: TVariant;
  color?: string;
  style?: StyleProp<TextStyle>;
  children: ReactNode;
  numberOfLines?: number;
  center?: boolean;
}) {
  return (
    <Text numberOfLines={numberOfLines} style={[ts[v], color ? { color } : null, center ? { textAlign: 'center' } : null, style]}>
      {children}
    </Text>
  );
}

const ts = StyleSheet.create({
  title: { color: C.text, fontSize: 28, fontWeight: '800', letterSpacing: -0.4 },
  big: { color: C.text, fontSize: 34, fontWeight: '800', letterSpacing: -0.6, fontVariant: ['tabular-nums'] },
  h2: { color: C.text, fontSize: 20, fontWeight: '700' },
  h3: { color: C.text, fontSize: 17, fontWeight: '700' },
  body: { color: C.text, fontSize: 16, lineHeight: 22 },
  dim: { color: C.dim, fontSize: 15, lineHeight: 21 },
  small: { color: C.dim, fontSize: 13, lineHeight: 18 },
  label: { color: C.faint, fontSize: 13, fontWeight: '600' },
});

// ---------------------------------------------------------------- layout

export function Screen({
  children,
  title,
  subtitle,
  right,
  scroll = true,
  edges = ['top'],
  footer,
  padBottom = 32,
  maxWidth = MAX_WIDTH,
}: {
  children: ReactNode;
  title?: string;
  subtitle?: string;
  right?: ReactNode;
  scroll?: boolean;
  edges?: ('top' | 'bottom')[];
  footer?: ReactNode;
  padBottom?: number;
  maxWidth?: number;
}) {
  const insets = useSafeAreaInsets();
  const bottomPad = padBottom + (edges.includes('bottom') ? 0 : insets.bottom);
  const head = title ? (
    <View style={l.head}>
      <View style={{ flex: 1 }}>
        <T v="title">{title}</T>
        {subtitle ? <T v="dim" style={{ marginTop: 2 }}>{subtitle}</T> : null}
      </View>
      {right}
    </View>
  ) : null;
  return (
    <SafeAreaView style={l.root} edges={edges}>
      {scroll ? (
        <ScrollView contentContainerStyle={[l.scroll, { paddingBottom: bottomPad }]} keyboardShouldPersistTaps="handled">
          <View style={[l.inner, { maxWidth }]}>
            {head}
            {children}
          </View>
        </ScrollView>
      ) : (
        <View style={[l.inner, { flex: 1, paddingHorizontal: S.lg, maxWidth }]}>
          {head}
          {children}
        </View>
      )}
      {footer}
    </SafeAreaView>
  );
}

const l = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.bg },
  scroll: { paddingHorizontal: S.lg, paddingTop: S.md },
  inner: { width: '100%', maxWidth: MAX_WIDTH, alignSelf: 'center', gap: S.md },
  head: { flexDirection: 'row', alignItems: 'center', gap: S.md, paddingTop: S.sm, paddingBottom: S.xs },
});

export function Row({ children, gap = S.sm, style, wrap }: { children: ReactNode; gap?: number; style?: StyleProp<ViewStyle>; wrap?: boolean }) {
  return <View style={[{ flexDirection: 'row', alignItems: 'center', gap }, wrap ? { flexWrap: 'wrap' } : null, style]}>{children}</View>;
}

export function Card({
  children,
  onPress,
  style,
  tone,
}: {
  children: ReactNode;
  onPress?: () => void;
  style?: StyleProp<ViewStyle>;
  tone?: 'accent' | 'good' | 'warn' | 'bad' | 'blue';
}) {
  const toneStyle = tone ? { backgroundColor: TONE_BG[tone], borderColor: TONE_FG[tone] + '55' } : null;
  if (onPress) {
    return (
      <Pressable onPress={onPress} style={({ pressed }) => [c.card, toneStyle, pressed && c.pressed, style]}>
        {children}
      </Pressable>
    );
  }
  return <View style={[c.card, toneStyle, style]}>{children}</View>;
}

export const TONE_BG = { accent: C.accentSoft, good: C.goodSoft, warn: C.warnSoft, bad: C.badSoft, blue: C.blueSoft };
export const TONE_FG = { accent: C.accent, good: C.good, warn: C.warn, bad: C.bad, blue: C.blue };

const c = StyleSheet.create({
  card: { backgroundColor: C.surface, borderRadius: R.lg, padding: S.lg, gap: S.sm, borderWidth: 1, borderColor: C.border },
  pressed: { opacity: 0.75 },
});

export function Section({ title, right, children }: { title: string; right?: ReactNode; children?: ReactNode }) {
  return (
    <View style={{ gap: S.sm, marginTop: S.md }}>
      <Row style={{ justifyContent: 'space-between' }}>
        <T v="label">{title}</T>
        {right}
      </Row>
      {children}
    </View>
  );
}

export function Divider() {
  return <View style={{ height: StyleSheet.hairlineWidth, backgroundColor: C.border, marginVertical: S.xs }} />;
}

// ---------------------------------------------------------------- controls

type BtnVariant = 'primary' | 'secondary' | 'ghost' | 'danger';

export function Button({
  title,
  onPress,
  variant = 'primary',
  icon,
  disabled,
  big,
  style,
  flex,
}: {
  title: string;
  onPress: () => void;
  variant?: BtnVariant;
  icon?: IconName;
  disabled?: boolean;
  big?: boolean;
  style?: StyleProp<ViewStyle>;
  flex?: boolean;
}) {
  const fg = variant === 'primary' ? C.onAccent : variant === 'danger' ? C.bad : variant === 'ghost' ? C.accentText : C.text;
  return (
    <Pressable
      accessibilityRole="button"
      onPress={disabled ? undefined : onPress}
      style={({ pressed }) => [
        b.base,
        big && b.big,
        b[variant],
        flex && { flex: 1 },
        pressed && !disabled && { opacity: 0.8 },
        disabled && { opacity: 0.4 },
        style,
      ]}
    >
      {icon ? <Icon name={icon} size={big ? 22 : 19} color={fg} /> : null}
      <Text style={[b.text, big && b.bigText, { color: fg }]} numberOfLines={1}>
        {title}
      </Text>
    </Pressable>
  );
}

const b = StyleSheet.create({
  base: { minHeight: 46, borderRadius: R.md, paddingHorizontal: S.lg, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: S.sm },
  big: { minHeight: 56, borderRadius: R.lg },
  primary: { backgroundColor: C.accent },
  secondary: { backgroundColor: C.surface2, borderWidth: 1, borderColor: C.border },
  ghost: { backgroundColor: 'transparent' },
  danger: { backgroundColor: C.badSoft },
  text: { fontSize: 16, fontWeight: '700' },
  bigText: { fontSize: 18 },
});

export function IconButton({ name, onPress, color = C.dim, size = 22, label, bg }: { name: IconName; onPress: () => void; color?: string; size?: number; label: string; bg?: string }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      hitSlop={8}
      style={({ pressed }) => [{ width: 44, height: 44, borderRadius: R.md, alignItems: 'center', justifyContent: 'center', backgroundColor: bg }, pressed && { opacity: 0.6 }]}
    >
      <Icon name={name} size={size} color={color} />
    </Pressable>
  );
}

export function Chip({ label, selected, onPress, tone = 'accent', icon }: { label: string; selected?: boolean; onPress?: () => void; tone?: keyof typeof TONE_FG; icon?: IconName }) {
  const fg = selected ? TONE_FG[tone] : C.dim;
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        { minHeight: 38, paddingHorizontal: 14, borderRadius: R.pill, borderWidth: 1, flexDirection: 'row', alignItems: 'center', gap: 6 },
        selected ? { backgroundColor: TONE_BG[tone], borderColor: TONE_FG[tone] } : { backgroundColor: C.surface2, borderColor: C.border },
        pressed && { opacity: 0.7 },
      ]}
    >
      {icon ? <Icon name={icon} size={16} color={fg} /> : null}
      <Text style={{ color: selected ? C.text : C.dim, fontSize: 15, fontWeight: selected ? '700' : '500' }}>{label}</Text>
    </Pressable>
  );
}

export function Badge({ label, tone = 'accent' }: { label: string; tone?: keyof typeof TONE_FG }) {
  return (
    <View style={{ paddingHorizontal: 8, paddingVertical: 3, borderRadius: R.pill, backgroundColor: TONE_BG[tone] }}>
      <Text style={{ color: TONE_FG[tone], fontSize: 12, fontWeight: '700' }}>{label}</Text>
    </View>
  );
}

export function Stepper({ label, value, onMinus, onPlus, hint }: { label: string; value: string; onMinus: () => void; onPlus: () => void; hint?: string }) {
  return (
    <View style={{ gap: 6 }}>
      <T v="label">{label}</T>
      <Row gap={S.sm}>
        <IconButton name="minus" label={t('ui.less', { label })} onPress={onMinus} bg={C.surface2} color={C.text} />
        <View style={{ flex: 1, minHeight: 44, alignItems: 'center', justifyContent: 'center', backgroundColor: C.surface2, borderRadius: R.md, paddingHorizontal: S.sm }}>
          <Text style={{ color: C.text, fontSize: 18, fontWeight: '700', fontVariant: ['tabular-nums'] }}>{value}</Text>
        </View>
        <IconButton name="plus" label={t('ui.more', { label })} onPress={onPlus} bg={C.surface2} color={C.text} />
      </Row>
      {hint ? <T v="small">{hint}</T> : null}
    </View>
  );
}

export function Field({ label, style, ...props }: TextInputProps & { label?: string }) {
  return (
    <View style={{ gap: 6, flex: (style as ViewStyle | undefined)?.flex }}>
      {label ? <T v="label">{label}</T> : null}
      <TextInput
        placeholderTextColor={C.faint}
        selectionColor={C.accent}
        {...props}
        style={[
          { minHeight: 48, minWidth: 0, backgroundColor: C.surface2, borderRadius: R.md, borderWidth: 1, borderColor: C.border, color: C.text, fontSize: 17, paddingHorizontal: 14 },
          props.multiline ? { minHeight: 80, paddingTop: 12, textAlignVertical: 'top' } : null,
          style,
        ]}
      />
    </View>
  );
}

export function ListRow({ title, subtitle, right, onPress, icon }: { title: string; subtitle?: string; right?: ReactNode; onPress?: () => void; icon?: IconName }) {
  return (
    <Pressable onPress={onPress} disabled={!onPress} style={({ pressed }) => [{ flexDirection: 'row', alignItems: 'center', gap: S.md, minHeight: 56, paddingVertical: S.sm }, pressed && { opacity: 0.6 }]}>
      {icon ? (
        <View style={{ width: 38, height: 38, borderRadius: R.md, backgroundColor: C.surface2, alignItems: 'center', justifyContent: 'center' }}>
          <Icon name={icon} size={20} color={C.dim} />
        </View>
      ) : null}
      <View style={{ flex: 1, gap: 2 }}>
        <T v="h3" numberOfLines={1} style={{ fontWeight: '600' }}>
          {title}
        </T>
        {subtitle ? (
          <T v="small" numberOfLines={2}>
            {subtitle}
          </T>
        ) : null}
      </View>
      {right}
      {onPress ? <Icon name="right" size={18} color={C.faint} /> : null}
    </Pressable>
  );
}

export function Empty({ icon = 'info', text }: { icon?: IconName; text: string }) {
  return (
    <View style={{ alignItems: 'center', gap: S.sm, paddingVertical: S.xl }}>
      <Icon name={icon} size={28} color={C.faint} />
      <T v="dim" center>
        {text}
      </T>
    </View>
  );
}

// ---------------------------------------------------------------- sheet

export function Sheet({ visible, onClose, title, children, footer }: { visible: boolean; onClose: () => void; title?: string; children: ReactNode; footer?: ReactNode }) {
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <KeyboardAvoidingView behavior={Platform.OS === 'web' ? undefined : 'padding'} style={{ flex: 1 }}>
        <Pressable style={sh.backdrop} onPress={onClose} accessibilityLabel={t('ui.close')} />
        <View style={[sh.panel, { paddingBottom: Math.max(insets.bottom, S.lg) }]}>
          <View style={sh.grip} />
          {title ? (
            <Row style={{ justifyContent: 'space-between', marginBottom: S.xs }}>
              <T v="h2" style={{ flex: 1 }}>
                {title}
              </T>
              <IconButton name="close" label={t('ui.close')} onPress={onClose} />
            </Row>
          ) : null}
          <ScrollView style={{ maxHeight: 560 }} contentContainerStyle={{ gap: S.md, paddingBottom: S.sm }} keyboardShouldPersistTaps="handled">
            {children}
          </ScrollView>
          {footer ? <View style={{ gap: S.sm, paddingTop: S.sm }}>{footer}</View> : null}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const sh = StyleSheet.create({
  backdrop: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, backgroundColor: C.overlay },
  panel: {
    marginTop: 'auto',
    width: '100%',
    maxWidth: MAX_WIDTH,
    alignSelf: 'center',
    backgroundColor: C.surface,
    borderTopLeftRadius: R.xl,
    borderTopRightRadius: R.xl,
    paddingHorizontal: S.lg,
    paddingTop: S.sm,
    gap: S.sm,
    borderWidth: 1,
    borderColor: C.border,
  },
  grip: { alignSelf: 'center', width: 40, height: 4, borderRadius: 2, backgroundColor: C.surface3, marginBottom: S.sm },
});

/** Confirmation without Alert (Alert does nothing on web). */
export function Confirm({
  visible,
  title,
  text,
  confirm,
  onConfirm,
  onClose,
  danger,
}: {
  visible: boolean;
  title: string;
  text?: string;
  confirm: string;
  onConfirm: () => void;
  onClose: () => void;
  danger?: boolean;
}) {
  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      title={title}
      footer={
        <Row>
          <Button title={t('ui.cancel')} variant="secondary" onPress={onClose} flex />
          <Button
            title={confirm}
            variant={danger ? 'danger' : 'primary'}
            onPress={() => {
              onClose();
              onConfirm();
            }}
            flex
          />
        </Row>
      }
    >
      {text ? <T v="dim">{text}</T> : null}
    </Sheet>
  );
}

// ---------------------------------------------------------------- toast

interface ToastMsg {
  text: string;
  action?: { label: string; onPress: () => void };
}

let showToast: ((m: ToastMsg) => void) | null = null;

/** Short message at the bottom. With `action` (e.g. undo) it stays a little longer and is tappable. */
export function toast(text: string, action?: { label: string; onPress: () => void }) {
  showToast?.({ text, action });
}

export function ToastHost() {
  const [msg, setMsg] = useState<ToastMsg | null>(null);
  const insets = useSafeAreaInsets();
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | null = null;
    showToast = (m) => {
      setMsg(m);
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => setMsg(null), m.action ? 5000 : 2600);
    };
    return () => {
      showToast = null;
      if (timer) clearTimeout(timer);
    };
  }, []);
  if (!msg) return null;
  return (
    <View pointerEvents="box-none" style={{ position: 'absolute', left: 0, right: 0, bottom: insets.bottom + 90, alignItems: 'center', paddingHorizontal: S.lg }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: S.md, backgroundColor: C.surface3, paddingLeft: 18, paddingRight: msg.action ? 8 : 18, paddingVertical: msg.action ? 6 : 12, borderRadius: R.pill, borderWidth: 1, borderColor: C.border, maxWidth: 460 }}>
        <Text style={{ color: C.text, fontSize: 15, fontWeight: '600', flexShrink: 1 }}>{msg.text}</Text>
        {msg.action ? (
          <Pressable
            accessibilityRole="button"
            onPress={() => {
              const a = msg.action!;
              setMsg(null);
              a.onPress();
            }}
            style={({ pressed }) => [{ paddingHorizontal: 14, paddingVertical: 8, borderRadius: R.pill, backgroundColor: C.accentSoft }, pressed && { opacity: 0.7 }]}
          >
            <Text style={{ color: C.accentText, fontSize: 15, fontWeight: '800' }}>{msg.action.label}</Text>
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

export function Progress({ value, color = C.accent, height = 8 }: { value: number; color?: string; height?: number }) {
  const pct = Math.max(0, Math.min(1, value));
  return (
    <View style={{ height, borderRadius: height / 2, backgroundColor: C.surface3, overflow: 'hidden' }}>
      <View style={{ width: `${pct * 100}%`, height: '100%', backgroundColor: color, borderRadius: height / 2 }} />
    </View>
  );
}

export function Toggle({ label, hint, value, onChange }: { label: string; hint?: string; value: boolean; onChange: (v: boolean) => void }) {
  return (
    <Pressable accessibilityRole="switch" accessibilityState={{ checked: value }} onPress={() => onChange(!value)} style={({ pressed }) => [{ flexDirection: 'row', alignItems: 'center', gap: S.md, minHeight: 52 }, pressed && { opacity: 0.7 }]}>
      <View style={{ flex: 1, gap: 2 }}>
        <T style={{ fontWeight: '600' }}>{label}</T>
        {hint ? <T v="small">{hint}</T> : null}
      </View>
      <View style={{ width: 48, height: 28, borderRadius: 14, padding: 3, backgroundColor: value ? C.accent : C.surface3, alignItems: value ? 'flex-end' : 'flex-start' }}>
        <View style={{ width: 22, height: 22, borderRadius: 11, backgroundColor: value ? C.onAccent : C.dim }} />
      </View>
    </Pressable>
  );
}

/** Small label + value, for headers and summaries */
export function Stat({ label, value, sub, color }: { label: string; value: string; sub?: string; color?: string }) {
  return (
    <View style={{ gap: 2, minWidth: 0 }}>
      <T v="label" numberOfLines={1}>
        {label}
      </T>
      <Text style={{ color: color ?? C.text, fontSize: 20, fontWeight: '800', fontVariant: ['tabular-nums'] }} numberOfLines={1}>
        {value}
      </Text>
      {sub ? (
        <T v="small" numberOfLines={1}>
          {sub}
        </T>
      ) : null}
    </View>
  );
}

/** Chips as a single choice */
export function ChoiceRow<V extends string | number>({ options, value, onChange }: { options: { value: V; label: string }[]; value: V | null | undefined; onChange: (v: V) => void }) {
  return (
    <Row wrap gap={S.sm}>
      {options.map((o) => (
        <Chip key={String(o.value)} label={o.label} selected={o.value === value} onPress={() => onChange(o.value)} />
      ))}
    </Row>
  );
}

/** Number with minus/plus and direct typing (decimal comma or point). */
export function NumberStepper({ label, value, onChange, step, decimals = 2, suffix, min = 0 }: { label: string; value: number | null; onChange: (v: number | null) => void; step: number; decimals?: number; suffix?: string; min?: number }) {
  const [text, setText] = useState(value == null ? '' : String(value));
  useEffect(() => setText(value == null ? '' : String(value)), [value]);
  const f = 10 ** decimals;
  const bump = (dir: 1 | -1) => onChange(Math.max(min, Math.round(((value ?? 0) + dir * step) * f) / f));
  return (
    <View style={{ gap: 6 }}>
      <T v="label">{label}</T>
      <Row gap={S.sm}>
        <IconButton name="minus" label={t('ui.less', { label })} onPress={() => bump(-1)} bg={C.surface2} color={C.text} />
        <TextInput
          value={text}
          onChangeText={setText}
          onBlur={() => {
            const v = Number(text.trim().replace(',', '.'));
            onChange(text.trim() && Number.isFinite(v) ? Math.round(v * f) / f : null);
          }}
          keyboardType={decimals ? 'decimal-pad' : 'number-pad'}
          selectTextOnFocus
          style={{ flex: 1, minWidth: 0, minHeight: 44, borderRadius: R.md, backgroundColor: C.surface2, color: C.text, fontSize: 18, fontWeight: '700', textAlign: 'center' }}
        />
        {suffix ? <T v="dim">{suffix}</T> : null}
        <IconButton name="plus" label={t('ui.more', { label })} onPress={() => bump(1)} bg={C.surface2} color={C.text} />
      </Row>
    </View>
  );
}
