import React from "react";
import { StyleSheet, Text, TextInput, View } from "react-native";
import { AppColors } from "@/constants/theme";

type TextFieldProps = {
  placeholder: string;
  value: string;
  onChangeText: (text: string) => void;
  error?: string;
  keyboardType?: "default" | "email-address" | "numeric" | "phone-pad";
};

export default function TextField({
  placeholder,
  value,
  onChangeText,
  error,
  keyboardType = "default",
}: TextFieldProps) {
  return (
    <View style={styles.container}>
      <TextInput
        style={[styles.input, error ? styles.inputError : null]}
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={AppColors.subtle}
        multiline={true}
        numberOfLines={7}
        keyboardType={keyboardType}
      />
      {error && <Text style={styles.errorText}>{error}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginVertical: 8,
  },
  input: {
    borderWidth: 1,
    borderColor: AppColors.border,
    borderRadius: 14,
    backgroundColor: AppColors.surface,
    paddingHorizontal: 14,
    paddingVertical: 13,
    color: AppColors.text,
    fontSize: 16,
  },
  inputError: {
    borderColor: AppColors.danger,
  },
  errorText: {
    color: AppColors.danger,
    fontSize: 12,
    marginTop: 4,
  },
});
