import Loader from "@/components/ui/Loader";
import { AppColors } from "@/constants/theme";
import { getCheckinData } from "@/lib/db";
import { CheckIn } from "@/types/checkIn";
import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import { useCallback, useState } from "react";
import {
    ScrollView,
    StyleSheet,
    Text,
    TouchableOpacity,
    View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

const difficultyLabels: Record<string, string> = {
  "very-easy": "Very easy",
  easy: "Easy",
  "about-right": "About right",
  difficult: "Difficult",
  "very-difficult": "Very difficult",
  "didnt-complete": "Didn't complete",
};

const energyLabels: Record<number, string> = {
  1: "Running on empty",
  2: "Low energy",
  3: "Normal energy",
  4: "High energy",
  5: "High on life",
};

const timeLabels: Record<string, string> = {
  lessThan15: "Less than 15 minutes",
  "15to30": "15 to 30 minutes",
  "30to60": "30 to 60 minutes",
  "1to2hours": "1 to 2 hours",
  "2plus": "2 or more hours",
};

function getLabel(
  value: string | number | null | undefined,
  labels: Record<string | number, string>,
) {
  return value == null ? "Not recorded" : (labels[value] ?? "Not recorded");
}

export default function DailyCheckinRecapScreen() {
  const router = useRouter();
  const { aiSummary = "" } = useLocalSearchParams<{ aiSummary?: string }>();
  const [checkin, setCheckin] = useState<CheckIn | null>(null);
  const [loading, setLoading] = useState(true);

  const loadCheckin = useCallback(async () => {
    try {
      setLoading(true);
      setCheckin(await getCheckinData());
    } catch (error) {
      console.error("Failed to load daily check-in recap", error);
      setCheckin(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void loadCheckin();
    }, [loadCheckin]),
  );

  if (loading) return <Loader />;

  const summary = Array.isArray(aiSummary) ? aiSummary[0] : aiSummary;

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.content}
      >
        <View style={styles.headerRow}>
          <Text style={styles.eyebrow}>Daily check-in</Text>
          <TouchableOpacity
            onPress={() => {
              router.push({
                pathname: "/(tabs)",
                params: { shouldShowIntro: "false" },
              });
            }}
          >
            <Text style={styles.closeText}>Close</Text>
          </TouchableOpacity>
        </View>

        <Text style={styles.title}>Here&apos;s your focus for today.</Text>
        <Text style={styles.summary}>
          Your check-in helps shape a plan that fits the day ahead.
        </Text>

        {summary ? (
          <View style={styles.primaryCard}>
            <Text style={styles.primaryLabel}>Your plan</Text>
            <Text style={styles.primaryText}>{summary}</Text>
          </View>
        ) : null}

        <View style={styles.sectionCard}>
          <Text style={styles.sectionTitle}>Yesterday&apos;s plan</Text>
          <Text style={styles.responseLabel}>How it felt</Text>
          <Text style={styles.responseValue}>
            {getLabel(checkin?.difficulty_rating, difficultyLabels)}
          </Text>
          {checkin?.difficulty_note ? (
            <Text style={styles.detailText}>{checkin.difficulty_note}</Text>
          ) : null}
        </View>

        <View style={styles.sectionCard}>
          <Text style={styles.sectionTitle}>Today&apos;s capacity</Text>
          <View style={styles.responseRow}>
            <View style={styles.responseItem}>
              <Text style={styles.responseLabel}>Energy</Text>
              <Text style={styles.responseValue}>
                {getLabel(checkin?.energy_level, energyLabels)}
              </Text>
            </View>
            <View style={styles.responseItem}>
              <Text style={styles.responseLabel}>Available time</Text>
              <Text style={styles.responseValue}>
                {getLabel(checkin?.available_time, timeLabels)}
              </Text>
            </View>
          </View>
        </View>

        <View style={styles.sectionCard}>
          <Text style={styles.sectionTitle}>Potential obstacles</Text>
          <Text style={styles.detailText}>
            {checkin?.notes || "No obstacles recorded."}
          </Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: AppColors.background },
  container: { flex: 1, backgroundColor: AppColors.background },
  content: { padding: 16, paddingBottom: 32 },
  headerRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 12,
  },
  eyebrow: {
    color: AppColors.accent,
    fontSize: 12,
    letterSpacing: 2,
    textTransform: "uppercase",
  },
  closeText: { color: AppColors.accent, fontSize: 14, fontWeight: "600" },
  title: { color: AppColors.text, fontSize: 28, fontWeight: "700", marginBottom: 8 },
  summary: { color: AppColors.muted, fontSize: 16, lineHeight: 24, marginBottom: 18 },
  primaryCard: {
    backgroundColor: AppColors.accentSoft,
    borderColor: "#3D4539",
    borderWidth: 1,
    borderRadius: 20,
    padding: 18,
    marginBottom: 16,
  },
  primaryLabel: {
    color: AppColors.accent,
    fontSize: 12,
    fontWeight: "700",
    letterSpacing: 1.2,
    textTransform: "uppercase",
    marginBottom: 8,
  },
  primaryText: {
    color: AppColors.text,
    fontSize: 16,
    fontWeight: "600",
    lineHeight: 24,
  },
  sectionCard: {
    backgroundColor: AppColors.surface,
    borderColor: AppColors.border,
    borderWidth: 1,
    borderRadius: 20,
    padding: 16,
    marginBottom: 14,
  },
  sectionTitle: {
    color: AppColors.text,
    fontSize: 18,
    fontWeight: "700",
    marginBottom: 12,
  },
  responseRow: { flexDirection: "row", gap: 12 },
  responseItem: { flex: 1 },
  responseLabel: {
    color: AppColors.muted,
    fontSize: 12,
    fontWeight: "700",
    letterSpacing: 0.6,
    textTransform: "uppercase",
    marginBottom: 5,
  },
  responseValue: { color: AppColors.text, fontSize: 16, fontWeight: "600" },
  detailText: { color: AppColors.muted, fontSize: 14, lineHeight: 22, marginTop: 10 },
});
