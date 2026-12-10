import { AppColors } from "@/constants/theme";
import { logEvent } from "@/lib/analytics";
import { toggleTask } from "@/lib/db";
import { Tasks } from "@/types/PlanGeneration";
import MaterialCommunityIcons from "@expo/vector-icons/MaterialCommunityIcons";
import { useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import Card from "../ui/Card";

function formatDuration(minutes: number) {
  if (minutes < 60) {
    return `${minutes} min`;
  }

  const hours = Math.floor(minutes / 60);
  const remainingMinutes = minutes % 60;
  return remainingMinutes
    ? `${hours} hr ${remainingMinutes} min`
    : `${hours} hr`;
}

export default function TodaysPlan({
  dailyCheckInComplete,
  todaysTasks,
  aiSummary,
  onTaskToggle,
  onManagePlan,
  isFirstDay,
}: {
  dailyCheckInComplete: boolean;
  todaysTasks: Tasks[];
  aiSummary: string;
  onTaskToggle: (task: Tasks, nextValue: boolean, taskIndex: number, completedAt: string | null) => void;
  onManagePlan: () => void;
  isFirstDay: () => boolean;
}) {
  const completedCount = todaysTasks.filter((task) => task.completed).length;
  const remainingTasks = todaysTasks.filter((task) => !task.completed);
  const remainingMinutes = remainingTasks.reduce(
    (total, task) => total + Math.max(0, task.estimated_minutes ?? 0),
    0,
  );
  const progress =
    todaysTasks.length === 0 ? 0 : completedCount / todaysTasks.length;

  return (
    <Card>
      <View style={styles.headerContainer}>
        <View style={styles.headerCopy}>
          <Text style={styles.eyebrow}>DAILY PLAN</Text>
          <Text style={styles.title}>Today&apos;s plan</Text>
        </View>
        <View
          style={styles.progressBadge}
          accessibilityLabel={`${completedCount} of ${todaysTasks.length} tasks complete`}
        >
          <Text style={styles.progressBadgeText}>
            {completedCount}/{todaysTasks.length}
          </Text>
          <Text style={styles.progressBadgeLabel}>DONE</Text>
        </View>
      </View>

      <Text style={styles.progressSummary}>
        {todaysTasks.length === 0
          ? "No tasks scheduled"
          : remainingTasks.length === 0
            ? "Your plan is complete for today"
            : `${remainingTasks.length} ${remainingTasks.length === 1 ? "task" : "tasks"} left${
                remainingMinutes > 0
                  ? ` - about ${formatDuration(remainingMinutes)} estimated`
                  : ""
              }`}
      </Text>

      <View
        style={styles.progressTrack}
        accessibilityRole="progressbar"
        accessibilityValue={{
          min: 0,
          max: todaysTasks.length,
          now: completedCount,
        }}
      >
        <View
          style={[
            styles.progressFill,
            { width: `${Math.round(progress * 100)}%` },
          ]}
        />
      </View>

      {aiSummary && dailyCheckInComplete && (
        <View style={styles.aiSummaryBox}>
          <View style={styles.summaryIcon}>
            <MaterialCommunityIcons
              name="creation"
              color={AppColors.accent}
              size={17}
            />
          </View>
          <View style={styles.summaryCopy}>
            <Text style={styles.summaryLabel}>TODAY&apos;S FOCUS</Text>
            <Text style={styles.aiSummaryText}>{aiSummary}</Text>
          </View>
        </View>
      )}

      {!dailyCheckInComplete && !isFirstDay() && (
        <View style={styles.checkinHint}>
          <MaterialCommunityIcons
            name="information-outline"
            color={AppColors.warning}
            size={17}
          />
          <Text style={styles.checkinHintText}>
            Check in to tailor this plan to your energy and time.
          </Text>
        </View>
      )}

      {todaysTasks.length === 0 ? (
        <View style={styles.emptyState}>
          <View style={styles.emptyIcon}>
            <MaterialCommunityIcons
              name="clipboard-text-outline"
              size={22}
              color={AppColors.muted}
            />
          </View>
          <Text style={styles.emptyTitle}>
            {dailyCheckInComplete
              ? "Nothing planned for today"
              : "Your plan is waiting"}
          </Text>
          <Text style={styles.emptyText}>
            {dailyCheckInComplete
              ? "Add or adjust tasks in your plan to give today a clear next step."
              : "Check in to get a plan that fits the day ahead."}
          </Text>
          <Pressable
            onPress={onManagePlan}
            accessibilityRole="button"
            accessibilityLabel="Manage your plan"
            style={styles.managePlanButton}
          >
            <Text style={styles.managePlanText}>Manage plan</Text>
            <MaterialCommunityIcons
              name="arrow-up-right"
              size={17}
              color={AppColors.accent}
            />
          </Pressable>
        </View>
      ) : (
        <View style={styles.taskList}>
          <View style={styles.taskListHeader}>
            <Text style={styles.taskListTitle}>Tasks</Text>
            <Text style={styles.taskListCount}>
              {todaysTasks.length} {todaysTasks.length === 1 ? "task" : "tasks"}
            </Text>
          </View>
          {todaysTasks.map((task, index) => (
            <TaskItem
              key={task.id ?? `${task.title}-${index}`}
              task={task}
              taskIndex={index}
              onTaskToggle={onTaskToggle}
            />
          ))}
        </View>
      )}
    </Card>
  );
}

function TaskItem({
  task,
  taskIndex,
  onTaskToggle,
}: {
  task: Tasks;
  taskIndex: number;
  onTaskToggle: (task: Tasks, nextValue: boolean, taskIndex: number, completedAt: string | null) => void;
}) {
  const [isSaving, setIsSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  const handleToggle = async () => {
    if (isSaving) return;

    const nextValue = !task.completed;
    setIsSaving(true);
    setErrorMessage("");

    try {
      let completedAt: string | null = null;
      if (task.id) {
        const { data, error } = await toggleTask(task.id, nextValue);
        if (error) throw error;
        completedAt = data.completed_at;
      }

      onTaskToggle(task, nextValue, taskIndex, completedAt);

      if (nextValue && task.id) {
        void logEvent("task_completed", {
          task_id: task.id,
          title: task.title,
          estimated_minutes: task.estimated_minutes,
        });
      }
    } catch (error) {
      console.error("Failed to toggle task", error);
      setErrorMessage("Could not update this task. Try again.");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <View style={[styles.taskCard, task.completed && styles.completedTaskCard]}>
      <View style={styles.taskHeader}>
        <View
          style={[
            styles.taskStatus,
            task.completed && styles.taskStatusComplete,
          ]}
        >
          <MaterialCommunityIcons
            name={task.completed ? "check" : "circle-outline"}
            size={task.completed ? 15 : 17}
            color={task.completed ? AppColors.accentText : AppColors.subtle}
          />
        </View>
        <Text
          style={[
            styles.taskTitle,
            task.completed && styles.taskTitleComplete,
          ]}
        >
          {task.title}
        </Text>
      </View>

      {task.description ? (
        <Text style={styles.taskDescription}>{task.description}</Text>
      ) : null}

      <View style={styles.taskFooter}>
        {task.estimated_minutes > 0 ? (
          <View style={styles.estimatedTime}>
            <MaterialCommunityIcons
              name="clock-outline"
              size={14}
              color={AppColors.subtle}
            />
            <Text style={styles.estimatedTimeText}>
              About {formatDuration(task.estimated_minutes)}
            </Text>
          </View>
        ) : (
          <View />
        )}

        <Pressable
          onPress={() => void handleToggle()}
          disabled={isSaving}
          accessibilityRole="checkbox"
          accessibilityLabel={
            task.completed
              ? `Mark ${task.title} incomplete`
              : `Mark ${task.title} complete`
          }
          accessibilityState={{ checked: task.completed, disabled: isSaving }}
          style={[
            styles.completeButton,
            task.completed && styles.undoButton,
            isSaving && styles.savingButton,
          ]}
        >
          {isSaving ? (
            <ActivityIndicator
              size="small"
              color={task.completed ? AppColors.muted : AppColors.accent}
            />
          ) : (
            <MaterialCommunityIcons
              name={task.completed ? "undo-variant" : "check"}
              size={16}
              color={task.completed ? AppColors.muted : AppColors.accent}
            />
          )}
          <Text
            style={[
              styles.completeButtonText,
              task.completed && styles.undoButtonText,
            ]}
          >
            {isSaving ? "Saving" : task.completed ? "Undo" : "Mark complete"}
          </Text>
        </Pressable>
      </View>

      {errorMessage ? (
        <View style={styles.taskError}>
          <MaterialCommunityIcons
            name="alert-circle-outline"
            size={15}
            color={AppColors.danger}
          />
          <Text style={styles.taskErrorText}>{errorMessage}</Text>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  headerContainer: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 8,
  },
  headerCopy: {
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
    fontSize: 20,
    fontWeight: "700",
    marginTop: 4,
  },
  progressBadge: {
    minWidth: 54,
    height: 44,
    paddingHorizontal: 10,
    borderRadius: 13,
    backgroundColor: AppColors.surfaceSoft,
    alignItems: "center",
    justifyContent: "center",
  },
  progressBadgeText: {
    color: AppColors.text,
    fontSize: 13,
    fontWeight: "700",
  },
  progressBadgeLabel: {
    color: AppColors.subtle,
    fontSize: 8,
    fontWeight: "700",
    letterSpacing: 1,
    marginTop: 2,
  },
  progressSummary: {
    color: AppColors.muted,
    fontSize: 12,
    lineHeight: 18,
    marginBottom: 10,
  },
  progressTrack: {
    height: 5,
    borderRadius: 99,
    backgroundColor: AppColors.surfaceSoft,
    overflow: "hidden",
    marginBottom: 15,
  },
  progressFill: {
    height: "100%",
    borderRadius: 99,
    backgroundColor: AppColors.accent,
  },
  aiSummaryBox: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
    backgroundColor: AppColors.surfaceRaised,
    borderWidth: 1,
    borderColor: AppColors.border,
    borderRadius: 15,
    padding: 13,
    marginBottom: 12,
  },
  summaryIcon: {
    width: 28,
    height: 28,
    borderRadius: 10,
    backgroundColor: AppColors.accentSoft,
    alignItems: "center",
    justifyContent: "center",
  },
  summaryCopy: {
    flex: 1,
  },
  summaryLabel: {
    color: AppColors.accent,
    fontSize: 9,
    fontWeight: "700",
    letterSpacing: 1.2,
    marginBottom: 4,
  },
  aiSummaryText: {
    color: AppColors.muted,
    fontSize: 13,
    fontWeight: "500",
    lineHeight: 19,
  },
  checkinHint: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingVertical: 8,
    marginBottom: 5,
  },
  checkinHintText: {
    flex: 1,
    color: AppColors.muted,
    fontSize: 12,
    lineHeight: 18,
  },
  taskList: {
    marginTop: 2,
  },
  taskListHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 9,
  },
  taskListTitle: {
    color: AppColors.text,
    fontSize: 14,
    fontWeight: "700",
  },
  taskListCount: {
    color: AppColors.subtle,
    fontSize: 11,
  },
  taskCard: {
    backgroundColor: AppColors.surfaceRaised,
    borderWidth: 1,
    borderColor: AppColors.border,
    borderRadius: 16,
    padding: 13,
    marginBottom: 9,
  },
  completedTaskCard: {
    backgroundColor: AppColors.surface,
  },
  taskHeader: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
  },
  taskStatus: {
    width: 22,
    height: 22,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 1,
  },
  taskStatusComplete: {
    backgroundColor: AppColors.accent,
  },
  taskTitle: {
    flex: 1,
    color: AppColors.text,
    fontSize: 14,
    fontWeight: "600",
    lineHeight: 20,
  },
  taskTitleComplete: {
    color: AppColors.muted,
    textDecorationLine: "line-through",
  },
  taskDescription: {
    color: AppColors.muted,
    fontSize: 13,
    lineHeight: 19,
    marginTop: 8,
    marginLeft: 32,
  },
  taskFooter: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 8,
    marginTop: 12,
  },
  estimatedTime: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    flex: 1,
  },
  estimatedTimeText: {
    color: AppColors.subtle,
    fontSize: 11,
  },
  completeButton: {
    minHeight: 38,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingHorizontal: 11,
    borderRadius: 12,
    backgroundColor: AppColors.accentSoft,
    borderWidth: 1,
    borderColor: "#3D4539",
  },
  undoButton: {
    backgroundColor: AppColors.surface,
    borderColor: AppColors.border,
  },
  savingButton: {
    opacity: 0.7,
  },
  completeButtonText: {
    color: AppColors.accent,
    fontSize: 12,
    fontWeight: "700",
  },
  undoButtonText: {
    color: AppColors.muted,
  },
  taskError: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginTop: 9,
  },
  taskErrorText: {
    color: AppColors.danger,
    fontSize: 12,
  },
  emptyState: {
    alignItems: "center",
    paddingTop: 16,
    paddingBottom: 4,
    paddingHorizontal: 12,
  },
  emptyIcon: {
    width: 46,
    height: 46,
    borderRadius: 16,
    backgroundColor: AppColors.surfaceRaised,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 11,
  },
  emptyTitle: {
    color: AppColors.text,
    fontSize: 15,
    fontWeight: "700",
  },
  emptyText: {
    color: AppColors.muted,
    fontSize: 12,
    lineHeight: 18,
    textAlign: "center",
    marginTop: 5,
  },
  managePlanButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    paddingVertical: 12,
    paddingHorizontal: 14,
    marginTop: 9,
    borderRadius: 12,
    backgroundColor: AppColors.surfaceSoft,
  },
  managePlanText: {
    color: AppColors.accent,
    fontSize: 12,
    fontWeight: "700",
  },
});
