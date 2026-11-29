import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Colors } from '../../constants/colors';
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
    backgroundColor: Colors.surface, borderRadius: 14, padding: 10,
  },
  counterButton: {
    backgroundColor: Colors.surfaceLight, width: 48, height: 48, borderRadius: 10,
    justifyContent: 'center', alignItems: 'center',
  },
  counterSymbol: { color: Colors.gold, fontSize: 28 },
  counterValue: { color: Colors.text, fontSize: 26, fontWeight: 'bold' },
  options: { flexDirection: 'row', gap: 10 },
  option: {
    flex: 1, paddingVertical: 14, paddingHorizontal: 4, backgroundColor: Colors.surface,
    borderRadius: 12, borderWidth: 1, borderColor: Colors.border, alignItems: 'center',
    justifyContent: 'center', minHeight: 48,
  },
  selectedOption: { borderColor: Colors.gold, backgroundColor: Colors.surfaceLight },
  optionText: { color: Colors.textSecondary, fontWeight: '600', textAlign: 'center' },
  selectedText: { color: Colors.gold },
  disabled: { opacity: 0.45 },
});
