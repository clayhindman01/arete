import MaterialCommunityIcons from "@expo/vector-icons/MaterialCommunityIcons";
import { AppColors } from "@/constants/theme";
import { useRouter } from "expo-router";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";
import Card from "../ui/Card";

export default function WeeklyReportTile({
  weeklyReportComplete,
  setWeeklyReportComplete,
  onOpenRecap,
}: {
  weeklyReportComplete: boolean;
  setWeeklyReportComplete: (complete: boolean) => void;
  onOpenRecap?: () => void | Promise<void>;
}) {
  const router = useRouter();

  const handlePress = () => {
    if (onOpenRecap) {
      void onOpenRecap();
      return;
    }
    router.navigate("/modal");
    setWeeklyReportComplete(true);
  };

  return (
    <Card style={styles.card}>
      <View style={styles.headerRow}>
        <View style={styles.iconWrap}>
          <MaterialCommunityIcons
            name="chart-box-outline"
            color={AppColors.accent}
            size={22}
          />
        </View>

        <View style={styles.textWrap}>
          <Text style={styles.eyebrow}>WEEKLY REFLECTION</Text>
          <Text style={styles.title}>Notice your progress</Text>
          <Text style={styles.subtitle}>
            {weeklyReportComplete
              ? "Your last seven days are ready to revisit."
              : "A snapshot of what worked and what to try next."}
          </Text>
        </View>
      </View>

      <TouchableOpacity
        onPress={handlePress}
        accessibilityRole="button"
        accessibilityLabel="Open your weekly reflection"
        style={[
          styles.button,
        ]}
      >
        <Text style={styles.buttonText}>Open reflection</Text>
        <MaterialCommunityIcons
          name="arrow-up-right"
          size={18}
          color={AppColors.accent}
        />
      </TouchableOpacity>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: AppColors.surface,
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
  },
  iconWrap: {
    width: 44,
    height: 44,
    borderRadius: 15,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: AppColors.accentSoft,
  },
  textWrap: {
    flex: 1,
  },
  eyebrow: {
    color: AppColors.accent,
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 1.3,
  },
  title: {
    color: AppColors.text,
    fontSize: 17,
    fontWeight: "700",
    marginTop: 4,
  },
  subtitle: {
    color: AppColors.muted,
    fontSize: 12,
    lineHeight: 17,
    marginTop: 5,
  },
  button: {
    marginTop: 16,
    paddingTop: 13,
    borderTopWidth: 1,
    borderTopColor: AppColors.border,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  buttonText: {
    color: AppColors.text,
    fontSize: 14,
    fontWeight: "700",
  },
});
