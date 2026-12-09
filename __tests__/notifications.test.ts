import * as Notifications from "expo-notifications";
import { registerForNotifications } from "@/lib/notifications";
import { Platform } from "react-native";

jest.mock("expo-device", () => ({ isDevice: false }));
jest.mock("react-native", () => ({ Platform: { OS: "android" } }));
jest.mock("expo-notifications", () => ({
  AndroidImportance: { HIGH: 4 },
  setNotificationChannelAsync: jest.fn(),
  getPermissionsAsync: jest.fn(),
  requestPermissionsAsync: jest.fn(),
}));

beforeEach(() => {
  jest.restoreAllMocks();
  jest.clearAllMocks();
  (Notifications.setNotificationChannelAsync as jest.Mock).mockResolvedValue(
    undefined,
  );
});

it("requests notification permission on the iOS simulator", async () => {
  jest.replaceProperty(Platform, "OS", "ios");
  (Notifications.getPermissionsAsync as jest.Mock).mockResolvedValue({
    status: "undetermined",
  });
  (Notifications.requestPermissionsAsync as jest.Mock).mockResolvedValue({
    status: "granted",
  });

  await expect(registerForNotifications()).resolves.toBe(true);
  expect(Notifications.requestPermissionsAsync).toHaveBeenCalledTimes(1);
  expect(Notifications.setNotificationChannelAsync).not.toHaveBeenCalled();
});

it("creates the Android channel before asking for notification permission", async () => {
  (Notifications.getPermissionsAsync as jest.Mock).mockResolvedValue({
    status: "undetermined",
  });
  (Notifications.requestPermissionsAsync as jest.Mock).mockResolvedValue({
    status: "granted",
  });

  await expect(registerForNotifications()).resolves.toBe(true);
  expect(Notifications.setNotificationChannelAsync).toHaveBeenCalledWith(
    "default",
    expect.objectContaining({ importance: 4 }),
  );
  expect(
    (Notifications.setNotificationChannelAsync as jest.Mock).mock
      .invocationCallOrder[0],
  ).toBeLessThan(
    (Notifications.requestPermissionsAsync as jest.Mock).mock
      .invocationCallOrder[0],
  );
});

it("returns false when notification permission is denied", async () => {
  (Notifications.getPermissionsAsync as jest.Mock).mockResolvedValue({
    status: "denied",
  });
  (Notifications.requestPermissionsAsync as jest.Mock).mockResolvedValue({
    status: "denied",
  });

  await expect(registerForNotifications()).resolves.toBe(false);
});
