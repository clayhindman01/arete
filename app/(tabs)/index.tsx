import HabitsStreaksLayout from "@/components/HabitsStreaksLayout";
import { ThemedText } from "@/components/themed-text";
import DailyCheckInTile from "@/components/tiles/DailyCheckInTile";
import EverythingCompletedTile from "@/components/tiles/EverythingCompletedTile";
import TodaysPlan from "@/components/tiles/TodaysPlan";
import WeeklyReportTile from "@/components/tiles/WeeklyReportTile";
import WelcomeTile from "@/components/tiles/WelcomeTile";
import Button from "@/components/ui/Button";
import DatePlanRecap from "@/components/ui/DatePlanRecap";
import Header from "@/components/ui/Header";
import Loader from "@/components/ui/Loader";
import Modal from "@/components/ui/Modal";
import PulseText from "@/components/ui/PulseText";
import SlideUpMenu from "@/components/ui/SlideUpMenu";
import { trackEvent } from "@/lib/analytics";
import { getCurrentUser } from "@/lib/auth";
import {
  createOrUpdateLatentPlan,
  getActivePlan,
  getOrCreatePreCheckinDailyPlan,
  hasCompletedDailyCheckInToday,
} from "@/lib/db";
import { registerForNotifications } from "@/lib/notifications";
import { useProfile } from "@/lib/ProfileContext";
import {
  getReminderPreferences,
  isReminderResponse,
  markReminderPromptShown,
  reminderDestination,
  reconcileReminders,
  saveReminderPreferences,
  wasReminderPromptShown,
} from "@/lib/scheduleNotifications";
import { getCurrentDateWithTimezoneOffset } from "@/lib/utils";
import { Tasks } from "@/types/PlanGeneration";
import { AppColors } from "@/constants/theme";
import MaterialCommunityIcons from "@expo/vector-icons/MaterialCommunityIcons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Notifications from "expo-notifications";
import { useIsFocused } from "@react-navigation/native";
import {
  Redirect,
  useFocusEffect,
  useLocalSearchParams,
  useRouter,
} from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  Alert,
  AppState,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";

// Session-scoped flags to ensure modals only appear once per app session
let hasShownCheckinModalThisSession = false;
let hasShownWelcomeModalThisSession = false;
let hasShownWeeklyReportModalThisSession = false;

function getPreviousSundaySaturdayWindow(referenceDate = new Date()) {
  const today = new Date(referenceDate);
  today.setHours(0, 0, 0, 0);

  const currentSunday = new Date(today);
  currentSunday.setDate(today.getDate() - today.getDay());

  const weekStart = new Date(currentSunday);
  weekStart.setDate(currentSunday.getDate() - 7);

  const weekEnd = new Date(currentSunday);
  weekEnd.setDate(currentSunday.getDate() - 1);

  return {
    weekStart: weekStart.toISOString().slice(0, 10),
    weekEnd: weekEnd.toISOString().slice(0, 10),
  };
}

export default function Dashboard() {
  const insets = useSafeAreaInsets();
  const [todaysTasks, setTodaysTasks] = useState<Tasks[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [dailyCheckInComplete, setDailyCheckInComplete] =
    useState<boolean>(false);

  const [aiSummary, setAiSummary] = useState<string>("");
  const { shouldShowIntro, dailyCheckInCompleted } = useLocalSearchParams<{
    shouldShowIntro: string;
    dailyCheckInCompleted?: string;
  }>();
  const [completedTasks, setCompletedTasks] = useState<number>(0);
  const [latentPlan, setLatentPlan] = useState<any | null>(null);
  const [calendarRefreshKey, setCalendarRefreshKey] = useState(0);
  const [calendarStatusOverrides, setCalendarStatusOverrides] = useState<
    Record<string, string>
  >({});
  const [isMenuOpen, setIsMenuOpen] = useState<boolean>(false);
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [showCheckinModal, setShowCheckinModal] = useState(false);
  const [showWelcomeModal, setShowWelcomeModal] = useState(false);
  const [showWeeklyReportModal, setShowWeeklyReportModal] = useState(false);
  const [weeklyReportComplete, setWeeklyReportComplete] = useState(false);
  const [weeklyReportAvailable, setWeeklyReportAvailable] = useState(false);
  const [weeklyReportStorageKey, setWeeklyReportStorageKey] = useState<
    string | null
  >(null);
  const [isFirstDayFlag, setIsFirstDayFlag] = useState(false);
  const dailyPlanCompletionTrackedForDay = useRef<string | null>(null);
  const promptInProgress = useRef(false);
  const responseInProgress = useRef(false);
  const { user } = useProfile();
  const [reminderRefresh, setReminderRefresh] = useState(0);
  const [foregroundRefresh, setForegroundRefresh] = useState(0);
  const [reminderStateReady, setReminderStateReady] = useState(false);
  const [reminderStateUserId, setReminderStateUserId] = useState<string | null>(
    null,
  );
  const notificationResponse = Notifications.useLastNotificationResponse();
  const isFocused = useIsFocused();
  const router = useRouter();

  const showIntro = shouldShowIntro === undefined ? "true" : shouldShowIntro;

  const buildWeeklyRecapViewedKey = (
    userId: string,
    weekStart: string,
    weekEnd: string,
  ) => `weekly_recap_viewed:${userId}:${weekStart}:${weekEnd}`;

  const markWeeklyRecapViewed = useCallback(async () => {
    try {
      let storageKey = weeklyReportStorageKey;

      if (!storageKey) {
        const user = await getCurrentUser();
        if (!user?.id) {
          return;
        }
        const weekWindow = getPreviousSundaySaturdayWindow();
        storageKey = buildWeeklyRecapViewedKey(
          user.id,
          weekWindow.weekStart,
          weekWindow.weekEnd,
        );
        setWeeklyReportStorageKey(storageKey);
      }

      await AsyncStorage.setItem(storageKey, "true");
      setWeeklyReportComplete(true);
      hasShownWeeklyReportModalThisSession = true;
    } catch (error) {
      console.warn("Could not persist weekly recap viewed state", error);
      setWeeklyReportComplete(true);
      hasShownWeeklyReportModalThisSession = true;
    }
  }, [weeklyReportStorageKey]);

  const openWeeklyRecap = useCallback(async () => {
    await markWeeklyRecapViewed();
    setShowWeeklyReportModal(false);
    router.navigate("/modal");
  }, [markWeeklyRecapViewed, router]);

  const getWeeklyReportAvailability = useCallback(async () => {
    try {
      const user = await getCurrentUser();
      if (!user?.created_at) {
        setWeeklyReportAvailable(false);
        setWeeklyReportStorageKey(null);
        setWeeklyReportComplete(false);
        return;
      }

      const createdAt = new Date(user.created_at).getTime();
      const diffDays = (Date.now() - createdAt) / (1000 * 60 * 60 * 24);
      const available = diffDays >= 7;
      setWeeklyReportAvailable(available);

      const weekWindow = getPreviousSundaySaturdayWindow();
      const storageKey = buildWeeklyRecapViewedKey(
        user.id,
        weekWindow.weekStart,
        weekWindow.weekEnd,
      );
      setWeeklyReportStorageKey(storageKey);

      const hasViewedThisWeek =
        (await AsyncStorage.getItem(storageKey)) === "true";
      setWeeklyReportComplete(hasViewedThisWeek);

      if (
        available &&
        !hasViewedThisWeek &&
        !hasShownWeeklyReportModalThisSession
      ) {
        setShowWeeklyReportModal(true);
        hasShownWeeklyReportModalThisSession = true;
      }
    } catch (error) {
      console.warn("Could not determine weekly report availability", error);
      setWeeklyReportAvailable(false);
      setWeeklyReportStorageKey(null);
      setWeeklyReportComplete(false);
    }
  }, []);

  const deriveCalendarStatus = (tasks: Tasks[] | null | undefined) => {
    if (!tasks || tasks.length === 0) {
      return "none";
    }

    const completedCount = tasks.filter((task) => task.completed).length;

    if (completedCount === 0) {
      return "none";
    }

    if (completedCount === tasks.length) {
      return "complete";
    }

    return "partial";
  };

  const handleDatePress = (date: string) => {
    setSelectedDate(date);
    setIsMenuOpen(true);
  };

  const fetchActivePlan = async () => {
    try {
      const plan = await getActivePlan();
      await createOrUpdateLatentPlan(plan.plan_json).then(
        async (latentPlan) => {
          setLatentPlan(latentPlan);
          const todaysPlan = await getOrCreatePreCheckinDailyPlan(
            latentPlan?.weekly_task_pool ?? [],
          );
          const normalizedTasks: Tasks[] = (todaysPlan?.tasks ?? []).map(
            (task: any) => ({
              id: task.id,
              title: task.title ?? "",
              description: task.description ?? "",
              estimated_minutes: task.estimated_minutes ?? 0,
              one_word_description: task.one_word_description ?? "",
              completed: Boolean(task.completed),
              completed_at: task.completed_at,
            }),
          );

          setTodaysTasks(normalizedTasks);
          setAiSummary(todaysPlan?.aiSummary ?? "");
        },
      );
    } catch (error) {
      console.error("Error fetching active plan:", error);
      throw error;
    }
  };

  useEffect(() => {
    let calendarKey = `${new Date().toDateString()}:${new Date().getTimezoneOffset()}`;
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") {
        const now = new Date();
        calendarKey = `${now.toDateString()}:${now.getTimezoneOffset()}`;
        setForegroundRefresh((value) => value + 1);
      }
    });
    const timer = setInterval(() => {
      const now = new Date();
      const nextKey = `${now.toDateString()}:${now.getTimezoneOffset()}`;
      if (nextKey !== calendarKey) {
        calendarKey = nextKey;
        setForegroundRefresh((value) => value + 1);
      }
    }, 60_000);
    return () => {
      subscription.remove();
      clearInterval(timer);
    };
  }, []);

  useEffect(() => {
    if (dailyCheckInCompleted === "true") {
      setDailyCheckInComplete(true);
    }
  }, [dailyCheckInCompleted]);

  useFocusEffect(
    useCallback(() => {
      let active = true;

      const run = async () => {
        try {
          setIsLoading(true);
          setReminderStateReady(false);

          const completed = await hasCompletedDailyCheckInToday();
          if (!active) return;
          setDailyCheckInComplete(completed);

          await fetchActivePlan();
          if (!active) return;
          await getWeeklyReportAvailability();
          if (!active) return;
          const created = user?.created_at ? new Date(user.created_at) : null;
          const now = new Date();
          const sameDay = Boolean(
            created &&
            created.getUTCFullYear() === now.getUTCFullYear() &&
            created.getUTCMonth() === now.getUTCMonth() &&
            created.getUTCDate() === now.getUTCDate(),
          );
          setIsFirstDayFlag(sameDay);
          setReminderStateUserId(user?.id ?? null);
          setReminderStateReady(true);
          setIsLoading(false);

          if (!completed) {
            if (sameDay && showIntro === "false") {
              if (!hasShownWelcomeModalThisSession) {
                setShowWelcomeModal(true);
                hasShownWelcomeModalThisSession = true;
              }
            } else if (!sameDay) {
              if (!hasShownCheckinModalThisSession) {
                setShowCheckinModal(true);
                hasShownCheckinModalThisSession = true;
              }
            }
          }
        } catch (err) {
          console.error(err);
          setIsLoading(false);
        }
      };

      run();

      return () => {
        active = false;
        setReminderStateReady(false);
      };
    }, [
      showIntro,
      foregroundRefresh,
      getWeeklyReportAvailability,
      user?.id,
      user?.created_at,
    ]),
  );

  useEffect(() => {
    if (!user?.id || !reminderStateReady || reminderStateUserId !== user.id)
      return;
    let active = true;
    const userId = user.id;
    const run = async () => {
      const preferences = await getReminderPreferences(userId);
      if (!active) return;
      await reconcileReminders(userId, preferences, {
        checkInComplete: dailyCheckInComplete || isFirstDayFlag,
        hasUnfinishedTasks: todaysTasks.some((task) => !task.completed),
        weeklyAvailable: weeklyReportAvailable,
        weeklyViewed: weeklyReportComplete,
      });
    };
    void run().catch((error) =>
      console.error("Could not reconcile reminders", error),
    );
    return () => {
      active = false;
    };
  }, [
    user?.id,
    reminderStateReady,
    reminderStateUserId,
    reminderRefresh,
    dailyCheckInComplete,
    isFirstDayFlag,
    todaysTasks,
    weeklyReportAvailable,
    weeklyReportComplete,
  ]);

  useEffect(() => {
    if (
      Platform.OS === "web" ||
      !isFocused ||
      isLoading ||
      showCheckinModal ||
      showWelcomeModal ||
      showWeeklyReportModal ||
      isMenuOpen ||
      !user?.id ||
      !reminderStateReady ||
      reminderStateUserId !== user.id ||
      promptInProgress.current
    )
      return;
    const userId = user.id;
    let active = true;
    const maybePrompt = async () => {
      if ((await wasReminderPromptShown(userId)) || !active) return;
      promptInProgress.current = true;
      Alert.alert(
        "Stay on track with reminders",
        "Get a morning check-in, an evening plan reminder, and a weekly recap when relevant. You can change daily reminder times or turn reminders off in Settings. Reminders may stop if you don't open the app.",
        [
          {
            text: "Not now",
            style: "cancel",
            onPress: () => {
              void markReminderPromptShown(userId)
                .catch((error) =>
                  console.error("Could not save reminder choice", error),
                )
                .finally(() => {
                  promptInProgress.current = false;
                });
            },
          },
          {
            text: "Enable reminders",
            onPress: () => {
              void (async () => {
                await markReminderPromptShown(userId);
                const enabled = await registerForNotifications();
                if (!enabled) {
                  Alert.alert(
                    "Notifications are off",
                    "You can enable reminders later in Settings.",
                  );
                  return;
                }
                const preferences = await getReminderPreferences(userId);
                await saveReminderPreferences(userId, {
                  ...preferences,
                  enabled: true,
                });
                setReminderRefresh((value) => value + 1);
              })()
                .catch((error) => {
                  console.error("Could not enable reminders", error);
                  Alert.alert(
                    "Unable to enable reminders",
                    "Please try again in Settings.",
                  );
                })
                .finally(() => {
                  promptInProgress.current = false;
                });
            },
          },
        ],
        { cancelable: false },
      );
    };
    void maybePrompt().catch((error) => {
      promptInProgress.current = false;
      console.error("Could not display reminder prompt", error);
    });
    return () => {
      active = false;
    };
  }, [
    user?.id,
    isFocused,
    isLoading,
    showCheckinModal,
    showWelcomeModal,
    showWeeklyReportModal,
    isMenuOpen,
    reminderStateReady,
    reminderStateUserId,
  ]);

  useEffect(() => {
    if (!user?.id || !notificationResponse || responseInProgress.current)
      return;
    const data = notificationResponse.notification.request.content.data;
    if (!isReminderResponse(data, user.id)) return;
    if (!isFocused) {
      router.navigate("/(tabs)");
      return;
    }
    if (!reminderStateReady || reminderStateUserId !== user.id) return;
    responseInProgress.current = true;
    void Notifications.clearLastNotificationResponseAsync()
      .then(() => {
        const destination = reminderDestination(
          data.kind,
          !dailyCheckInComplete && !isFirstDayFlag,
          weeklyReportAvailable,
        );
        if (destination === "check-in") {
          router.push({
            pathname: "/(tabs)/CheckIn",
            params: {
              todaysTasks: JSON.stringify(todaysTasks),
              isDailyCheckInComplete: "false",
            },
          });
        } else if (destination === "weekly") {
          void openWeeklyRecap();
        } else {
          router.navigate("/(tabs)");
        }
      })
      .catch((error) =>
        console.error("Could not handle reminder response", error),
      )
      .finally(() => {
        responseInProgress.current = false;
      });
  }, [
    user?.id,
    isFocused,
    reminderStateReady,
    reminderStateUserId,
    notificationResponse,
    dailyCheckInComplete,
    isFirstDayFlag,
    todaysTasks,
    weeklyReportAvailable,
    openWeeklyRecap,
    router,
  ]);

  useEffect(() => {
    const nextCompletedTasks = todaysTasks.filter(
      (task) => task.completed,
    ).length;
    setCompletedTasks(nextCompletedTasks);

    const todayKey = getCurrentDateWithTimezoneOffset();
    const isFullyComplete =
      todaysTasks.length > 0 && nextCompletedTasks === todaysTasks.length;

    if (
      isFullyComplete &&
      dailyPlanCompletionTrackedForDay.current !== todayKey
    ) {
      dailyPlanCompletionTrackedForDay.current = todayKey;
      void trackEvent("daily_plan_completed", {
        date: todayKey,
        total_tasks: todaysTasks.length,
      });
    }
  }, [todaysTasks]);

  const renderMenuComponent = () => {
    return selectedDate ? (
      <DatePlanRecap
        date={selectedDate}
        onDateChange={setSelectedDate}
        latentPlan={latentPlan}
      />
    ) : null;
  };

  // TODO: Implement logic to determine if it's the first day of the plan. For now, returning false as a placeholder.
  const isFirstDay = () => {
    return isFirstDayFlag;
  };

  if (isLoading && showIntro === "true") {
    return <PulseText route="home" />;
  }

  if (isLoading) {
    return (
      <View style={{ flex: 1, backgroundColor: AppColors.background }}>
        {/* <ActivityIndicator size="large" color="white" /> */}
        <Loader />
      </View>
    );
  }

  if (getCurrentUser != null && todaysTasks) {
    return (
      <SafeAreaView style={styles.safeArea} edges={["top", "left", "right"]}>
        <Header handleSettingsClick={() => router.push("/(tabs)/Settings")} />
        {/* <DailyProgress completed={completedTasks} total={todaysTasks.length} /> */}
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={[
            styles.dashboardContent,
            { paddingBottom: 30 + insets.bottom },
          ]}
        >
          <View style={styles.dashboardStack}>
            {dailyCheckInComplete && completedTasks === todaysTasks.length && (
              <EverythingCompletedTile />
            )}
            {isFirstDay() && <WelcomeTile />}
            {!dailyCheckInComplete && !isFirstDay() && (
              <DailyCheckInTile
                dailyCheckInComplete={dailyCheckInComplete}
                setDailyCheckInComplete={setDailyCheckInComplete}
                todaysTasks={todaysTasks}
                handleDailyCheckinMenuPress={() =>
                  router.push("/(tabs)/CheckIn")
                }
              />
            )}
            <TodaysPlan
              aiSummary={aiSummary}
              dailyCheckInComplete={dailyCheckInComplete}
              isFirstDay={isFirstDay}
              todaysTasks={todaysTasks}
              onManagePlan={() => router.push("/plan")}
              onTaskToggle={(task, nextValue, taskIndex, completedAt) => {
                setTodaysTasks((previousTasks) => {
                  const nextTasks = previousTasks.map(
                    (currentTask, currentIndex) =>
                      (task.id
                        ? currentTask.id === task.id
                        : currentIndex === taskIndex)
                        ? { ...currentTask, completed: nextValue, completed_at: completedAt }
                        : currentTask,
                  );

                  const todayKey = getCurrentDateWithTimezoneOffset();
                  setCalendarStatusOverrides((previousOverrides) => ({
                    ...previousOverrides,
                    [todayKey]: deriveCalendarStatus(nextTasks),
                  }));

                  return nextTasks;
                });

                setCalendarRefreshKey((value) => value + 1);
              }}
            />

            <HabitsStreaksLayout
              refreshKey={calendarRefreshKey}
              statusOverrides={calendarStatusOverrides}
              onDatePress={handleDatePress}
            />

            {dailyCheckInComplete && !isFirstDay() && (
              <DailyCheckInTile
                dailyCheckInComplete={dailyCheckInComplete}
                setDailyCheckInComplete={setDailyCheckInComplete}
                todaysTasks={todaysTasks}
                handleDailyCheckinMenuPress={() =>
                  router.push({
                    pathname: "/daily-checkin-recap",
                    params: { aiSummary },
                  })
                }
              />
            )}

            {weeklyReportAvailable && (
              <WeeklyReportTile
                weeklyReportComplete={weeklyReportComplete}
                setWeeklyReportComplete={setWeeklyReportComplete}
                onOpenRecap={openWeeklyRecap}
              />
            )}
            <Modal
              visible={showCheckinModal}
              onClose={() => setShowCheckinModal(false)}
              showCloseIcon={true}
            >
              <AvailabilityPrompt
                icon="weather-sunny"
                eyebrow="DAILY RESET"
                title="Make today fit you."
                description="Take a moment to check in and shape a plan around your energy and time."
                detailIcon="clock-outline"
                detail="About 30 seconds"
                buttonLabel="Start check-in"
                onPress={() => {
                  setShowCheckinModal(false);
                  router.push({
                    pathname: "/(tabs)/CheckIn",
                    params: {
                      todaysTasks: JSON.stringify(todaysTasks),
                      isDailyCheckInComplete: "false",
                    },
                  });
                }}
              />
            </Modal>

            <Modal
              visible={showWeeklyReportModal}
              onClose={() => setShowWeeklyReportModal(false)}
              showCloseIcon={true}
            >
              <AvailabilityPrompt
                icon="chart-box-outline"
                eyebrow="WEEKLY REFLECTION"
                title="Notice your progress."
                description="Your weekly recap is ready. Take a look at how your week went and what you can carry forward."
                detailIcon="calendar-range"
                detail="Previous Sunday through Saturday"
                buttonLabel="View weekly recap"
                onPress={() => {
                  void openWeeklyRecap();
                }}
              />
            </Modal>

            <Modal
              visible={showWelcomeModal}
              showCloseIcon={false}
              onClose={() => setShowWelcomeModal(false)}
              title="Welcome to Aspyr"
            >
              <ThemedText style={{ textAlign: "center" }}>
                Make progress without perfection.
              </ThemedText>

              <View style={{ height: 12 }} />

              {/* <ThemedText style={{ color: "#A1A1AA", marginBottom: 8 }}>
                Quick tips:
              </ThemedText> */}
              <View style={styles.modalTextContainer}>
                {/* <Text style={styles.dash}>-</Text> */}
                <ThemedText
                  style={{
                    color: AppColors.muted,
                    marginBottom: 4,
                    textAlign: "center",
                  }}
                >
                  Today's Plan lists your prioritized tasks. Check them off as
                  you go.
                </ThemedText>
              </View>

              <View style={styles.modalTextContainer}>
                {/* <Text style={styles.dash}>-</Text> */}
                <ThemedText
                  style={{
                    color: AppColors.muted,
                    marginBottom: 4,
                    textAlign: "center",
                  }}
                >
                  Complete the daily check-in to automatically adjust your plan.
                </ThemedText>
              </View>

              <View style={styles.modalTextContainer}>
                {/* <Text style={styles.dash}>-</Text> */}
                <ThemedText
                  style={{
                    color: AppColors.muted,
                    marginBottom: 8,
                    textAlign: "center",
                  }}
                >
                  The consistency calendar tracks consistency and habits over
                  time.
                </ThemedText>
              </View>

              <Button
                label="Get Started"
                type="primary"
                onPress={() => setShowWelcomeModal(false)}
              />
            </Modal>
            <SlideUpMenu
              visible={isMenuOpen}
              onClose={() => setIsMenuOpen(false)}
              height="70%"
            >
              {renderMenuComponent()}
            </SlideUpMenu>
          </View>
        </ScrollView>
      </SafeAreaView>
    );
  } else {
    return <Redirect href="/(auth)/Login" />;
  }
}

function AvailabilityPrompt({
  icon,
  eyebrow,
  title,
  description,
  detailIcon,
  detail,
  buttonLabel,
  onPress,
}: {
  icon: "weather-sunny" | "chart-box-outline";
  eyebrow: string;
  title: string;
  description: string;
  detailIcon: "clock-outline" | "calendar-range";
  detail: string;
  buttonLabel: string;
  onPress: () => void;
}) {
  return (
    <View style={styles.availabilityContent}>
      <View style={styles.availabilityIcon}>
        <MaterialCommunityIcons name={icon} size={27} color={AppColors.accent} />
      </View>
      <Text style={styles.availabilityEyebrow}>{eyebrow}</Text>
      <Text style={styles.availabilityTitle}>{title}</Text>
      <Text style={styles.availabilityDescription}>{description}</Text>
      <View style={styles.availabilityDetail}>
        <MaterialCommunityIcons
          name={detailIcon}
          size={17}
          color={AppColors.accent}
        />
        <Text style={styles.availabilityDetailText}>{detail}</Text>
      </View>
      <Button label={buttonLabel} type="primary" onPress={onPress} />
    </View>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: AppColors.background,
  },
  dashboardContent: {
    paddingHorizontal: 15,
    paddingTop: 4,
  },
  dashboardStack: {
    gap: 8,
  },
  availabilityContent: {
    paddingHorizontal: 4,
    paddingBottom: 4,
  },
  availabilityIcon: {
    width: 52,
    height: 52,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: AppColors.accentSoft,
    marginBottom: 22,
  },
  availabilityEyebrow: {
    color: AppColors.accent,
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 1.5,
    marginBottom: 8,
  },
  availabilityTitle: {
    color: AppColors.text,
    fontSize: 26,
    fontWeight: "700",
    lineHeight: 32,
    marginBottom: 10,
  },
  availabilityDescription: {
    color: AppColors.muted,
    fontSize: 15,
    lineHeight: 23,
  },
  availabilityDetail: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginTop: 20,
    marginBottom: 20,
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: AppColors.border,
  },
  availabilityDetailText: {
    flex: 1,
    color: AppColors.muted,
    fontSize: 13,
    lineHeight: 19,
  },
  modalTextContainer: {
    display: "flex",
    flexDirection: "row",
    justifyContent: "center",
    padding: 10,
  },
  dash: {
    color: "#A1A1AA",
    fontWeight: "bold",
    marginTop: 4,
    paddingRight: 4,
  },
});
