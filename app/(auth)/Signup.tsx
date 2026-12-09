import Button from "@/components/ui/Button";
import AspyrLogo from "@/components/ui/AspyrLogo";
import PasswordInput from "@/components/ui/PasswordInput";
import { AppColors } from "@/constants/theme";
import { signUp } from "@/lib/auth";
import { useRouter } from "expo-router";
import React, { useState } from "react";
import {
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableWithoutFeedback,
  View,
} from "react-native";
import { ErrorComponent, ErrorType, handleError } from "../../lib/auth.util";

export default function SignupScreen() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const [error, setError] = useState<ErrorType | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const router = useRouter();

  const handleSignUp = async () => {
    if (isSubmitting) return;

    if (password !== confirmPassword) {
      setError(
        handleError({
          error: "sign up error",
          message: "Passwords do not match.",
        }),
      );
      return;
    }

    setError(null);
    setIsSubmitting(true);
    try {
      await signUp(email, password);
      router.replace("/(onboarding)/Onboarding");
    } catch (error) {
      setError(
        handleError({
          error: "sign up error",
          message:
            error instanceof Error
              ? error.message
              : "Unable to create your account. Please try again.",
        }),
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === "ios" ? "padding" : "height"}
      style={styles.container}
    >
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
            <Text style={styles.title}>Start with one small step.</Text>
            <Text style={styles.subtitle}>
              Create your account and build a rhythm that works for you.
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
              placeholder="Create a password"
              placeholderTextColor={AppColors.subtle}
              textContentType="newPassword"
            />

            <Text style={styles.fieldLabel}>Confirm password</Text>
            <PasswordInput
              style={styles.input}
              value={confirmPassword}
              onChangeText={setConfirmPassword}
              placeholder="Enter your password again"
              placeholderTextColor={AppColors.subtle}
              textContentType="newPassword"
              onSubmitEditing={() => void handleSignUp()}
            />

            {error && <ErrorComponent label={error.message} />}

            <Button
              label={isSubmitting ? "Creating account..." : "Create account"}
              type="primary"
              onPress={() => void handleSignUp()}
              disabled={isSubmitting}
            />

            <Button
              label="Back to log in"
              type="secondary"
              onPress={() =>
                router.replace({
                  pathname: "/(auth)/Login",
                  params: { shouldShowIntro: "false" },
                })
              }
            />
          </View>

          <Text style={styles.footer}>
            By creating an account you agree to Aspyr Terms &amp; Privacy Policy
          </Text>
        </ScrollView>
      </TouchableWithoutFeedback>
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
    marginBottom: 36,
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
    marginBottom: 20,
  },
  title: {
    color: AppColors.text,
    fontSize: 29,
    fontWeight: "700",
    letterSpacing: -0.5,
  },
  subtitle: {
    color: AppColors.muted,
    fontSize: 14,
    lineHeight: 20,
    marginTop: 8,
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
  footer: {
    marginTop: 25,
    fontSize: 11,
    lineHeight: 17,
    color: AppColors.subtle,
    textAlign: "center",
  },
});
