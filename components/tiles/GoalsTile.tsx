import { Goal } from "@/types/PlanGeneration";
import { AppColors } from "@/constants/theme";
import { StyleSheet, Text } from "react-native";
import Card from "../ui/Card";

export default function GoalsTile({ goal }: { goal: Goal }) {
  return (
    <Card>
      <Text style={styles.eyebrow}>YOUR GOAL</Text>
      <Text style={styles.titleText}>
        {goal?.title || "No goal set"}
      </Text>
      <Text style={styles.subText}>{goal?.description || "No description"}</Text>
    </Card>
  );
}

const styles = StyleSheet.create({
  eyebrow: {
    color: AppColors.accent,
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 1.4,
  },
  titleText: {
    color: AppColors.text,
    fontSize: 18,
    fontWeight: "700",
    marginTop: 6,
  },
  subText: {
    color: AppColors.muted,
    paddingTop: 7,
    fontSize: 14,
    lineHeight: 20,
  },
});
