import { ReactNode } from "react";
import { StyleSheet, Text, TouchableOpacity } from "react-native";
import { AppColors } from "@/constants/theme";

type ButtonProps = {
  label: string;
  type: "primary" | "secondary";
  children?: ReactNode;
  onPress?: () => void;
  disabled?: boolean;
};

export default function Button({
  label,
  type,
  children,
  onPress = () => null,
  disabled = false,
}: ButtonProps) {
  const handlePress = () => {
    if (disabled) return;
    onPress && onPress();
  };

  return (
    <TouchableOpacity
      style={
        disabled
          ? styles.disabledButton
          : type === "primary"
            ? styles.primaryButton
            : styles.secondaryButton
      }
      onPress={handlePress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
    >
      <Text
        style={
          disabled
            ? styles.disabledButtonText
            : type === "primary"
              ? styles.primaryButtonText
              : styles.secondaryButtonText
        }
      >
        {label}
      </Text>
      {children}
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  primaryButton: {
    backgroundColor: AppColors.accent,
    paddingHorizontal: 20,
    paddingVertical: 15,
    borderRadius: 15,
    alignItems: "center",
  },
  primaryButtonText: {
    color: AppColors.accentText,
    fontSize: 15,
    fontWeight: "700",
  },
  secondaryButton: {
    borderWidth: 1,
    borderColor: AppColors.border,
    backgroundColor: AppColors.surfaceRaised,
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderRadius: 15,
    alignItems: "center",
  },
  secondaryButtonText: {
    color: AppColors.text,
    fontSize: 15,
    fontWeight: "600",
  },
  disabledButton: {
    backgroundColor: AppColors.surfaceSoft,
    paddingHorizontal: 20,
    paddingVertical: 15,
    borderRadius: 15,
    alignItems: "center",
  },
  disabledButtonText: {
    color: AppColors.subtle,
    fontSize: 15,
    fontWeight: "600",
  },
});
