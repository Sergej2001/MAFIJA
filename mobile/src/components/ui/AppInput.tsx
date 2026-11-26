import {
  View,
  Text,
  TextInput,
  TextInputProps,
  StyleSheet,
} from 'react-native';

import { Colors } from '../../constants/colors';

type AppInputProps = TextInputProps & {
  label: string;
  error?: string;
};

export function AppInput({
  label,
  error,
  style,
  ...props
}: AppInputProps) {
  return (
    <View style={styles.container}>
      <Text style={styles.label}>{label}</Text>

      <TextInput
        {...props}
        placeholderTextColor={Colors.textSecondary}
        style={[
          styles.input,
          style,
          error && styles.inputError,
        ]}
      />

      {error && (
        <Text style={styles.error}>{error}</Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 8,
  },

  label: {
    color: Colors.textSecondary,
    fontSize: 15,
    fontWeight: '600',
  },

  input: {
    backgroundColor: Colors.surface,
    color: Colors.text,
    fontSize: 17,
    paddingHorizontal: 16,
    paddingVertical: 16,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.border,
  },

  inputError: {
    borderColor: Colors.error,
  },

  error: {
    color: Colors.error,
    fontSize: 13,
  },
});