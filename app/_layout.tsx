import * as Notifications from "expo-notifications";
import { Stack } from "expo-router";
import "react-native-reanimated";
import { useEffect } from "react";

import { AppColors } from "@/constants/theme";
import { ProfileProvider } from "@/lib/ProfileContext";
import { trackEvent } from "@/lib/analytics";
import {
  DarkTheme,
  ThemeProvider,
} from "@react-navigation/native";

export default function RootLayout() {
  useEffect(() => {
    void trackEvent("app_opened");
  }, []);

  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: true,
    }),
  });

  const appTheme = {
    ...DarkTheme,
    colors: {
      ...DarkTheme.colors,
      primary: AppColors.accent,
      background: AppColors.background,
      card: AppColors.surface,
      text: AppColors.text,
      border: AppColors.border,
      notification: AppColors.accent,
    },
  };

  return (
    <ThemeProvider value={appTheme}>
      <ProfileProvider>
        <Stack
          screenOptions={{
            headerShown: false,
            gestureEnabled: false,
          }}
        />
      </ProfileProvider>
    </ThemeProvider>
  );
}
