import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { AppColors } from "@/constants/theme";

export default function Header({
  handleSettingsClick,
}: {
  handleSettingsClick: () => void;
}) {
  const now = new Date();
  const today = now.toLocaleDateString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
  });
  const hour = now.getHours();
  const greeting =
    hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";

  return (
    <View style={styles.container}>
      <View style={styles.headerCopy}>
        <Text style={styles.brandName}>ASPYR</Text>
        <Text style={styles.greeting}>{greeting}</Text>
        <Text style={styles.dateText}>{today}</Text>
      </View>

      <TouchableOpacity
        onPress={handleSettingsClick}
        accessibilityRole="button"
        accessibilityLabel="Open settings"
        hitSlop={10}
        style={styles.settingsButton}
      >
        <MaterialIcons name="settings" color={AppColors.muted} size={21} />
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 20,
    paddingTop: 10,
    paddingBottom: 14,
  },
  headerCopy: {
    gap: 2,
  },
  brandName: {
    color: AppColors.accent,
    fontSize: 9,
    fontWeight: "800",
    letterSpacing: 2,
  },
  greeting: {
    color: AppColors.text,
    fontSize: 21,
    fontWeight: "700",
    lineHeight: 25,
  },
  dateText: {
    color: AppColors.muted,
    fontSize: 12,
  },
  settingsButton: {
    width: 42,
    height: 42,
    borderRadius: 15,
    borderWidth: 1,
    borderColor: AppColors.border,
    backgroundColor: AppColors.surface,
    alignItems: "center",
    justifyContent: "center",
  },
});
