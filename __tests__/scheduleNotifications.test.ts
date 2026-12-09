import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Notifications from "expo-notifications";
import {
  buildReminders,
  cancelOwnedReminders,
  cancelRemindersForOtherAccounts,
  DEFAULT_REMINDER_PREFERENCES,
  getReminderPreferences,
  isReminderResponse,
  isValidReminderTime,
  reminderDestination,
  reconcileReminders,
  saveReminderPreferences,
} from "@/lib/scheduleNotifications";

jest.mock("react-native", () => ({ Platform: { OS: "ios" } }));
jest.mock("@react-native-async-storage/async-storage", () => {
  const values: Record<string, string> = {};
  return {
    getItem: jest.fn(async (key: string) => values[key] ?? null),
    setItem: jest.fn(async (key: string, value: string) => {
      values[key] = value;
    }),
    removeItem: jest.fn(async (key: string) => {
      delete values[key];
    }),
  };
});
jest.mock("expo-notifications", () => ({
  SchedulableTriggerInputTypes: { DATE: "date" },
  getPermissionsAsync: jest.fn(),
  getAllScheduledNotificationsAsync: jest.fn(),
  scheduleNotificationAsync: jest.fn(),
  cancelScheduledNotificationAsync: jest.fn(),
}));

const preferences = {
  ...DEFAULT_REMINDER_PREFERENCES,
  enabled: true,
};
const state = {
  checkInComplete: false,
  hasUnfinishedTasks: true,
  weeklyAvailable: true,
  weeklyViewed: false,
};
const sunday = new Date(2026, 11, 6, 7, 0);

beforeEach(() => {
  jest.clearAllMocks();
  (Notifications.getPermissionsAsync as jest.Mock).mockResolvedValue({
    status: "granted",
  });
  (
    Notifications.getAllScheduledNotificationsAsync as jest.Mock
  ).mockResolvedValue([]);
  (Notifications.scheduleNotificationAsync as jest.Mock).mockResolvedValue(
    "new-id",
  );
  (
    Notifications.cancelScheduledNotificationAsync as jest.Mock
  ).mockResolvedValue(undefined);
});

it("only schedules known eligible reminders later today", () => {
  expect(
    buildReminders(preferences, state, sunday).map((item) => item.kind),
  ).toEqual(["evening", "combined"]);
  expect(
    buildReminders(
      preferences,
      {
        ...state,
        checkInComplete: true,
        hasUnfinishedTasks: false,
        weeklyViewed: true,
      },
      sunday,
    ),
  ).toEqual([]);
  expect(
    buildReminders(preferences, state, new Date(2026, 11, 6, 20, 31)),
  ).toEqual([]);
  expect(
    buildReminders({ ...preferences, enabled: false }, state, sunday),
  ).toEqual([]);
  expect(isValidReminderTime("23:59")).toBe(true);
  expect(isValidReminderTime("24:00")).toBe(false);
  expect(isValidReminderTime("8:00")).toBe(false);
});

it("combines an earlier daily reminder with the Sunday recap at 9 a.m.", () => {
  const reminders = buildReminders(preferences, state, sunday);
  expect(reminders.map((item) => item.kind)).toEqual(["evening", "combined"]);
  expect(reminders[1].at).toEqual(new Date(2026, 11, 6, 9, 0));
  const far = {
    ...preferences,
    morning: { ...preferences.morning, time: "07:59" },
  };
  expect(buildReminders(far, state, sunday).map((item) => item.kind)).toEqual([
    "morning",
    "evening",
    "weekly",
  ]);
  expect(
    buildReminders(preferences, { ...state, checkInComplete: true }, sunday).map(
      (item) => item.kind,
    ),
  ).toEqual(["evening", "weekly"]);
});

it("keeps the recap at 9 a.m. when the daily reminder is later", () => {
  const later = {
    ...preferences,
    morning: { ...preferences.morning, time: "09:30" },
  };
  const reminders = buildReminders(later, state, sunday);
  expect(reminders.find((item) => item.kind === "weekly")?.at).toEqual(
    new Date(2026, 11, 6, 9, 0),
  );
  expect(reminders.find((item) => item.kind === "morning")?.at).toEqual(
    new Date(2026, 11, 6, 9, 30),
  );
  expect(
    buildReminders(later, state, new Date(2026, 11, 7, 7)).some(
      (item) => item.kind === "weekly",
    ),
  ).toBe(false);
});

it("restores the evening reminder when a task becomes unfinished again", () => {
  const taskOnly = {
    ...preferences,
    morning: { ...preferences.morning, enabled: false },
    weekly: { ...preferences.weekly, enabled: false },
  };
  expect(
    buildReminders(taskOnly, { ...state, hasUnfinishedTasks: false }, sunday),
  ).toEqual([]);
  expect(buildReminders(taskOnly, state, sunday).map((item) => item.kind)).toEqual([
    "evening",
  ]);
  expect(
    buildReminders(taskOnly, state, new Date(2026, 11, 7, 7)).map((item) => item.kind),
  ).toEqual(["evening"]);
});

it("keeps an existing matching reminder and removes legacy, duplicates and other accounts", async () => {
  const at = new Date(2026, 11, 6, 8, 0).toISOString();
  const data = {
    source: "aspyr-reminder-v1",
    userId: "a",
    kind: "morning",
    at,
  };
  (
    Notifications.getAllScheduledNotificationsAsync as jest.Mock
  ).mockResolvedValue([
    { identifier: "keep", content: { data } },
    { identifier: "duplicate", content: { data } },
    {
      identifier: "other-account",
      content: { data: { ...data, userId: "b" } },
    },
    {
      identifier: "legacy",
      content: {
        title: "Finish strong",
        body: "You still have commitments left for today.",
      },
    },
    { identifier: "unrelated", content: { data: {} } },
  ]);
  await reconcileReminders(
    "a",
    preferences,
    { ...state, hasUnfinishedTasks: false, weeklyAvailable: false },
    sunday,
  );
  expect(Notifications.scheduleNotificationAsync).not.toHaveBeenCalled();
  expect(Notifications.cancelScheduledNotificationAsync).toHaveBeenCalledTimes(
    3,
  );
  expect(Notifications.cancelScheduledNotificationAsync).toHaveBeenCalledWith(
    "duplicate",
  );
  expect(Notifications.cancelScheduledNotificationAsync).toHaveBeenCalledWith(
    "other-account",
  );
  expect(Notifications.cancelScheduledNotificationAsync).toHaveBeenCalledWith(
    "legacy",
  );
});

it("cancels reminders when permission is denied and surfaces scheduling failures", async () => {
  (Notifications.getPermissionsAsync as jest.Mock).mockResolvedValueOnce({
    status: "denied",
  });
  (
    Notifications.getAllScheduledNotificationsAsync as jest.Mock
  ).mockResolvedValueOnce([
    { identifier: "owned", content: { data: { source: "aspyr-reminder-v1" } } },
  ]);
  await reconcileReminders("a", preferences, state, sunday);
  expect(Notifications.cancelScheduledNotificationAsync).toHaveBeenCalledWith(
    "owned",
  );
  expect(Notifications.scheduleNotificationAsync).not.toHaveBeenCalled();

  (Notifications.scheduleNotificationAsync as jest.Mock).mockRejectedValueOnce(
    new Error("schedule failed"),
  );
  await expect(
    reconcileReminders("a", preferences, state, sunday),
  ).rejects.toThrow("schedule failed");
});

it("replaces a combined reminder if the check-in is completed before delivery", async () => {
  (
    Notifications.getAllScheduledNotificationsAsync as jest.Mock
  ).mockResolvedValue([
    {
      identifier: "combined",
      content: {
        data: {
          source: "aspyr-reminder-v1",
          userId: "a",
          kind: "combined",
          at: new Date(2026, 11, 6, 9).toISOString(),
        },
      },
    },
  ]);
  await reconcileReminders(
    "a",
    preferences,
    { ...state, checkInComplete: true, hasUnfinishedTasks: false },
    sunday,
  );
  expect(Notifications.cancelScheduledNotificationAsync).toHaveBeenCalledWith(
    "combined",
  );
  expect(Notifications.scheduleNotificationAsync).toHaveBeenCalledWith(
    expect.objectContaining({
      content: expect.objectContaining({
        data: expect.objectContaining({ kind: "weekly" }),
      }),
    }),
  );
});

it("ignores previously saved weekly times and replaces an old scheduled recap", async () => {
  await AsyncStorage.setItem(
    "reminder_preferences:legacy",
    JSON.stringify({
      ...preferences,
      weekly: { enabled: true, day: 1, time: "10:00" },
    }),
  );
  const saved = await getReminderPreferences("legacy");
  expect(saved.weekly).toEqual({ enabled: true });

  (
    Notifications.getAllScheduledNotificationsAsync as jest.Mock
  ).mockResolvedValue([
    {
      identifier: "old-weekly",
      content: {
        data: {
          source: "aspyr-reminder-v1",
          userId: "legacy",
          kind: "weekly",
          at: new Date(2026, 11, 6, 10).toISOString(),
        },
      },
    },
  ]);
  await reconcileReminders(
    "legacy",
    saved,
    { ...state, checkInComplete: true, hasUnfinishedTasks: false },
    sunday,
  );
  expect(Notifications.cancelScheduledNotificationAsync).toHaveBeenCalledWith(
    "old-weekly",
  );
  expect(Notifications.scheduleNotificationAsync).toHaveBeenCalledWith(
    expect.objectContaining({
      content: expect.objectContaining({
        data: expect.objectContaining({ kind: "weekly" }),
      }),
      trigger: expect.objectContaining({ date: new Date(2026, 11, 6, 9, 0) }),
    }),
  );
});

it("cleans up only owned and legacy reminders on sign-out", async () => {
  (
    Notifications.getAllScheduledNotificationsAsync as jest.Mock
  ).mockResolvedValue([
    { identifier: "owned", content: { data: { source: "aspyr-reminder-v1" } } },
    { identifier: "other", content: { data: {} } },
  ]);
  await cancelOwnedReminders();
  expect(Notifications.cancelScheduledNotificationAsync).toHaveBeenCalledTimes(
    1,
  );
  expect(Notifications.cancelScheduledNotificationAsync).toHaveBeenCalledWith(
    "owned",
  );
});

it("removes old-account reminders without canceling the current account", async () => {
  (
    Notifications.getAllScheduledNotificationsAsync as jest.Mock
  ).mockResolvedValue([
    {
      identifier: "current",
      content: { data: { source: "aspyr-reminder-v1", userId: "a" } },
    },
    {
      identifier: "old",
      content: { data: { source: "aspyr-reminder-v1", userId: "b" } },
    },
  ]);
  await cancelRemindersForOtherAccounts("a");
  expect(Notifications.cancelScheduledNotificationAsync).toHaveBeenCalledTimes(
    1,
  );
  expect(Notifications.cancelScheduledNotificationAsync).toHaveBeenCalledWith(
    "old",
  );
});

it("isolates preferences and notification responses by account", async () => {
  await saveReminderPreferences("a", preferences);
  expect((await getReminderPreferences("a")).enabled).toBe(true);
  expect((await getReminderPreferences("b")).enabled).toBe(false);
  expect(
    isReminderResponse(
      { source: "aspyr-reminder-v1", userId: "a", kind: "weekly" },
      "a",
    ),
  ).toBe(true);
  expect(
    isReminderResponse(
      { source: "aspyr-reminder-v1", userId: "a", kind: "weekly" },
      "b",
    ),
  ).toBe(false);
  expect(AsyncStorage.setItem).toHaveBeenCalled();
});

it("routes reminder taps using the currently available state", () => {
  expect(reminderDestination("morning", true, true)).toBe("check-in");
  expect(reminderDestination("morning", false, true)).toBe("dashboard");
  expect(reminderDestination("weekly", true, true)).toBe("weekly");
  expect(reminderDestination("weekly", true, false)).toBe("dashboard");
  expect(reminderDestination("combined", true, true)).toBe("dashboard");
});
