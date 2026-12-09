import { AppColors } from "@/constants/theme";
import { useProfile } from "@/lib/ProfileContext";
import {
  getReminderPreferences,
  isValidReminderTime,
  markReminderPromptShown,
  ReminderPreferences,
  saveReminderPreferences,
} from "@/lib/scheduleNotifications";
import { registerForNotifications } from "@/lib/notifications";
import MaterialCommunityIcons from "@expo/vector-icons/MaterialCommunityIcons";
import { useRouter } from "expo-router";
import * as Notifications from "expo-notifications";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  AppState,
  Linking,
  Platform,
  ScrollView,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

export default function NotificationsScreen() {
  const router = useRouter();
  const { user } = useProfile();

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
        <Text style={styles.title}>Notifications</Text>
        <View style={styles.headerSpacer} />
      </View>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <Text style={styles.intro}>
          Choose which reminders you receive and when they arrive.
        </Text>
        {user?.id ? (
          <NotificationSettings userId={user.id} />
        ) : (
          <Text style={styles.errorText}>
            Sign in again to manage your notification preferences.
          </Text>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

function NotificationSettings({ userId }: { userId: string }) {
  const [preferences, setPreferences] = useState<ReminderPreferences | null>(
    null,
  );
  const preferencesRef = useRef<ReminderPreferences | null>(null);
  const saveQueue = useRef<Promise<void>>(Promise.resolve());
  const [times, setTimes] = useState({ morning: "", evening: "" });
  const [permission, setPermission] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [retryCount, setRetryCount] = useState(0);

  useEffect(() => {
    let active = true;
    setIsLoading(true);
    setLoadError(false);
    const getPermission = () =>
      Platform.OS === "web"
        ? Promise.resolve({ status: "unavailable" })
        : Notifications.getPermissionsAsync();
    Promise.all([getReminderPreferences(userId), getPermission()])
      .then(([saved, status]) => {
        if (!active) return;
        preferencesRef.current = saved;
        setPreferences(saved);
        setTimes({
          morning: saved.morning.time,
          evening: saved.evening.time,
        });
        setPermission(status.status);
      })
      .catch((error) => {
        if (!active) return;
        console.error("Could not load notification settings", error);
        setLoadError(true);
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") {
        void getPermission()
          .then((status) => {
            if (active) setPermission(status.status);
          })
          .catch((error) =>
            console.error("Could not check notification permission", error),
          );
      }
    });
    return () => {
      active = false;
      subscription.remove();
    };
  }, [userId, retryCount]);

  const save = (
    update: (current: ReminderPreferences) => ReminderPreferences,
  ) => {
    const operation = saveQueue.current.then(async () => {
      if (!preferencesRef.current) return;
      const next = update(preferencesRef.current);
      await saveReminderPreferences(userId, next);
      preferencesRef.current = next;
      setPreferences(next);
    });
    saveQueue.current = operation.catch((error) => {
      console.error("Could not save notification settings", error);
      Alert.alert("Unable to save reminder settings", "Please try again.");
    });
    return saveQueue.current;
  };

  const setEnabled = async (enabled: boolean) => {
    if (!preferences) return;
    try {
      await markReminderPromptShown(userId);
      if (enabled) {
        const granted = await registerForNotifications();
        const status = await Notifications.getPermissionsAsync();
        setPermission(status.status);
        if (!granted) {
          Alert.alert(
            "Notifications are off",
            "Allow notifications in your device settings to receive reminders.",
            [
              { text: "Not now", style: "cancel" },
              {
                text: "Open settings",
                onPress: () => {
                  void Linking.openSettings().catch((error) =>
                    console.error("Unable to open settings", error),
                  );
                },
              },
            ],
          );
          return;
        }
      }
      await save((current) => ({ ...current, enabled }));
    } catch (error) {
      console.error("Could not update notification permission", error);
      Alert.alert("Unable to update reminders", "Please try again.");
    }
  };

  const saveTime = (kind: "morning" | "evening") => {
    if (!preferences) return;
    if (!isValidReminderTime(times[kind])) {
      Alert.alert("Invalid time", "Enter a time in 24-hour HH:MM format.");
      setTimes((current) => ({ ...current, [kind]: preferences[kind].time }));
      return;
    }
    void save((current) => ({
      ...current,
      [kind]: { ...current[kind], time: times[kind] },
    }));
  };

  if (!preferences) {
    return (
      <View style={styles.loadState}>
        {isLoading ? (
          <>
            <ActivityIndicator color={AppColors.accent} />
            <Text style={styles.mutedText}>Loading notification settings...</Text>
          </>
        ) : (
          <>
            <Text style={styles.errorText}>
              {loadError
                ? "We couldn't load your notification settings."
                : "Notification settings are unavailable."}
            </Text>
            <TouchableOpacity
              onPress={() => setRetryCount((count) => count + 1)}
              accessibilityRole="button"
              style={styles.retryButton}
            >
              <Text style={styles.retryText}>Try again</Text>
            </TouchableOpacity>
          </>
        )}
      </View>
    );
  }

  return (
    <View style={styles.panel}>
      <Text style={styles.sectionTitle}>Reminders</Text>
      <View style={styles.switchRow}>
        <Text style={styles.rowLabel}>Enable reminders</Text>
        <Switch
          value={preferences.enabled}
          disabled={Platform.OS === "web"}
          trackColor={{ false: AppColors.border, true: AppColors.accent }}
          onValueChange={(value) => {
            void setEnabled(value);
          }}
        />
      </View>
      {Platform.OS === "web" && (
        <Text style={styles.mutedText}>
          Reminders are available in the mobile app.
        </Text>
      )}
      {preferences.enabled && permission !== "granted" && (
        <TouchableOpacity
          onPress={() => {
            void Linking.openSettings().catch((error) =>
              console.error("Unable to open settings", error),
            );
          }}
          accessibilityRole="button"
        >
          <Text style={styles.permissionWarning}>
            Notifications are disabled. Open device settings.
          </Text>
        </TouchableOpacity>
      )}
      {(["morning", "evening", "weekly"] as const).map((kind) => (
        <View key={kind} style={styles.reminderGroup}>
          <View style={styles.switchRow}>
            <Text style={styles.rowLabel}>
              {kind === "morning"
                ? "Morning check-in"
                : kind === "evening"
                  ? "Evening plan"
                  : "Weekly recap"}
            </Text>
            <Switch
              value={preferences[kind].enabled}
              disabled={!preferences.enabled}
              trackColor={{ false: AppColors.border, true: AppColors.accent }}
              onValueChange={(enabled) => {
                void save((current) => ({
                  ...current,
                  [kind]: { ...current[kind], enabled },
                }));
              }}
            />
          </View>
          {kind === "weekly" ? (
            <Text style={styles.mutedText}>Sunday at 9:00 AM</Text>
          ) : (
            <TextInput
              accessibilityLabel={`${kind} reminder time, 24-hour HH:MM`}
              value={times[kind]}
              onChangeText={(time) =>
                setTimes((current) => ({ ...current, [kind]: time }))
              }
              onBlur={() => saveTime(kind)}
              placeholder="HH:MM"
              placeholderTextColor={AppColors.subtle}
              editable={preferences.enabled && preferences[kind].enabled}
              style={styles.timeInput}
            />
          )}
        </View>
      ))}
      <Text style={styles.footnote}>
        Reminders are scheduled when you open the app and may stop if it stays
        closed.
      </Text>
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
    padding: 16,
    paddingBottom: 30,
  },
  intro: {
    color: AppColors.muted,
    fontSize: 14,
    lineHeight: 20,
    marginBottom: 10,
  },
  panel: {
    padding: 16,
    gap: 16,
    backgroundColor: AppColors.surfaceRaised,
    borderColor: AppColors.border,
    borderWidth: 1,
    borderRadius: 20,
  },
  sectionTitle: {
    color: AppColors.text,
    fontWeight: "700" as const,
    fontSize: 16,
  },
  switchRow: {
    flexDirection: "row" as const,
    justifyContent: "space-between" as const,
    alignItems: "center" as const,
    minHeight: 38,
  },
  rowLabel: {
    color: AppColors.text,
    fontSize: 14,
    fontWeight: "500" as const,
    flex: 1,
    marginRight: 12,
  },
  reminderGroup: {
    gap: 7,
    paddingTop: 11,
    borderTopWidth: 1,
    borderTopColor: AppColors.border,
  },
  mutedText: {
    color: AppColors.muted,
    fontSize: 12,
    lineHeight: 18,
  },
  permissionWarning: {
    color: AppColors.accent,
    fontSize: 13,
    lineHeight: 19,
  },
  timeInput: {
    color: AppColors.text,
    borderWidth: 1,
    borderColor: AppColors.border,
    backgroundColor: AppColors.surface,
    borderRadius: 12,
    padding: 10,
  },
  footnote: {
    color: AppColors.muted,
    fontSize: 12,
    lineHeight: 18,
    borderTopWidth: 1,
    borderTopColor: AppColors.border,
    paddingTop: 12,
  },
  loadState: {
    alignItems: "center" as const,
    justifyContent: "center" as const,
    minHeight: 150,
    gap: 12,
  },
  errorText: {
    color: AppColors.muted,
    fontSize: 14,
    lineHeight: 20,
    textAlign: "center" as const,
  },
  retryButton: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 12,
    backgroundColor: AppColors.surfaceRaised,
    borderWidth: 1,
    borderColor: AppColors.border,
  },
  retryText: {
    color: AppColors.text,
    fontWeight: "600" as const,
    fontSize: 14,
  },
};
