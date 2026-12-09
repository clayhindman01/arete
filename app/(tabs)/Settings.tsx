import { AppColors } from "@/constants/theme";
import { deleteAccount, signOut } from "@/lib/auth";
import { useProfile } from "@/lib/ProfileContext";
import {
  initializeRevenueCat,
  openCustomerCenter,
  syncRevenueCatUser,
} from "@/lib/revenuecat";
import MaterialCommunityIcons from "@expo/vector-icons/MaterialCommunityIcons";
import { useRouter } from "expo-router";
import { Alert, ScrollView, Text, TouchableOpacity, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

export default function Settings() {
  const router = useRouter();
  const { user } = useProfile();

  const handleSignOutPress = () => {
    signOut()
      .then(() => {
        router.replace({
          pathname: "/(auth)/Login",
          params: { shouldShowIntro: "false" },
        });
      })
      .catch((error) => {
        console.error("Failed to sign out", error);
        Alert.alert("Unable to sign out", "Please try again.");
      });
  };

  const handleDeleteAccountPress = () => {
    Alert.alert(
      "Delete your account?",
      "This action is permanent and will remove your account and saved data.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: async () => {
            try {
              await deleteAccount();
              router.replace({
                pathname: "/(auth)/Login",
                params: { shouldShowIntro: "false" },
              });
            } catch (error) {
              console.error("Failed to delete account:", error);
              Alert.alert(
                "Unable to delete account",
                "Please try again in a few moments.",
              );
            }
          },
        },
      ],
    );
  };

  const handleManageSubscriptionPress = async () => {
    if (!user?.id) {
      Alert.alert(
        "Not signed in",
        "Please sign in again before managing your subscription.",
      );
      return;
    }

    try {
      await initializeRevenueCat(user.id);
      await syncRevenueCatUser(user.id);
      await openCustomerCenter();
    } catch (error) {
      console.error("Failed to open Customer Center:", error);
      Alert.alert(
        "Unable to open subscription management",
        "Please try again in a few moments.",
      );
    }
  };

  return (
    <SafeAreaView style={styles.page}>
      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => router.back()}
          accessibilityRole="button"
          accessibilityLabel="Go back"
          style={styles.backButton}
          hitSlop={8}
        >
          <MaterialCommunityIcons
            name="arrow-left"
            size={22}
            color={AppColors.text}
          />
        </TouchableOpacity>
        <Text style={styles.title}>Settings</Text>
        <View style={styles.headerSpacer} />
      </View>

      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <Text style={styles.sectionLabel}>PREFERENCES</Text>
        <SettingsButton
          label="Notifications"
          description="Manage check-in, evening, and weekly reminders"
          onPress={() => router.push("/(tabs)/Notifications")}
        />

        <Text style={[styles.sectionLabel, styles.accountLabel]}>ACCOUNT</Text>
        <SettingsButton
          label="Manage Subscription"
          onPress={handleManageSubscriptionPress}
        />
        <SettingsButton
          label="Manage Goal and Plan"
          onPress={() => router.push("/plan")}
        />
        <SettingsButton label="Sign Out" onPress={handleSignOutPress} />
        <SettingsButton
          severity="critical"
          label="Delete Account"
          onPress={handleDeleteAccountPress}
        />
      </ScrollView>
    </SafeAreaView>
  );
}

function SettingsButton({
  label,
  description,
  onPress,
  severity = "normal",
}: {
  label: string;
  description?: string;
  onPress: () => void;
  severity?: "normal" | "critical";
}) {
  const icon =
    label === "Notifications"
      ? "bell-outline"
      : label === "Manage Subscription"
        ? "credit-card-outline"
        : label === "Manage Goal and Plan"
          ? "target"
          : label === "Sign Out"
            ? "logout"
            : "delete-outline";

  return (
    <View style={styles.buttonContainer}>
      <TouchableOpacity
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={
          description ? `${label}. ${description}` : label
        }
        style={[
          styles.settingButton,
          severity === "critical" && styles.settingButtonCritical,
        ]}
      >
        <View
          style={[
            styles.settingIcon,
            severity === "critical" && styles.settingIconCritical,
          ]}
        >
          <MaterialCommunityIcons
            name={icon}
            size={19}
            color={severity === "critical" ? AppColors.danger : AppColors.accent}
          />
        </View>
        <View style={styles.buttonCopy}>
          <Text
            style={[
              styles.settingButtonText,
              severity === "critical" && styles.settingButtonCriticalText,
            ]}
          >
            {label}
          </Text>
          {description ? (
            <Text style={styles.settingDescription}>{description}</Text>
          ) : null}
        </View>
        <MaterialCommunityIcons
          name="chevron-right"
          size={20}
          color={AppColors.subtle}
        />
      </TouchableOpacity>
    </View>
  );
}

const styles = {
  page: {
    flex: 1,
    backgroundColor: AppColors.background,
  },
  header: {
    minHeight: 58,
    flexDirection: "row" as const,
    alignItems: "center" as const,
    paddingHorizontal: 16,
    borderBottomWidth: 1,
    borderBottomColor: AppColors.border,
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: 13,
    alignItems: "center" as const,
    justifyContent: "center" as const,
  },
  title: {
    flex: 1,
    color: AppColors.text,
    fontSize: 17,
    fontWeight: "700" as const,
    textAlign: "center" as const,
  },
  headerSpacer: {
    width: 40,
  },
  content: {
    paddingHorizontal: 10,
    paddingTop: 18,
    paddingBottom: 30,
  },
  sectionLabel: {
    color: AppColors.subtle,
    fontSize: 10,
    fontWeight: "700" as const,
    letterSpacing: 1.4,
    paddingHorizontal: 8,
    marginBottom: 7,
  },
  accountLabel: {
    marginTop: 21,
  },
  buttonContainer: {
    paddingHorizontal: 5,
    paddingVertical: 5,
  },
  settingButton: {
    backgroundColor: AppColors.surfaceRaised,
    width: "100%" as const,
    minHeight: 62,
    paddingHorizontal: 13,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: AppColors.border,
    borderRadius: 17,
    flexDirection: "row" as const,
    alignItems: "center" as const,
    gap: 12,
  },
  settingButtonCritical: {
    backgroundColor: "#271B1A",
    borderColor: "#51312E",
  },
  settingIcon: {
    width: 36,
    height: 36,
    borderRadius: 12,
    backgroundColor: AppColors.accentSoft,
    alignItems: "center" as const,
    justifyContent: "center" as const,
  },
  settingIconCritical: {
    backgroundColor: "#3A2421",
  },
  buttonCopy: {
    flex: 1,
    gap: 3,
  },
  settingButtonText: {
    color: AppColors.text,
    fontSize: 15,
    fontWeight: "600" as const,
  },
  settingDescription: {
    color: AppColors.muted,
    fontSize: 12,
    lineHeight: 17,
  },
  settingButtonCriticalText: {
    color: AppColors.danger,
  },
};
