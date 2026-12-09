import MaterialCommunityIcons from "@expo/vector-icons/MaterialCommunityIcons";
import { AppColors } from "@/constants/theme";
import { useRouter } from "expo-router";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";
import Card from "../ui/Card";

export default function DailyCheckInTile({
  dailyCheckInComplete,
  setDailyCheckInComplete,
  todaysTasks,
  handleDailyCheckinMenuPress,
  onStartPress,
}: {
  dailyCheckInComplete: boolean;
  setDailyCheckInComplete: (complete: boolean) => void;
  todaysTasks: any;
  handleDailyCheckinMenuPress: () => void;
  onStartPress?: () => void;
}) {
  const router = useRouter();

  const handlePress = () => {
    if (onStartPress) {
      onStartPress();
      return;
    }

    router.push({
      pathname: "/(tabs)/CheckIn",
      params: {
        todaysTasks: JSON.stringify(todaysTasks),
        isDailyCheckInComplete: dailyCheckInComplete ? "true" : "false",
      },
    });
  };

  return (
    <Card style={styles.card}>
      <View style={styles.headerRow}>
        <View style={styles.iconWrap}>
          <MaterialCommunityIcons
            name="weather-sunny"
            color={AppColors.accent}
            size={23}
          />
        </View>

        <View style={styles.textWrap}>
          <Text style={styles.eyebrow}>DAILY RESET</Text>
          <Text style={styles.title}>Make today fit you</Text>
          <Text style={styles.subtitle}>
            {dailyCheckInComplete
              ? "Your plan is tuned for today. Revisit your check-in whenever you need."
              : "A quick check-in helps shape a plan around your energy and time."}
          </Text>
        </View>
      </View>

      <View style={styles.footer}>
        <View style={styles.duration}>
          <MaterialCommunityIcons
            name="clock-outline"
            size={15}
            color={AppColors.muted}
          />
          <Text style={styles.durationText}>About 30 seconds</Text>
        </View>
        <TouchableOpacity
          onPress={
            dailyCheckInComplete ? handleDailyCheckinMenuPress : handlePress
          }
          accessibilityRole="button"
          accessibilityLabel={
            dailyCheckInComplete
              ? "View daily check-in responses"
              : "Start daily check-in"
          }
          style={styles.button}
        >
          <Text style={styles.buttonText}>
            {dailyCheckInComplete ? "View check-in" : "Start check-in"}
          </Text>
          <MaterialCommunityIcons
            name="arrow-up-right"
            color={AppColors.accentText}
            size={18}
          />
        </TouchableOpacity>
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: AppColors.accentSoft,
    borderColor: "#3D4539",
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
  },
  iconWrap: {
    width: 46,
    height: 46,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#343B31",
  },
  textWrap: {
    flex: 1,
  },
  eyebrow: {
    color: AppColors.accent,
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 1.4,
  },
  title: {
    color: AppColors.text,
    fontSize: 19,
    fontWeight: "700",
    marginTop: 4,
  },
  subtitle: {
    color: AppColors.muted,
    fontSize: 13,
    lineHeight: 19,
    marginTop: 5,
  },
  footer: {
    marginTop: 18,
    paddingTop: 14,
    borderTopWidth: 1,
    borderTopColor: "rgba(181, 193, 159, 0.14)",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
  },
  duration: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  durationText: {
    color: AppColors.muted,
    fontSize: 12,
  },
  button: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: AppColors.accent,
    paddingVertical: 11,
    paddingHorizontal: 15,
    borderRadius: 13,
  },
  buttonText: {
    color: AppColors.accentText,
    fontSize: 13,
    fontWeight: "700",
  },
});
