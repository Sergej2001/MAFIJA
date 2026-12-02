import { useRef, useState } from 'react';
import type { ComponentProps, ComponentRef, ReactNode } from 'react';
import {
  AccessibilityInfo, ActivityIndicator, findNodeHandle, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { InvestigationIcon } from './InvestigationIcon';
import { roomCodeInput } from './presentation';
import { investigation as theme } from './theme';

const { color, space, text, size, border } = theme;
type ButtonVariant = 'primary' | 'secondary' | 'outline' | 'destructive' | 'paper' | 'destructiveOutline';

export function InvestigationButton({ label, onPress, icon, iconOnly = false, selected, expanded, variant = 'primary', disabled = false, loading = false }: {
  label: string; onPress: () => void; icon?: ReactNode; iconOnly?: boolean; selected?: boolean; expanded?: boolean; variant?: ButtonVariant; disabled?: boolean; loading?: boolean;
}) {
  const [focused, setFocus] = useState(false);
  const inactive = disabled || loading;
  const lightInk = !inactive && ['primary', 'outline', 'destructive'].includes(variant);
  const ink = lightInk ? styles.lightText : variant === 'destructiveOutline' && !inactive ? styles.errorText : styles.darkText;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      aria-disabled={inactive}
      aria-busy={loading}
      aria-pressed={selected}
      aria-expanded={expanded}
      accessibilityState={selected === undefined ? undefined : { selected }}
      disabled={inactive}
      onPress={onPress}
      onFocus={() => setFocus(true)}
      onBlur={() => setFocus(false)}
      style={({ pressed }) => [
        styles.button, iconOnly && styles.iconButton, styles[variant], inactive && styles.disabled,
        pressed && !inactive && styles.pressed, focused && (variant === 'paper' || variant === 'destructiveOutline' || selected !== undefined ? styles.paperFocus : styles.focused),
      ]}
    >
      {loading && <ActivityIndicator color={color.disabledInk} />}
      {icon && !loading && (typeof icon === 'string'
        ? <Text accessible={false} style={ink}>{icon}</Text>
        : icon)}
      {!iconOnly && <Text style={[styles.buttonLabel, ink]}>{label}</Text>}
    </Pressable>
  );
}

type FieldProps = Omit<ComponentProps<typeof TextInput>, 'style' | 'editable'> & {
  label: string; error?: string; disabled?: boolean; code?: boolean;
};

export function InvestigationInput({ label, error, disabled = false, code = false, ...input }: FieldProps) {
  const [focused, setFocus] = useState(false);
  return (
    <View style={styles.field}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <TextInput
        {...input}
        accessibilityLabel={input.accessibilityLabel ?? label}
        accessibilityHint={error ?? input.accessibilityHint}
        aria-disabled={disabled}
        editable={!disabled}
        placeholderTextColor={color.secondary}
        onFocus={event => { setFocus(true); input.onFocus?.(event); }}
        onBlur={event => { setFocus(false); input.onBlur?.(event); }}
        style={[styles.input, code && styles.code, disabled && styles.disabled,
          error ? styles.errorBorder : focused && styles.inputFocus]}
      />
      {error && <Text accessibilityRole="alert" style={styles.errorText}>{error}</Text>}
    </View>
  );
}

export function RoomCodeInput({ label, value, onChangeText, error, disabled, segmented = false }: {
  label: string; value: string; onChangeText: (value: string) => void; error?: string; disabled?: boolean; segmented?: boolean;
}) {
  const [focused, setFocused] = useState(false);
  if (segmented) return (
    <View style={styles.field}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <View>
        <View aria-hidden pointerEvents="none" style={styles.codeCells}>
          {Array.from({ length: 6 }, (_, index) => (
            <View key={index} style={[styles.codeCell, focused && index === Math.min(value.length, 5) && styles.inputFocus]}>
              <Text style={styles.codeDigit}>{value[index] ?? '–'}</Text>
            </View>
          ))}
        </View>
        <TextInput accessibilityLabel={label} accessibilityHint={error} accessibilityState={{ disabled }}
          value={value} onChangeText={raw => onChangeText(roomCodeInput(raw))}
          editable={!disabled} inputMode="numeric" keyboardType="number-pad"
          autoCorrect={false} autoComplete="off" caretHidden
          onFocus={() => setFocused(true)} onBlur={() => setFocused(false)} style={styles.codeOverlay} />
      </View>
      {error && <Text accessibilityRole="alert" style={styles.errorText}>{error}</Text>}
    </View>
  );
  return (
    <InvestigationInput code label={label} value={value} onChangeText={value => onChangeText(roomCodeInput(value))}
      error={error} disabled={disabled} inputMode="numeric" keyboardType="number-pad"
      autoCorrect={false} autoComplete="off" />
  );
}

type ToggleProps = { label: string; value: boolean; onChange: (value: boolean) => void; disabled?: boolean; statusLabel?: string };

function InvestigationToggle({ kind, label, value, onChange, disabled = false, statusLabel }: ToggleProps & {
  kind: 'checkbox' | 'radio' | 'switch';
}) {
  const [focused, setFocus] = useState(false);
  return (
    <Pressable
      accessibilityRole={kind} aria-checked={value} aria-disabled={disabled} accessibilityLabel={label}
      disabled={disabled} onPress={() => onChange(kind === 'radio' || !value)}
      onFocus={() => setFocus(true)} onBlur={() => setFocus(false)}
      style={({ pressed }) => [styles.toggle, statusLabel ? styles.paperToggle : value && styles.toggleActive, disabled && styles.disabled,
        pressed && styles.pressed, focused && (statusLabel ? styles.paperFocus : styles.inputFocus)]}
    >
      <Text accessible={false} style={[styles.indicator, kind === 'radio' && styles.radio,
        kind === 'switch' && styles.switch, value && styles.indicatorActive]}>
        {kind === 'checkbox' ? (value ? '✓' : '') : kind === 'radio' ? (value ? '●' : '○') : value ? '○ ●' : '● ○'}
      </Text>
      {statusLabel ? <View style={styles.toggleContent}>
        <Text style={styles.toggleLabel}>{label}</Text>
        <Text accessible={false} style={[styles.toggleStatus, value && styles.positive]}>{statusLabel}</Text>
      </View> : <Text style={[styles.toggleContent, styles.toggleLabel]}>{label}</Text>}
    </Pressable>
  );
}

export function InvestigationCheckbox(props: ToggleProps) {
  return <InvestigationToggle kind="checkbox" {...props} />;
}
export function InvestigationRadio(props: ToggleProps) {
  return <InvestigationToggle kind="radio" {...props} />;
}
export function InvestigationSwitch(props: ToggleProps) {
  return <InvestigationToggle kind="switch" {...props} />;
}

export function InvestigationDialog({ visible, title, children, onDismiss, onClosed, cancelLabel, confirm, presentation = 'dialog', titleIcon, contentKey, dismissAtTop = false, closeIcon = false, alignStart = false }: {
  visible: boolean; title: string; children: ReactNode; onDismiss: () => void; onClosed?: () => void; cancelLabel: string;
  presentation?: 'dialog' | 'sheet' | 'popover' | 'menu'; titleIcon?: ReactNode; contentKey?: string; dismissAtTop?: boolean;
  closeIcon?: boolean; alignStart?: boolean;
  confirm?: { label: string; onPress: () => void; destructive?: boolean };
}) {
  const heading = useRef<ComponentRef<typeof Text>>(null);
  function focusHeading() {
    if (Platform.OS === 'web') return;
    const target = findNodeHandle(heading.current);
    if (typeof target === 'number') AccessibilityInfo.setAccessibilityFocus(target);
  }
  const dismiss = <InvestigationButton variant={titleIcon ? 'paper' : 'secondary'} label={cancelLabel} onPress={onDismiss} />;
  return (
    <Modal transparent visible={visible} animationType="none" onRequestClose={onDismiss} onShow={focusHeading}
      onDismiss={onClosed}>
      {presentation === 'menu' ? <SafeAreaView style={[styles.menuBackdrop, alignStart && styles.alignStart]}>
        <Pressable accessible={false} tabIndex={-1} style={StyleSheet.absoluteFill} onPress={onDismiss} />
        <View accessibilityViewIsModal onAccessibilityEscape={onDismiss} style={styles.menu}>
          {children}
        </View>
      </SafeAreaView> : <SafeAreaView style={styles.backdrop}>
        <ScrollView key={contentKey} contentContainerStyle={[
          styles.dialogScroll, presentation === 'sheet' && styles.sheetScroll, presentation === 'popover' && styles.popoverScroll,
          presentation === 'popover' && alignStart && styles.alignStart,
        ]} keyboardShouldPersistTaps="handled">
          <View accessibilityViewIsModal style={[
            styles.dialog, presentation === 'sheet' && styles.sheet, presentation === 'popover' && styles.popover,
          ]}>
            {titleIcon || closeIcon ? <View style={styles.sheetHeading}>
              {titleIcon}
              <Text ref={heading} accessibilityRole="header" style={[styles.dialogTitle, styles.sheetTitle]}>{title}</Text>
              {closeIcon && <InvestigationButton variant="paper" label={cancelLabel} iconOnly onPress={onDismiss}
                icon={<InvestigationIcon name="close" color={color.ink} />} />}
            </View> : <Text ref={heading} accessibilityRole="header" style={styles.dialogTitle}>{title}</Text>}
            {!closeIcon && dismissAtTop && dismiss}
            {children}
            {!closeIcon && !dismissAtTop && dismiss}
            {confirm && <InvestigationButton label={confirm.label} onPress={confirm.onPress}
              variant={confirm.destructive ? 'destructive' : 'primary'} />}
          </View>
        </ScrollView>
      </SafeAreaView>}
    </Modal>
  );
}

export function InvestigationErrorDialog({ title, message, dismissLabel, onDismiss }: {
  title: string; message: string; dismissLabel: string; onDismiss: () => void;
}) {
  return <InvestigationDialog visible title={title} cancelLabel={dismissLabel} onDismiss={onDismiss}
    titleIcon={<InvestigationIcon name="warning" color={color.destructive} />}>
    <Text accessibilityRole="alert" style={styles.dialogMessage}>{message}</Text>
  </InvestigationDialog>;
}

const styles = StyleSheet.create({
  dialogMessage: { color: color.ink, fontSize: text.body },
  button: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.sm,
    minHeight: size.touch, minWidth: size.touch, paddingHorizontal: space.lg, paddingVertical: space.sm,
    borderWidth: border.strong, borderColor: 'transparent', borderRadius: border.corner,
  },
  iconButton: { paddingHorizontal: space.sm },
  primary: { backgroundColor: color.accent },
  paper: { backgroundColor: color.paperLight, borderColor: color.muted },
  destructiveOutline: { backgroundColor: color.paperLight, borderColor: color.destructive },
  secondary: { backgroundColor: color.paper, borderColor: color.edge },
  outline: { backgroundColor: color.board, borderColor: color.folder },
  destructive: { backgroundColor: color.destructive },
  disabled: { backgroundColor: color.disabledPaper, borderColor: color.edge },
  pressed: { opacity: 0.83 },
  focused: { borderColor: color.focusOnDark },
  buttonLabel: { flexShrink: 1, fontSize: text.body, fontWeight: '700', textAlign: 'center' },
  lightText: { color: color.light },
  darkText: { color: color.ink },
  field: { gap: space.xs },
  fieldLabel: { color: color.ink, fontSize: text.small, fontWeight: '700' },
  input: {
    minHeight: size.touch, borderWidth: border.strong, borderRadius: border.corner,
    padding: space.md, borderColor: color.edge, color: color.ink, backgroundColor: color.light, fontSize: text.body,
  },
  inputFocus: { borderColor: color.focus },
  paperFocus: { borderColor: color.focus, outlineColor: color.focus, outlineStyle: 'solid', outlineWidth: 2 },
  codeCells: { flexDirection: 'row', gap: space.xs },
  codeCell: { flex: 1, minHeight: size.touch, alignItems: 'center', justifyContent: 'center',
    borderWidth: border.strong, borderColor: color.muted, backgroundColor: color.paperLight },
  codeDigit: { color: color.accent, fontWeight: '800', fontVariant: ['tabular-nums'], fontSize: text.subtitle },
  codeOverlay: { ...StyleSheet.absoluteFill, color: 'transparent', backgroundColor: 'transparent', outlineColor: color.focus, fontSize: text.body },
  code: { fontSize: text.title, letterSpacing: 4, fontVariant: ['tabular-nums'], textAlign: 'center' },
  errorBorder: { borderColor: color.destructive },
  errorText: { color: color.destructive, fontSize: text.small },
  toggle: {
    flexDirection: 'row', alignItems: 'center', minHeight: size.touch, padding: space.sm, gap: space.sm,
    borderWidth: border.strong, borderColor: color.edge, backgroundColor: color.light,
  },
  toggleActive: { backgroundColor: color.selected },
  indicator: {
    minWidth: 24, minHeight: 24, borderWidth: border.line, borderColor: color.edge, textAlign: 'center',
    color: color.ink, fontSize: text.body, fontWeight: '700',
  },
  indicatorActive: { color: color.light, backgroundColor: color.active },
  radio: { borderRadius: 16 },
  switch: { borderRadius: 16, paddingHorizontal: space.xs },
  paperToggle: { backgroundColor: color.paperLight, borderColor: color.muted },
  toggleContent: { flex: 1 },
  toggleLabel: { color: color.ink, fontSize: text.body },
  toggleStatus: { color: color.secondary, fontSize: text.small },
  positive: { color: color.active, fontWeight: '700' },
  sheetHeading: { flexDirection: 'row', alignItems: 'center', gap: space.sm, borderBottomWidth: border.line,
    borderColor: color.muted, paddingBottom: space.md },
  sheetTitle: { flex: 1, textTransform: 'uppercase' },
  backdrop: { flex: 1, backgroundColor: '#161410C9' },
  dialogScroll: { flexGrow: 1, justifyContent: 'center', alignItems: 'center', padding: space.lg },
  dialog: {
    width: '100%', maxWidth: 480, gap: space.md, padding: space.lg, borderWidth: border.strong,
    borderColor: color.folder, backgroundColor: color.paper, ...theme.shadow,
  },
  sheetScroll: { justifyContent: 'flex-end', padding: 0, paddingTop: space.lg },
  sheet: { maxWidth: 560, borderTopWidth: 5 },
  popoverScroll: { justifyContent: 'flex-start', alignItems: 'flex-end', paddingTop: size.gameHeader + space.lg },
  popover: { maxWidth: 420 },
  menuBackdrop: { flex: 1, alignItems: 'flex-end', paddingTop: size.gameHeader + space.lg, paddingHorizontal: space.lg },
  alignStart: { alignItems: 'flex-start' },
  menu: {
    padding: space.xs, borderWidth: border.line, borderColor: color.folder,
    borderRadius: border.corner, backgroundColor: color.board, ...theme.shadow,
  },
  dialogTitle: { color: color.ink, fontSize: text.title, fontWeight: '700' },
});
