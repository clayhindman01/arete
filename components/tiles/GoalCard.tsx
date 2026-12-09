import Card from "@/components/ui/Card";
import ProgressRing from "@/components/ui/ProgressRing";
import { AppColors } from "@/constants/theme";
import MaterialCommunityIcons from "@expo/vector-icons/MaterialCommunityIcons";
import React from "react";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";

export default function GoalCard({
  goal,
  completed = 0,
  total = 0,
  onEdit,
}: {
  goal?: string | null;
  completed?: number;
  total?: number;
  onEdit?: () => void;
}) {
  const progress = total === 0 ? 0 : Math.min(1, completed / total);

  return (
    <Card style={styles.container}>
      <View style={styles.left}>
        <Text style={styles.eyebrow}>YOUR GOAL</Text>
        <Text style={styles.goalText} numberOfLines={2} ellipsizeMode="tail">
          {goal ?? "Set a goal"}
        </Text>
        <Text style={styles.supportingText}>
          {total > 0
            ? `${completed} of ${total} tasks completed today`
            : "Small steps add up over time"}
        </Text>
      </View>

      <View style={styles.right}>
        <ProgressRing
          size={62}
          strokeWidth={5}
          progress={progress}
          color={AppColors.accent}
          bgColor={AppColors.surfaceSoft}
          text={`${Math.round(progress * 100)}%`}
        />

        <TouchableOpacity
          style={styles.editBtn}
          onPress={onEdit}
          accessibilityRole="button"
          accessibilityLabel="Edit your goal"
          hitSlop={8}
        >
          <MaterialCommunityIcons
            name="pencil-outline"
            size={17}
            color={AppColors.accent}
          />
        </TouchableOpacity>
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  container: {
    display: "flex",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 18,
    paddingHorizontal: 18,
  },
  left: {
    flex: 1,
    paddingRight: 16,
  },
  eyebrow: {
    color: AppColors.subtle,
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 1.5,
    marginBottom: 8,
  },
  goalText: {
    color: AppColors.text,
    fontSize: 18,
    fontWeight: "700",
    lineHeight: 24,
  },
  supportingText: {
    color: AppColors.muted,
    fontSize: 12,
    marginTop: 7,
  },
  right: {
    width: 112,
    alignItems: "center",
    gap: 12,
    justifyContent: "center",
    flexDirection: "row",
  },
  editBtn: {
    width: 34,
    height: 34,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: AppColors.border,
    backgroundColor: AppColors.surfaceRaised,
    alignItems: "center",
    justifyContent: "center",
  },
});
