import { AppColors } from "@/constants/theme";
import { Ionicons } from "@expo/vector-icons";
import React, { useState } from "react";
import {
  StyleProp,
  StyleSheet,
  TextInput,
  TextInputProps,
  TextStyle,
  TouchableOpacity,
  View,
} from "react-native";

type PasswordInputProps = TextInputProps & {
  style?: StyleProp<TextStyle>;
};

export default function PasswordInput({
  style,
  ...props
}: PasswordInputProps) {
  const [isVisible, setIsVisible] = useState(false);

  return (
    <View style={styles.container}>
      <TextInput
        {...props}
        style={[style, styles.inputWithButton]}
        secureTextEntry={!isVisible}
        textContentType={props.textContentType ?? "password"}
      />
      <TouchableOpacity
        style={styles.toggle}
        onPress={() => setIsVisible((visible) => !visible)}
        accessibilityRole="button"
        accessibilityLabel={isVisible ? "Hide password" : "Show password"}
        accessibilityHint={
          isVisible ? "Masks the password" : "Displays the password"
        }
        hitSlop={8}
      >
        <Ionicons
          name={isVisible ? "eye-off-outline" : "eye-outline"}
          size={21}
          color={AppColors.muted}
        />
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: "relative",
  },
  inputWithButton: {
    paddingRight: 52,
  },
  toggle: {
    position: "absolute",
    right: 4,
    top: 1,
    bottom: 6,
    width: 44,
    alignItems: "center",
    justifyContent: "center",
  },
});
