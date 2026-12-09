import { AppColors } from "@/constants/theme";
import { TaskValidationErrors } from "@/lib/taskValidation";
import MaterialCommunityIcons from "@expo/vector-icons/MaterialCommunityIcons";
import {
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";

type Task = {
  title: string;
  description: string;
  estimated_minutes: number;
};

type TaskReviewProps = {
  task: Task;
  editing: boolean;
  errors?: TaskValidationErrors;
  frequency?: string;
  readOnly?: boolean;
  onEdit: () => void;
  onDone: () => void;
  onRemove?: () => void;
  onChange: (updates: Partial<Task>) => void;
};

export function AddTaskButton({
  onPress,
  disabled = false,
}: {
  onPress: () => void;
  disabled?: boolean;
}) {
  return (
    <TouchableOpacity
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel="Add task"
      accessibilityState={{ disabled }}
      style={[styles.addButton, disabled && styles.disabled]}
    >
      <MaterialCommunityIcons name="plus" size={18} color={AppColors.accent} />
      <Text style={styles.addText}>Add task</Text>
    </TouchableOpacity>
  );
}

export default function TaskReview({
  task,
  editing,
  errors,
  frequency,
  readOnly = false,
  onEdit,
  onDone,
  onRemove,
  onChange,
}: TaskReviewProps) {
  const taskName = task.title.trim() || "untitled task";
  const showEditor = editing && !readOnly;

  return (
    <View style={[styles.task, showEditor && styles.taskEditing]}>
      <View style={styles.header}>
        <View style={styles.summary}>
          <Text style={styles.title}>{task.title || "Untitled task"}</Text>
          {!showEditor && (
            <>
              <Text style={styles.description}>
                {task.description || "No description added."}
              </Text>
              <Text style={styles.meta}>{task.estimated_minutes || 30} min</Text>
            </>
          )}
        </View>
        {!readOnly && (
          <View style={styles.actions}>
            {showEditor ? (
              <TouchableOpacity
                onPress={onDone}
                accessibilityRole="button"
                accessibilityLabel={`Done editing ${taskName}`}
                style={styles.doneButton}
              >
                <Text style={styles.doneText}>Done</Text>
              </TouchableOpacity>
            ) : (
              <TouchableOpacity
                onPress={onEdit}
                accessibilityRole="button"
                accessibilityLabel={`Edit ${taskName}`}
                style={styles.iconButton}
              >
                <MaterialCommunityIcons
                  name="pencil-outline"
                  size={19}
                  color={AppColors.muted}
                />
              </TouchableOpacity>
            )}
            {onRemove && (
              <TouchableOpacity
                onPress={onRemove}
                accessibilityRole="button"
                accessibilityLabel={`Remove ${taskName}`}
                style={styles.iconButton}
              >
                <MaterialCommunityIcons
                  name="trash-can-outline"
                  size={19}
                  color={AppColors.muted}
                />
              </TouchableOpacity>
            )}
          </View>
        )}
      </View>

      {showEditor && (
        <View style={styles.editor}>
          <View>
            <Text style={styles.label}>Title</Text>
            <TextInput
              accessibilityLabel="Task title"
              placeholder="Task title"
              placeholderTextColor={AppColors.subtle}
              value={task.title}
              onChangeText={(title) => onChange({ title })}
              style={[styles.input, errors?.title && styles.inputError]}
            />
            {errors?.title ? <Text style={styles.error}>{errors.title}</Text> : null}
          </View>
          <View>
            <Text style={styles.label}>Description</Text>
            <TextInput
              accessibilityLabel="Task description"
              placeholder="Task description"
              placeholderTextColor={AppColors.subtle}
              value={task.description}
              onChangeText={(description) => onChange({ description })}
              multiline
              style={[styles.input, styles.descriptionInput, errors?.description && styles.inputError]}
            />
            {errors?.description ? <Text style={styles.error}>{errors.description}</Text> : null}
          </View>
          <View style={styles.details}>
            <View style={styles.timeField}>
              <Text style={styles.label}>Minutes</Text>
              <TextInput
                accessibilityLabel="Estimated time in minutes"
                placeholder="Minutes"
                placeholderTextColor={AppColors.subtle}
                value={String(task.estimated_minutes ?? 30)}
                keyboardType="numeric"
                onChangeText={(text) => onChange({ estimated_minutes: Number(text) || 0 })}
                style={[styles.input, errors?.estimated_minutes && styles.inputError]}
              />
              {errors?.estimated_minutes ? <Text style={styles.error}>{errors.estimated_minutes}</Text> : null}
            </View>
            {frequency ? (
              <View style={styles.frequency}>
                <Text style={styles.label}>Frequency</Text>
                <Text style={styles.frequencyText}>{frequency}</Text>
              </View>
            ) : null}
          </View>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  addButton: {
    flexDirection: "row",
    alignItems: "center",
    minHeight: 44,
    gap: 4,
  },
  addText: { color: AppColors.accent, fontSize: 13, fontWeight: "600" },
  disabled: { opacity: 0.4 },
  task: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: AppColors.border,
    paddingVertical: 12,
  },
  taskEditing: {
    backgroundColor: AppColors.surfaceRaised,
    borderRadius: 12,
    borderBottomWidth: 0,
    padding: 12,
    marginVertical: 4,
  },
  header: { flexDirection: "row", alignItems: "flex-start", gap: 8 },
  summary: { flex: 1, gap: 4, paddingTop: 3 },
  title: { color: AppColors.text, fontSize: 15, fontWeight: "600" },
  description: { color: AppColors.muted, fontSize: 13, lineHeight: 19 },
  meta: { color: AppColors.subtle, fontSize: 12, fontWeight: "600", marginTop: 2 },
  actions: { flexDirection: "row", alignItems: "center" },
  iconButton: { width: 44, height: 44, alignItems: "center", justifyContent: "center" },
  doneButton: { minHeight: 44, justifyContent: "center", paddingHorizontal: 8 },
  doneText: { color: AppColors.accent, fontSize: 13, fontWeight: "700" },
  editor: { gap: 12, marginTop: 12 },
  label: { color: AppColors.muted, fontSize: 12, fontWeight: "600", marginBottom: 5 },
  input: {
    borderWidth: 1,
    borderColor: AppColors.border,
    borderRadius: 9,
    backgroundColor: AppColors.surface,
    color: AppColors.text,
    fontSize: 14,
    paddingHorizontal: 10,
    paddingVertical: 8,
    minHeight: 40,
  },
  descriptionInput: { minHeight: 60, textAlignVertical: "top" },
  inputError: { borderColor: AppColors.danger },
  error: { color: AppColors.danger, fontSize: 12, marginTop: 4 },
  details: { flexDirection: "row", alignItems: "flex-start", gap: 16 },
  timeField: { flex: 1 },
  frequency: { flex: 1 },
  frequencyText: { color: AppColors.text, fontSize: 13, paddingTop: 10 },
});
