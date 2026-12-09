import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Notifications from "expo-notifications";
import { Platform } from "react-native";

export type ReminderKind = "morning" | "evening" | "weekly" | "combined";
export type ReminderPreferences = {
  enabled: boolean;
  morning: { enabled: boolean; time: string };
  evening: { enabled: boolean; time: string };
  weekly: { enabled: boolean };
};
export type ReminderState = {
  checkInComplete: boolean;
  hasUnfinishedTasks: boolean;
  weeklyAvailable: boolean;
  weeklyViewed: boolean;
};
type Reminder = { kind: ReminderKind; at: Date };

export const DEFAULT_REMINDER_PREFERENCES: ReminderPreferences = {
  enabled: false,
  morning: { enabled: true, time: "08:00" },
  evening: { enabled: true, time: "20:30" },
  weekly: { enabled: true },
};

const preferenceKey = (userId: string) => `reminder_preferences:${userId}`;
const promptKey = (userId: string) => `reminder_prompted:${userId}`;
const marker = "aspyr-reminder-v1";

export function isValidReminderTime(time: string): boolean {
  return /^([01]\d|2[0-3]):[0-5]\d$/.test(time);
}

export async function getReminderPreferences(
  userId: string,
): Promise<ReminderPreferences> {
  const saved = await AsyncStorage.getItem(preferenceKey(userId));
  if (!saved) return DEFAULT_REMINDER_PREFERENCES;
  const value: ReminderPreferences = JSON.parse(saved);
  if (
    typeof value.enabled !== "boolean" ||
    !value.morning ||
    typeof value.morning.enabled !== "boolean" ||
    !isValidReminderTime(value.morning.time) ||
    !value.evening ||
    typeof value.evening.enabled !== "boolean" ||
    !isValidReminderTime(value.evening.time) ||
    !value.weekly ||
    typeof value.weekly.enabled !== "boolean"
  ) {
    throw new Error("Invalid saved notification preferences");
  }
  return { ...value, weekly: { enabled: value.weekly.enabled } };
}

export async function saveReminderPreferences(
  userId: string,
  preferences: ReminderPreferences,
) {
  await AsyncStorage.setItem(
    preferenceKey(userId),
    JSON.stringify(preferences),
  );
}

export async function wasReminderPromptShown(userId: string) {
  return (await AsyncStorage.getItem(promptKey(userId))) === "true";
}

export async function markReminderPromptShown(userId: string) {
  await AsyncStorage.setItem(promptKey(userId), "true");
}

function timeToday(now: Date, time: string) {
  const [hours, minutes] = time.split(":").map(Number);
  const result = new Date(now);
  result.setHours(hours, minutes, 0, 0);
  // A local time skipped by a daylight-saving transition is not a valid match.
  return result.getHours() === hours && result.getMinutes() === minutes
    ? result
    : null;
}

export function buildReminders(
  preferences: ReminderPreferences,
  state: ReminderState,
  now: Date,
): Reminder[] {
  if (!preferences.enabled) return [];
  const reminders: Reminder[] = [];
  const add = (kind: ReminderKind, enabled: boolean, time: string) => {
    const at = timeToday(now, time);
    if (enabled && at && at.getTime() > now.getTime())
      reminders.push({ kind, at });
  };
  add(
    "morning",
    preferences.morning.enabled && !state.checkInComplete,
    preferences.morning.time,
  );
  add(
    "evening",
    preferences.evening.enabled && state.hasUnfinishedTasks,
    preferences.evening.time,
  );
  add(
    "weekly",
    preferences.weekly.enabled &&
      now.getDay() === 0 &&
      state.weeklyAvailable &&
      !state.weeklyViewed,
    "09:00",
  );
  const weekly = reminders.find((reminder) => reminder.kind === "weekly");
  if (weekly) {
    const nearest = reminders
      .filter(
        (reminder) =>
          reminder.kind !== "weekly" &&
          reminder.at.getTime() <= weekly.at.getTime() &&
          weekly.at.getTime() - reminder.at.getTime() <= 60 * 60 * 1000,
      )
      .sort(
        (a, b) =>
          Math.abs(a.at.getTime() - weekly.at.getTime()) -
          Math.abs(b.at.getTime() - weekly.at.getTime()),
      )[0];
    if (nearest) {
      return [
        ...reminders.filter(
          (reminder) => reminder !== weekly && reminder !== nearest,
        ),
        {
          kind: "combined",
          at: weekly.at,
        },
      ];
    }
  }
  return reminders;
}

const content: Record<ReminderKind, { title: string; body: string }> = {
  morning: { title: "Set your focus", body: "Take a moment to plan your day." },
  evening: {
    title: "A little progress adds up",
    body: "Your plan is here when you're ready.",
  },
  weekly: {
    title: "Your week in review",
    body: "See what worked and find your next focus.",
  },
  combined: {
    title: "A moment for your progress",
    body: "Your daily plan and weekly recap are here when you're ready.",
  },
};

function isOwned(request: Notifications.NotificationRequest) {
  return request.content.data?.source === marker;
}

function isLegacy(request: Notifications.NotificationRequest) {
  return (
    (request.content.title === "Your plan awaits" &&
      request.content.body === "Start your day with intention.") ||
    (request.content.title === "Finish strong" &&
      request.content.body === "You still have commitments left for today.")
  );
}

let pending: Promise<void> = Promise.resolve();
function serialize(operation: () => Promise<void>): Promise<void> {
  const result = pending.then(operation, operation);
  pending = result.catch((error) => {
    console.warn("Notification scheduling failed", error);
  });
  return result;
}

export function cancelOwnedReminders(): Promise<void> {
  return cancelRemindersForOtherAccounts();
}

export function cancelRemindersForOtherAccounts(userId?: string): Promise<void> {
  return serialize(async () => {
    if (Platform.OS === "web") return;
    const scheduled = await Notifications.getAllScheduledNotificationsAsync();
    for (const request of scheduled) {
      if (
        isLegacy(request) ||
        (isOwned(request) && (!userId || request.content.data.userId !== userId))
      ) {
        await Notifications.cancelScheduledNotificationAsync(
          request.identifier,
        );
      }
    }
    await AsyncStorage.removeItem("eveningReminderId");
  });
}

export function reconcileReminders(
  userId: string,
  preferences: ReminderPreferences,
  state: ReminderState,
  now?: Date,
): Promise<void> {
  return serialize(async () => {
    if (Platform.OS === "web") return;
    const permission = await Notifications.getPermissionsAsync();
    const desired =
      permission.status === "granted"
        ? buildReminders(preferences, state, now ?? new Date())
        : [];
    const scheduled = await Notifications.getAllScheduledNotificationsAsync();
    const kept = new Set<string>();

    for (const request of scheduled) {
      if (isLegacy(request)) {
        await Notifications.cancelScheduledNotificationAsync(
          request.identifier,
        );
      } else if (isOwned(request)) {
        const data = request.content.data;
        const match = desired.find(
          (reminder) =>
            data.userId === userId &&
            data.kind === reminder.kind &&
            data.at === reminder.at.toISOString(),
        );
        const key = match && `${match.kind}:${match.at.toISOString()}`;
        if (key && !kept.has(key)) {
          kept.add(key);
        } else {
          await Notifications.cancelScheduledNotificationAsync(
            request.identifier,
          );
        }
      }
    }

    for (const reminder of desired) {
      const at = reminder.at.toISOString();
      if (kept.has(`${reminder.kind}:${at}`)) continue;
      await Notifications.scheduleNotificationAsync({
        content: {
          ...content[reminder.kind],
          data: { source: marker, userId, kind: reminder.kind, at },
        },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.DATE,
          date: reminder.at,
        },
      });
    }
    await AsyncStorage.removeItem("eveningReminderId");
  });
}

export function isReminderResponse(
  data: Record<string, unknown>,
  userId: string,
): data is Record<string, unknown> & { kind: ReminderKind } {
  return (
    data.source === marker &&
    data.userId === userId &&
    (data.kind === "morning" ||
      data.kind === "evening" ||
      data.kind === "weekly" ||
      data.kind === "combined")
  );
}

export function reminderDestination(
  kind: ReminderKind,
  checkInAvailable: boolean,
  weeklyAvailable: boolean,
): "check-in" | "weekly" | "dashboard" {
  if (kind === "morning" && checkInAvailable) return "check-in";
  if (kind === "weekly" && weeklyAvailable) return "weekly";
  return "dashboard";
}
