import AspyrLogo from "@/components/ui/AspyrLogo";
import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { AppColors } from "@/constants/theme";

export default function Header({
  handleSettingsClick,
}: {
  handleSettingsClick: () => void;
}) {
  const today = new Date().toLocaleDateString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
  });

  return (
    <View style={styles.container}>
      <View style={styles.brandRow}>
        <AspyrLogo size={42} />
        <View>
          <Text style={styles.brandName}>ASPYR</Text>
          <Text style={styles.dateText}>{today}</Text>
        </View>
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
  brandRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  brandName: {
    color: AppColors.text,
    fontSize: 16,
    fontWeight: "800",
    letterSpacing: 2.5,
  },
  dateText: {
    color: AppColors.muted,
    fontSize: 12,
    marginTop: 3,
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
