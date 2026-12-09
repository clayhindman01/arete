import Button from "@/components/ui/Button";
import AspyrLogo from "@/components/ui/AspyrLogo";
import PulseText from "@/components/ui/PulseText";
import PasswordInput from "@/components/ui/PasswordInput";
import { AppColors } from "@/constants/theme";
import { signIn } from "@/lib/auth";
import { useLocalSearchParams, useRouter } from "expo-router";
import React, { useState } from "react";
import {
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  TouchableWithoutFeedback,
  View,
} from "react-native";
import { ErrorComponent, ErrorType, handleError } from "../../lib/auth.util";

export default function LoginScreen() {
  const { shouldShowIntro } = useLocalSearchParams<{
    shouldShowIntro: string;
  }>();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<ErrorType | null>(null);
  const [showIntro, setShowIntro] = useState<string>(
    shouldShowIntro === undefined ? "true" : shouldShowIntro,
  );

  const router = useRouter();

  const logIn = () => {
    signIn(email, password)
      .then(() => {
        router.replace({
          pathname: "/(tabs)",
          params: {
            shouldShowIntro: "false",
          },
        });
      })
      .catch((error) => {
        setError(
          handleError({
            error: error.error,
            message: error.message,
          }),
        );
      });
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === "ios" ? "padding" : "height"}
      style={styles.container}
    >
      {showIntro === "true" ? (
        <PulseText onAnimationComplete={() => setShowIntro("false")} />
      ) : (
        <TouchableWithoutFeedback onPress={Keyboard.dismiss}>
          <ScrollView
            contentContainerStyle={styles.inner}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            <View style={styles.brandRow}>
              <AspyrLogo size={46} />
              <View>
                <Text style={styles.brandName}>ASPYR</Text>
                <Text style={styles.brandTagline}>GROW AT YOUR OWN PACE</Text>
              </View>
            </View>

            <View style={styles.heading}>
              <Text style={styles.title}>Welcome back</Text>
              <Text style={styles.subtitle}>
                Pick up where you left off.
              </Text>
            </View>

            <View style={styles.form}>
              <Text style={styles.fieldLabel}>Email</Text>
              <TextInput
                style={styles.input}
                value={email}
                onChangeText={setEmail}
                placeholder="you@example.com"
                placeholderTextColor={AppColors.subtle}
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
                textContentType="emailAddress"
              />

              <Text style={styles.fieldLabel}>Password</Text>
              <PasswordInput
                style={styles.input}
                value={password}
                onChangeText={setPassword}
                placeholder="Enter your password"
                placeholderTextColor={AppColors.subtle}
                textContentType="password"
                onSubmitEditing={logIn}
              />

              <TouchableOpacity
                style={styles.forgotPassword}
                accessibilityRole="link"
                onPress={() => router.navigate("/(auth)/ResetPassword")}
              >
                <Text style={styles.forgotPasswordText}>
                  Forgot your password?
                </Text>
              </TouchableOpacity>

              {error && <ErrorComponent label={error.message} />}

              <Button type="primary" onPress={logIn} label="Log In" />
              <View style={styles.dividerRow}>
                <View style={styles.line} />
                <Text style={styles.dividerText}>or</Text>
                <View style={styles.line} />
              </View>

              <Button
                label="Create an account"
                type="secondary"
                onPress={() => router.navigate("/(auth)/Signup")}
              />
            </View>

            <Text style={styles.footer}>
              By continuing you agree to Aspyr Terms &amp; Privacy Policy
            </Text>
          </ScrollView>
        </TouchableWithoutFeedback>
      )}
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: AppColors.background,
  },
  inner: {
    flexGrow: 1,
    justifyContent: "center",
    paddingHorizontal: 24,
    paddingVertical: 36,
    width: "100%",
    maxWidth: 520,
    alignSelf: "center",
  },
  brandRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginBottom: 42,
  },
  brandName: {
    color: AppColors.text,
    fontSize: 15,
    fontWeight: "800",
    letterSpacing: 2.5,
  },
  brandTagline: {
    color: AppColors.subtle,
    fontSize: 9,
    fontWeight: "700",
    letterSpacing: 1.1,
    marginTop: 4,
  },
  heading: {
    marginBottom: 25,
  },
  title: {
    color: AppColors.text,
    fontSize: 31,
    fontWeight: "700",
    letterSpacing: -0.5,
  },
  subtitle: {
    color: AppColors.muted,
    fontSize: 15,
    marginTop: 7,
  },
  form: {
    gap: 10,
  },
  fieldLabel: {
    color: AppColors.muted,
    fontSize: 13,
    fontWeight: "600",
    marginTop: 5,
  },
  input: {
    backgroundColor: AppColors.surface,
    borderWidth: 1,
    borderColor: AppColors.border,
    borderRadius: 15,
    paddingHorizontal: 16,
    paddingVertical: 15,
    color: AppColors.text,
    fontSize: 15,
    marginBottom: 5,
  },
  forgotPassword: {
    alignSelf: "flex-end",
    paddingVertical: 7,
    marginBottom: 6,
  },
  forgotPasswordText: {
    color: AppColors.accent,
    fontSize: 13,
    fontWeight: "600",
  },
  dividerRow: {
    flexDirection: "row",
    alignItems: "center",
    marginVertical: 6,
  },
  line: {
    flex: 1,
    height: 1,
    backgroundColor: AppColors.border,
  },
  dividerText: {
    color: AppColors.subtle,
    marginHorizontal: 12,
    fontSize: 12,
  },
  footer: {
    marginTop: 27,
    fontSize: 11,
    lineHeight: 17,
    color: AppColors.subtle,
    textAlign: "center",
  },
});
