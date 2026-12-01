import { Pressable, StyleSheet, Text, View } from 'react-native';
import { investigation } from '../investigation/theme';
import { customRoomTranslations } from '../../i18n/customRoomTranslations';
import { useLanguage } from '../../i18n/LanguageContext';

export function SettingCounter({ label, value, min, max, disabled, onChange }: {
  label: string; value: number; min: number; max: number; disabled: boolean;
  onChange: (value: number) => void;
}) {
  const { language } = useLanguage();
  const text = customRoomTranslations[language];
  return (
    <View style={styles.counter}>
      {([-1, 0, 1] as const).map(step => {
        if (step === 0) return <Text key={step} style={styles.counterValue}>{value}</Text>;
        const unavailable = disabled || (step < 0 ? value <= min : value >= max);
        return (
          <Pressable
            key={step}
            accessibilityRole="button"
            accessibilityLabel={`${step < 0 ? text.decrease : text.increase} · ${label}`}
            accessibilityState={{ disabled: unavailable }}
            disabled={unavailable}
            onPress={() => onChange(value + step)}
            style={[styles.counterButton, unavailable && styles.disabled]}
          >
            <Text style={styles.counterSymbol}>{step < 0 ? '−' : '+'}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function SettingOptions<T extends string | number>({ values, selected, label, onSelect, disabled, context }: {
  values: readonly T[]; selected: T; label: (value: T) => string;
  onSelect: (value: T) => void; disabled: boolean; context?: string;
}) {
  return (
    <View style={styles.options}>
      {values.map(value => (
        <Pressable
          key={value}
          accessibilityRole="button"
          accessibilityLabel={context ? `${context} · ${label(value)}` : label(value)}
          accessibilityState={{ selected: selected === value, disabled }}
          disabled={disabled}
          onPress={() => onSelect(value)}
          style={[styles.option, selected === value && styles.selectedOption, disabled && styles.disabled]}
        >
          <Text style={[styles.optionText, selected === value && styles.selectedText]}>{label(value)}</Text>
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  counter: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    backgroundColor: investigation.color.paper, borderRadius: 14, padding: 10,
  },
  counterButton: {
    backgroundColor: investigation.color.light, width: 48, height: 48, borderRadius: 10,
    justifyContent: 'center', alignItems: 'center',
  },
  counterSymbol: { color: investigation.color.accent, fontSize: 28 },
  counterValue: { color: investigation.color.ink, fontSize: 26, fontWeight: 'bold' },
  options: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  option: {
    flexGrow: 1, minWidth: 64, paddingVertical: 14, paddingHorizontal: 4, backgroundColor: investigation.color.paper,
    borderRadius: 12, borderWidth: 1, borderColor: investigation.color.edge, alignItems: 'center',
    justifyContent: 'center', minHeight: 48,
  },
  selectedOption: { borderColor: investigation.color.accent, backgroundColor: investigation.color.accent },
  optionText: { color: investigation.color.muted, fontWeight: '600', textAlign: 'center' },
  selectedText: { color: investigation.color.light },
  disabled: { opacity: 0.45 },
});
