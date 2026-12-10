import { Tabs } from "expo-router";
import { Redirect } from "expo-router";
import React, { useEffect, useState } from "react";
import { View } from "react-native";

import { HapticTab } from "@/components/haptic-tab";
import { Colors } from "@/constants/theme";
import { useColorScheme } from "@/hooks/use-color-scheme";
import { useProfile } from "@/lib/ProfileContext";
import {
  getCustomerInfo,
  hasActiveEntitlement,
  initializeRevenueCat,
  syncRevenueCatUser,
} from "@/lib/revenuecat";
import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import type { CustomerInfo } from "react-native-purchases";

export default function TabLayout() {
  const colorScheme = useColorScheme();
  const { user, loading: profileLoading } = useProfile();
  const [customerInfo, setCustomerInfo] = useState<CustomerInfo | null>(null);
  const [accessChecked, setAccessChecked] = useState(false);

  useEffect(() => {
    if (profileLoading) return;

    let cancelled = false;

    const checkAccess = async () => {
      setAccessChecked(false);
      setCustomerInfo(null);

      try {
        if (!user?.id) {
          if (!cancelled) setAccessChecked(true);
          return;
        }

        await initializeRevenueCat(user.id);
        await syncRevenueCatUser(user.id);
        const info = await getCustomerInfo();
        if (!cancelled) {
          setCustomerInfo(info);
        }
      } catch (error) {
        console.error("Failed to check RevenueCat access", error);
      } finally {
        if (!cancelled) setAccessChecked(true);
      }
    };

    void checkAccess();
    return () => {
      cancelled = true;
    };
  }, [profileLoading, user?.id]);

  if (profileLoading || !accessChecked) {
    return <View style={{ flex: 1 }} />;
  }

  if (!user || !hasActiveEntitlement(customerInfo)) {
    return <Redirect href="/(paywall)" />;
  }

  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: Colors[colorScheme ?? "light"].tint,
        headerShown: false,
        tabBarButton: HapticTab,
        tabBarShowLabel: false,
        tabBarStyle: { display: "none" },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: "Home",
          href: null,
          tabBarIcon: ({ color }) => (
            <MaterialIcons name="dashboard" color={color} size={28} />
          ),
        }}
      />
      <Tabs.Screen
        name="Settings"
        options={{
          href: null,
        }}
      />
      <Tabs.Screen
        name="Notifications"
        options={{
          href: null,
        }}
      />
      {/*<Tabs.Screen
        name="Workout"
        options={{
          title: "Explore",
          tabBarIcon: ({ color }) => (
            <Ionicons name="barbell-sharp" size={28} color={color} />
          ),
        }}
      />

      <Tabs.Screen
        name="Chat"
        options={{
          title: "Explore",
          tabBarIcon: ({ color }) => (
            <MaterialCommunityIcons size={28} name="chat" color={color} />
          ),
        }}
      />

      <Tabs.Screen
        name="WorkoutLog"
        options={{
          title: "Explore",
          tabBarIcon: ({ color }) => (
            <MaterialCommunityIcons size={28} name="notebook" color={color} />
          ),
        }}
      />

      <Tabs.Screen
        name="Profile"
        options={{
          title: "Explore",
          tabBarIcon: ({ color }) => (
            <MaterialCommunityIcons
              name="account-circle"
              size={28}
              color={color}
            />
          ),
        }}
      /> */}
    </Tabs>
  );
}
