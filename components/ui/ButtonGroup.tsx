import React from "react";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { AppColors } from "@/constants/theme";

type ButtonGroupOption<T> = {
  label: string;
  value: T;
};

type ButtonGroupProps<T> = {
  options: ButtonGroupOption<T>[];
  value: T | null;
  onChange: (value: T) => void;
};

export default function ButtonGroup<T>({
  options,
  value,
  onChange,
}: ButtonGroupProps<T>) {
  return (
    <View style={styles.container}>
      {/* <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.scrollView}
      > */}
      <View style={styles.buttonContainer}>
        {options.map((option) => (
          <TouchableOpacity
            key={String(option.value)}
            accessibilityRole="button"
            accessibilityLabel={option.label}
            accessibilityState={{ selected: value === option.value }}
            style={[
              styles.button,
              value === option.value
                ? styles.buttonSelected
                : styles.buttonUnselected,
            ]}
            onPress={() => onChange(option.value)}
          >
            <Text
              style={[
                styles.buttonText,
                value === option.value
                  ? styles.buttonTextSelected
                  : styles.buttonTextUnselected,
              ]}
            >
              {option.label}
            </Text>
          </TouchableOpacity>
        ))}
      </View>
      {/* </ScrollView> */}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginVertical: 10,
  },
  buttonContainer: {
    gap: 10,
  },
  button: {
    paddingHorizontal: 18,
    paddingVertical: 17,
    borderRadius: 15,
    borderWidth: 1,
  },
  buttonSelected: {
    backgroundColor: AppColors.accentSoft,
    borderColor: AppColors.accent,
  },
  buttonUnselected: {
    backgroundColor: AppColors.surface,
    borderColor: AppColors.border,
  },
  buttonText: {
    fontSize: 15,
    textAlign: "left",
    fontWeight: "600",
  },
  buttonTextSelected: {
    color: AppColors.accent,
  },
  buttonTextUnselected: {
    color: AppColors.muted,
  },
});
