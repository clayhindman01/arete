import Button from "@/components/ui/Button";
import ButtonGroup from "@/components/ui/ButtonGroup";
import Loader from "@/components/ui/Loader";
import TextField from "@/components/ui/TextField";
import TaskReview, { AddTaskButton } from "@/components/ui/TaskReview";
import { generateAdaptiveDailyPlan } from "@/lib/ai";
import { trackEvent } from "@/lib/analytics";
import { getCurrentUser } from "@/lib/auth";
import {
  applyRecurringChanges,
  canAdaptRecurringPlan,
  parseAdaptivePlan,
  previousSevenDays,
  type AdaptivePlan,
} from "@/lib/adaptivePlan";
import { parseCheckInTasks } from "@/lib/checkInTasks";
import {
  createDailyCheckIn,
  getActivePlan,
  getRecentDailyPlans,
  saveAdaptiveDailyPlan,
  updateRecurringPlan,
} from "@/lib/db";
import { TaskValidationErrors, validateTask } from "@/lib/taskValidation";
import { getCurrentDateWithTimezoneOffset } from "@/lib/utils";
import { AVAILABLE_TIME_OPTIONS, AvailableTime } from "@/types/onboarding";
import type { PlanGeneration } from "@/types/PlanGeneration";
import { AppColors } from "@/constants/theme";
import MaterialCommunityIcons from "@expo/vector-icons/MaterialCommunityIcons";
import { useTheme } from "@react-navigation/native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useRef, useState } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

type StepType = 1 | 1.5 | 2 | 3 | 4 | 5 | 6;
export type YesterdayDifficulty =
  | "very-easy"
  | "easy"
  | "about-right"
  | "difficult"
  | "very-difficult"
  | "didnt-complete";
export type EnergyScale = 1 | 2 | 3 | 4 | 5;

export const YESTERDAY_DIFFICULTY_OPTIONS = [
  { label: "Very Easy", value: "very-easy" as YesterdayDifficulty },
  { label: "Easy", value: "easy" as YesterdayDifficulty },
  { label: "About Right", value: "about-right" as YesterdayDifficulty },
  { label: "Difficult", value: "difficult" as YesterdayDifficulty },
  { label: "Very Difficult", value: "very-difficult" as YesterdayDifficulty },
  { label: "Didn't Complete", value: "didnt-complete" as YesterdayDifficulty },
];

export const ENERGY_SCALE = [
  { label: "Running on empty", value: 1 as EnergyScale },
  { label: "Low energy", value: 2 as EnergyScale },
  { label: "Normal", value: 3 as EnergyScale },
  { label: "High energy", value: 4 as EnergyScale },
  { label: "High on life", value: 5 as EnergyScale },
];

export interface CheckInValue {
  yesterdayDifficulty: YesterdayDifficulty | null;
  yesterdayDifficultyNote: string;
  energyScale: EnergyScale | null;
  availableTime: AvailableTime | null;
  todaysImpediments: string;
  tasksToAdd?: string;
  tasksToRemove?: string;
}

type PlannedTask = {
  id?: string;
  title: string;
  description: string;
  estimated_minutes: number;
  completed?: boolean;
  completed_at?: string | null;
};

export default function CheckIn() {
  const [currentStep, setCurrentStep] = useState<StepType>(1);
  const savingRef = useRef(false);
  const savedSteps = useRef({ recurring: false, daily: false, checkIn: false });
  const [saveStarted, setSaveStarted] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [recurringSource, setRecurringSource] = useState<{
    id: string;
    plan: PlanGeneration;
  } | null>(null);
  const params = useLocalSearchParams();
  const [checkInValue, setCheckInValue] = useState<CheckInValue>({
    yesterdayDifficulty: null,
    yesterdayDifficultyNote: "",
    energyScale: null,
    availableTime: null,
    todaysImpediments: "",
    tasksToAdd: "",
    tasksToRemove: "",
  });
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [difficultyNoteError, setDifficultyNoteError] = useState<string>("");
  const [generationError, setGenerationError] = useState("");
  const [taskErrors, setTaskErrors] = useState<
    Record<number, TaskValidationErrors>
  >({});
  const [reviewError, setReviewError] = useState<string>("");
  const [editingTaskIndex, setEditingTaskIndex] = useState<number | null>(null);
  const [generatedPlan, setGeneratedPlan] = useState<AdaptivePlan>({
    summary: "",
    tasks: [],
    recurring_changes: [],
  });

  const router = useRouter();

  function onDifficultyChange(value: YesterdayDifficulty) {
    setCheckInValue({
      ...checkInValue,
      yesterdayDifficulty: value,
    });
    setDifficultyNoteError("");

    if (value === "about-right") {
      setCurrentStep(2);
      return;
    }

    setCurrentStep(1.5 as StepType);
  }

  function continueFromDifficultyStep() {
    if (checkInValue.yesterdayDifficulty === "didnt-complete") {
      setDifficultyNoteError("");
      setCurrentStep(2);
      return;
    }

    const requiresNote =
      checkInValue.yesterdayDifficulty !== null &&
      checkInValue.yesterdayDifficulty !== "about-right";

    if (!requiresNote) {
      setCurrentStep(2);
      return;
    }

    if (!checkInValue.yesterdayDifficultyNote.trim()) {
      setDifficultyNoteError("Please tell us what was off about the plan.");
      return;
    }

    setDifficultyNoteError("");
    setCurrentStep(2);
  }

  function updateGeneratedTask(index: number, updates: Partial<PlannedTask>) {
    setGeneratedPlan((previousPlan) => ({
      ...previousPlan,
      tasks: previousPlan.tasks.map((task, taskIndex) =>
        taskIndex === index ? { ...task, ...updates } : task,
      ),
    }));
  }

  function updateTaskError(index: number, task: PlannedTask) {
    const nextErrors = validateTask(task);
    setTaskErrors((previous) => ({
      ...previous,
      [index]: nextErrors,
    }));
    return nextErrors;
  }

  function addGeneratedTask() {
    setGeneratedPlan((previousPlan) => {
      const nextTasks = [
        ...previousPlan.tasks,
        {
          title: "",
          description: "",
          estimated_minutes: 30,
          completed: false,
        },
      ];
      const newIndex = nextTasks.length - 1;
      setTaskErrors((previous) => ({
        ...previous,
        [newIndex]: validateTask(nextTasks[newIndex]),
      }));
      setEditingTaskIndex(newIndex);
      return { ...previousPlan, tasks: nextTasks };
    });
  }

  function removeGeneratedTask(index: number) {
    setGeneratedPlan((previousPlan) => ({
      ...previousPlan,
      tasks: previousPlan.tasks.filter((_, taskIndex) => taskIndex !== index),
    }));

    setEditingTaskIndex((current) =>
      current === null ? null : current === index ? null : current > index ? current - 1 : current,
    );
    setTaskErrors((previous) =>
      Object.fromEntries(
        Object.entries(previous)
          .filter(([key]) => Number(key) !== index)
          .map(([key, errors]) => [
            Number(key) > index ? Number(key) - 1 : Number(key),
            errors,
          ]),
      ),
    );
  }

  async function submitCheckIn(checkIn: CheckInValue) {
    setIsLoading(true);
    setGenerationError("");

    try {
      const tasks = parseCheckInTasks(params.todaysTasks);
      const user = await getCurrentUser();
      if (!user?.id) {
        throw new Error("A signed-in user is required to generate a plan.");
      }

      const [recentPlans, activePlan] = await Promise.all([
        getRecentDailyPlans(user.id),
        getActivePlan(),
      ]);
      const recurringPlan = activePlan.plan_json as PlanGeneration;
      const today = getCurrentDateWithTimezoneOffset();
      const history = previousSevenDays(recentPlans, today);
      const recurringAllowed = canAdaptRecurringPlan(recurringPlan, history, today);
      const res = await generateAdaptiveDailyPlan({
        tasks,
        recentPlans: history,
        recurringPlan,
        recurringAllowed,
        checkIn,
      });
      const normalizedPlan = parseAdaptivePlan(res.text, tasks, recurringPlan, recurringAllowed);

      if (!normalizedPlan.summary && normalizedPlan.tasks.length === 0) {
        throw new Error("The updated plan did not contain any tasks.");
      }

      setGeneratedPlan(normalizedPlan);
      setRecurringSource({ id: activePlan.id, plan: recurringPlan });
      setCurrentStep(6);
    } catch (error) {
      console.error("Error generating adaptive plan:", error);
      setGenerationError(
        "We couldn't create your updated plan. Your answers are saved here; please try again.",
      );
    } finally {
      setIsLoading(false);
    }
  }

  async function saveReviewedPlan() {
    if (savingRef.current || !recurringSource) {
      return;
    }

    if (!generatedPlan.summary && generatedPlan.tasks.length === 0) {
      return;
    }

    const invalidTask = generatedPlan.tasks.find((task) => {
      const errors = validateTask(task);
      return Object.keys(errors).length > 0;
    });

    if (invalidTask) {
      setReviewError(
        "Every task must include a title, description, and estimated time.",
      );
      return;
    }

    setReviewError("");

    savingRef.current = true;
    setIsSaving(true);
    try {
      const user = await getCurrentUser();
      if (!user?.id) throw new Error("A signed-in user is required.");
      if (!savedSteps.current.recurring) {
        if (generatedPlan.recurring_changes.length) {
          await updateRecurringPlan(
            recurringSource.id,
            recurringSource.plan,
            applyRecurringChanges(recurringSource.plan, generatedPlan.recurring_changes, getCurrentDateWithTimezoneOffset()),
          );
          setSaveStarted(true);
        }
        savedSteps.current.recurring = true;
      }
      if (!savedSteps.current.daily) {
        setSaveStarted(true);
        await saveAdaptiveDailyPlan(generatedPlan, user.id);
        savedSteps.current.daily = true;
      }
      if (!savedSteps.current.checkIn) {
        await createDailyCheckIn(checkInValue);
        savedSteps.current.checkIn = true;
      }

      void trackEvent("daily_check_in_completed", {
        date: getCurrentDateWithTimezoneOffset(),
      });

      setCurrentStep(1);
      router.replace({
        pathname: "/(tabs)",
        params: { dailyCheckInCompleted: "true", shouldShowIntro: "false" },
      });
    } catch (error) {
      console.error("Error saving check-in:", error);
      setReviewError(
        "We couldn't finish saving your check-in. Please try again; if your recurring plan changed elsewhere, restart the check-in.",
      );
    } finally {
      savingRef.current = false;
      setIsSaving(false);
    }
  }

  if (isLoading) {
    return <Loader />;
  }

  return (
    <SafeAreaView style={[styles.page, { backgroundColor: AppColors.background }]}>
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        style={styles.container}
      >
        {!saveStarted && !isSaving && (
          <CheckInHeader
            currentStep={currentStep}
            setCurrentStep={setCurrentStep}
          />
        )}
        <View style={styles.content}>
          {currentStep === 1 && (
            <View style={styles.buttonGap}>
              <Text style={styles.stepTitle}>
                How did yesterday's plan feel?
              </Text>

              <ButtonGroup
                options={YESTERDAY_DIFFICULTY_OPTIONS}
                value={checkInValue?.yesterdayDifficulty}
                onChange={onDifficultyChange}
              />
            </View>
          )}

          {currentStep === 1.5 && (
            <View style={styles.buttonGap}>
              <Text style={styles.stepTitle}>
                {checkInValue.yesterdayDifficulty === "didnt-complete"
                  ? "Did anything prevent you from completing yesterday's plan? (optional)"
                  : "What was off about the plan?"}
              </Text>

              <TextField
                placeholder={
                  checkInValue.yesterdayDifficulty === "didnt-complete"
                    ? "Tell us why yesterday's plan wasn't completed"
                    : "Tell us what felt off about yesterday's plan"
                }
                value={checkInValue.yesterdayDifficultyNote}
                onChangeText={(text) => {
                  setCheckInValue({
                    ...checkInValue,
                    yesterdayDifficultyNote: text,
                  });
                  if (difficultyNoteError) {
                    setDifficultyNoteError("");
                  }
                }}
                error={difficultyNoteError}
              />

              <View style={styles.actions}>
                <Button
                  label="Next"
                  type="primary"
                  onPress={continueFromDifficultyStep}
                />
              </View>
            </View>
          )}
          {currentStep === 2 && (
            <View style={styles.buttonGap}>
              <Text style={styles.stepTitle}>
                How much energy do you have today?
              </Text>

              <ButtonGroup
                options={ENERGY_SCALE}
                value={checkInValue?.energyScale}
                onChange={(value: EnergyScale) => {
                  setCheckInValue({
                    ...checkInValue,
                    energyScale: value,
                  });
                  setCurrentStep(3);
                }}
              />
            </View>
          )}
          {currentStep === 3 && (
            <View style={styles.buttonGap}>
              <Text style={styles.stepTitle}>
                How much time do you realistically have today?
              </Text>

              <ButtonGroup
                options={AVAILABLE_TIME_OPTIONS}
                value={checkInValue?.availableTime}
                onChange={(value: AvailableTime) => {
                  setCheckInValue({
                    ...checkInValue,
                    availableTime: value,
                  });
                  setCurrentStep(4);
                }}
              />
            </View>
          )}
          {currentStep === 4 && (
            <View style={styles.buttonGap}>
              <Text style={styles.stepTitle}>
                Is there anything that might affect your progress today?
                (optional)
              </Text>

              <TextField
                placeholder="Eg: sickness, travel, appointments"
                value={checkInValue.todaysImpediments}
                onChangeText={(text) => {
                  setCheckInValue({ ...checkInValue, todaysImpediments: text });
                }}
              />
              <View style={styles.actions}>
                {generationError ? (
                  <Text
                    style={styles.errorText}
                    accessibilityRole="alert"
                  >
                    {generationError}
                  </Text>
                ) : null}
                <Button
                  label={generationError ? "Try again" : "Next"}
                  type="primary"
                  onPress={() => submitCheckIn(checkInValue)}
                />
              </View>
            </View>
          )}

          {/* {currentStep === 5 && (
            <View style={styles.buttonGap}>
              <Text style={styles.stepTitle}>
                Any specific changes you would like to make?
              </Text>

              <Text style={styles.stepSubtitle}>
                Any tasks you'd like to add to today's plan? (optional)
              </Text>
              <TextField
                placeholder="Add tasks (comma-separated)"
                value={checkInValue.tasksToAdd || ""}
                onChangeText={(text) =>
                  setCheckInValue({ ...checkInValue, tasksToAdd: text })
                }
              />
              <Text style={styles.stepSubtitle}>
                Any tasks you'd like to remove from today's plan? (optional)
              </Text>
              <TextField
                placeholder="Remove tasks (comma-separated)"
                value={checkInValue.tasksToRemove || ""}
                onChangeText={(text) =>
                  setCheckInValue({ ...checkInValue, tasksToRemove: text })
                }
              />
              <View style={styles.actions}>
                <Button
                  label="Complete Check-in"
                  type="primary"
                  onPress={() => submitCheckIn(checkInValue)}
                />
              </View>
            </View>
          )} */}

          {currentStep === 6 && (
            <ScrollView
              contentContainerStyle={styles.reviewScrollContent}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={true}
            >
              <Text style={styles.stepTitle}>Review updated plan</Text>

              <View style={styles.reviewScrollContent}>
                <View style={styles.summaryCard}>
                  {/* <Text style={styles.cardLabel}>AI summary</Text> */}

                  <Text style={styles.stepSubtitle}>
                    {generatedPlan.summary}
                  </Text>
                </View>

                {generatedPlan.recurring_changes.length > 0 && (
                  <View style={styles.reviewScrollContent}>
                    <Text style={styles.stepSubtitle}>Changes to your recurring plan</Text>
                    {generatedPlan.recurring_changes.map((change, index) => {
                      const original = recurringSource?.plan.commitments[change.commitment_index]
                        ?.routines[change.routine_index]?.tasks[change.task_index];
                      return (
                        <View key={`${change.commitment_index}-${change.routine_index}-${change.task_index}`} style={styles.reviewTaskCard}>
                          <Text style={styles.cardLabel}>{original?.title} → {change.title}</Text>
                          <Text style={styles.taskSummaryDescription}>Current: {original?.description}</Text>
                          <Text style={styles.taskSummaryDescription}>Suggested:</Text>
                          <Text style={styles.taskSummaryDescription}>{change.description}</Text>
                          <Text style={styles.taskSummaryMeta}>{original?.estimated_minutes} → {change.estimated_minutes} min</Text>
                          <Text style={styles.taskSummaryDescription}>{change.reason}</Text>
                          {!saveStarted && !isSaving && (
                            <TouchableOpacity onPress={() => setGeneratedPlan((plan) => ({
                              ...plan,
                              recurring_changes: plan.recurring_changes.filter((_, i) => i !== index),
                            }))}>
                              <Text style={styles.removeTaskText}>Keep current recurring task</Text>
                            </TouchableOpacity>
                          )}
                        </View>
                      );
                    })}
                  </View>
                )}

                <View style={styles.reviewHeaderRow}>
                  <Text style={styles.stepSubtitle}>Checklist</Text>
                  <AddTaskButton
                    onPress={addGeneratedTask}
                    disabled={saveStarted || isSaving}
                  />
                </View>

                {generatedPlan.tasks.map((task, index) => {
                  const isEditing = editingTaskIndex === index;

                  return (
                    <TaskReview
                      key={`task-card-${index}`}
                      task={task}
                      editing={isEditing}
                      errors={taskErrors[index]}
                      readOnly={!!task.completed || saveStarted || isSaving}
                      onEdit={() => setEditingTaskIndex(index)}
                      onDone={() => {
                        if (Object.keys(updateTaskError(index, task)).length === 0) {
                          setEditingTaskIndex(null);
                        }
                      }}
                      onRemove={() => removeGeneratedTask(index)}
                      onChange={(updates) => {
                        updateTaskError(index, { ...task, ...updates });
                        updateGeneratedTask(index, updates);
                      }}
                    />
                  );
                })}

                {reviewError ? <Text style={styles.errorText} accessibilityRole="alert">{reviewError}</Text> : null}

                <View style={styles.actions}>
                  <Button
                    label="Save plan"
                    type="primary"
                    onPress={saveReviewedPlan}
                    disabled={isSaving}
                  />
                </View>
              </View>
            </ScrollView>
          )}
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function CheckInHeader({
  currentStep,
  setCurrentStep,
}: {
  currentStep: StepType;
  setCurrentStep: (value: StepType) => void;
}) {
  const router = useRouter();
  const { colors } = useTheme();
  const handleBack = () => {
    if (currentStep === 6) {
      setCurrentStep(4);
      return;
    }

    if (currentStep === 1.5) {
      setCurrentStep(1 as StepType);
      return;
    }

    if (currentStep > 1) {
      setCurrentStep((currentStep - 1) as StepType);
      return;
    }

    router.back();
  };
  return (
    <View style={styles.header}>
      <TouchableOpacity
        onPress={handleBack}
        accessibilityRole="button"
        accessibilityLabel="Go to previous check-in step"
        hitSlop={10}
      >
        <MaterialCommunityIcons
          name="chevron-left"
          color={colors.text}
          size={40}
        />
      </TouchableOpacity>

      <View
        style={styles.progressChunkContainer}
        accessibilityRole="progressbar"
        accessibilityLabel="Check-in progress"
        accessibilityValue={{
          min: 1,
          max: 4,
          now: currentStep === 6 ? 4 : Math.floor(currentStep),
        }}
      >
        <ProgressChunk completed={currentStep >= 1} />
        <ProgressChunk completed={currentStep >= 2} />
        <ProgressChunk completed={currentStep >= 3} />
        <ProgressChunk completed={currentStep >= 4} />
      </View>
    </View>
  );
}

function ProgressChunk({ completed = false }: { completed?: boolean }) {
  return (
    <View style={[styles.progressChunk, completed && styles.completed]}></View>
  );
}

const styles = StyleSheet.create({
  page: {
    flex: 1,
  },
  container: {
    flex: 1,
  },
  content: {
    flex: 1,
    padding: 24,
    justifyContent: "center",
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
  },
  progressChunk: {
    height: 5,
    width: "17%",
    borderRadius: 10,
    backgroundColor: AppColors.surfaceSoft,
  },
  completed: {
    backgroundColor: AppColors.accent,
  },
  progressChunkContainer: {
    display: "flex",
    flexDirection: "row",
    justifyContent: "space-evenly",
  },
  stepTitle: {
    fontSize: 24,
    fontWeight: 600,
    letterSpacing: 1,
    textAlign: "center",
    color: AppColors.text,
    marginBottom: 24,
  },
  stepSubtitle: {
    fontSize: 16,
    color: AppColors.text,
    marginBottom: 8,
    textAlign: "center",
  },
  buttonGap: {
    gap: 10,
  },
  errorText: {
    color: AppColors.danger,
    marginBottom: 8,
  },
  reviewContainer: {
    flex: 1,
  },
  reviewScrollContent: {
    paddingBottom: 32,
  },
  reviewHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 8,
  },
  summaryCard: {
    padding: 12,
    marginBottom: 12,
  },
  cardLabel: {
    color: AppColors.text,
    fontSize: 12,
    fontWeight: "600",
    letterSpacing: 1,
    marginBottom: 8,
    textTransform: "uppercase",
    flexShrink: 1,
    flexWrap: "wrap",
  },
  reviewTaskCard: {
    borderWidth: 1,
    borderColor: AppColors.border,
    borderRadius: 16,
    padding: 12,
    marginBottom: 12,
    gap: 4,
    backgroundColor: AppColors.surface,
  },
  removeTaskText: {
    color: AppColors.danger,
    fontSize: 12,
    fontWeight: "600",
    letterSpacing: 0.5,
  },
  taskSummaryRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    paddingVertical: 6,
    gap: 12,
  },
  taskSummaryContent: {
    flex: 1,
    gap: 2,
  },
  taskSummaryTitle: {
    color: AppColors.text,
    fontSize: 14,
    fontWeight: "600",
    flexShrink: 1,
    flexWrap: "wrap",
  },
  taskSummaryDescription: {
    color: "#d4d4d8",
    fontSize: 12,
    lineHeight: 18,
    flexShrink: 1,
    flexWrap: "wrap",
  },
  taskSummaryMeta: {
    color: "#a1a1aa",
    fontSize: 12,
    fontWeight: "600",
    marginTop: 2,
  },
  actions: {
    marginTop: 24,
  },
});
