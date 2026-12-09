import type { PlanGeneration, Tasks } from "@/types/PlanGeneration";
import { validateTask } from "@/lib/taskValidation";

export type RecurringChange = {
  commitment_index: number;
  routine_index: number;
  task_index: number;
  title: string;
  description: string;
  estimated_minutes: number;
  reason: string;
};

export type AdaptiveTask = {
  id?: string;
  title: string;
  description: string;
  estimated_minutes: number;
  completed: boolean;
  completed_at?: string | null;
};

export type AdaptivePlan = {
  summary: string;
  tasks: AdaptiveTask[];
  recurring_changes: RecurringChange[];
};

function dateBefore(today: string, days: number): string {
  const date = new Date(`${today}T12:00:00`);
  date.setDate(date.getDate() - days);
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, "0"),
    String(date.getDate()).padStart(2, "0"),
  ].join("-");
}

export function previousSevenDays<T extends { plan_date: string }>(
  plans: T[],
  today: string,
): T[] {
  const startKey = dateBefore(today, 7);
  return plans.filter(
    (plan) => plan.plan_date >= startKey && plan.plan_date < today,
  );
}

export function canAdaptRecurringPlan(
  plan: PlanGeneration,
  recentPlans: { plan_date: string; daily_tasks?: unknown[] | null }[],
  today: string,
): boolean {
  const daysWithTasks = new Set(
    previousSevenDays(recentPlans, today)
      .filter((day) => day.daily_tasks && day.daily_tasks.length > 0)
      .map((day) => day.plan_date),
  );
  const lastChange = plan.last_recurring_adaptation_date;
  return (
    daysWithTasks.size >= 2 &&
    (!lastChange || lastChange <= dateBefore(today, 7))
  );
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function validTask(value: Record<string, unknown>): boolean {
  return (
    typeof value.title === "string" &&
    typeof value.description === "string" &&
    typeof value.estimated_minutes === "number" &&
    Number.isFinite(value.estimated_minutes) &&
    Object.keys(
      validateTask({
        title: value.title,
        description: value.description,
        estimated_minutes: value.estimated_minutes,
      }),
    ).length === 0
  );
}

export function parseAdaptivePlan(
  text: string,
  originalTasks: Tasks[],
  recurringPlan: PlanGeneration,
  recurringAllowed = true,
): AdaptivePlan {
  const value: unknown = JSON.parse(text);
  if (
    !isRecord(value) ||
    typeof value.summary !== "string" ||
    !Array.isArray(value.tasks) ||
    !Array.isArray(value.recurring_changes)
  ) {
    throw new Error("The updated plan response is invalid.");
  }
  if (!recurringAllowed && value.recurring_changes.length > 0) {
    throw new Error("Recurring adjustments require more recent evidence.");
  }

  const completed = originalTasks.filter((task) => task.completed);
  const tasks: AdaptiveTask[] = [];
  const seenCompleted = new Set<string>();
  for (const task of value.tasks) {
    if (
      !isRecord(task) ||
      !validTask(task) ||
      typeof task.completed !== "boolean" ||
      (task.id !== undefined && typeof task.id !== "string")
    ) {
      throw new Error("The updated daily task is invalid.");
    }
    const original = completed.find((item) => item.id && item.id === task.id);
    if (original) {
      if (seenCompleted.has(original.id!)) continue;
      seenCompleted.add(original.id!);
      tasks.push({ ...original, completed_at: original.completed_at });
    } else {
      if (task.completed)
        throw new Error("The updated plan contains an unknown completed task.");
      tasks.push({
        id: task.id as string | undefined,
        title: task.title as string,
        description: task.description as string,
        estimated_minutes: task.estimated_minutes as number,
        completed: false,
      });
    }
  }
  for (const task of completed) {
    if (!task.id || !seenCompleted.has(task.id)) tasks.push(task);
  }

  const recurring_changes: RecurringChange[] = [];
  const seen = new Set<string>();
  for (const change of value.recurring_changes) {
    if (
      !isRecord(change) ||
      !validTask(change) ||
      !Number.isInteger(change.commitment_index) ||
      !Number.isInteger(change.routine_index) ||
      !Number.isInteger(change.task_index) ||
      typeof change.reason !== "string" ||
      !change.reason.trim()
    ) {
      throw new Error("The recurring plan adjustment is invalid.");
    }
    const commitmentIndex = change.commitment_index as number;
    const routineIndex = change.routine_index as number;
    const taskIndex = change.task_index as number;
    const original =
      recurringPlan.commitments[commitmentIndex]?.routines[routineIndex]?.tasks[
        taskIndex
      ];
    const key = `${commitmentIndex}:${routineIndex}:${taskIndex}`;
    if (!original || seen.has(key))
      throw new Error(
        "The recurring plan adjustment does not identify a unique task.",
      );
    seen.add(key);
    recurring_changes.push({
      commitment_index: commitmentIndex,
      routine_index: routineIndex,
      task_index: taskIndex,
      title: change.title as string,
      description: change.description as string,
      estimated_minutes: change.estimated_minutes as number,
      reason: change.reason,
    });
  }
  return { summary: value.summary, tasks, recurring_changes };
}

export function applyRecurringChanges(
  plan: PlanGeneration,
  changes: RecurringChange[],
  today: string,
): PlanGeneration {
  return {
    ...plan,
    ...(changes.length > 0 ? { last_recurring_adaptation_date: today } : {}),
    commitments: plan.commitments.map((commitment, ci) => ({
      ...commitment,
      routines: commitment.routines.map((routine, ri) => ({
        ...routine,
        tasks: routine.tasks.map((task, ti) => {
          const change = changes.find(
            (item) =>
              item.commitment_index === ci &&
              item.routine_index === ri &&
              item.task_index === ti,
          );
          return change
            ? {
                ...task,
                title: change.title,
                description: change.description,
                estimated_minutes: change.estimated_minutes,
              }
            : task;
        }),
      })),
    })),
  };
}
