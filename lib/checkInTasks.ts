import type { Tasks } from "@/types/PlanGeneration";

function isTask(value: unknown): value is Tasks {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return false;
  }

  return (
    "title" in value &&
    typeof value.title === "string" &&
    "description" in value &&
    typeof value.description === "string" &&
    "estimated_minutes" in value &&
    typeof value.estimated_minutes === "number" &&
    "one_word_description" in value &&
    typeof value.one_word_description === "string" &&
    "completed" in value &&
    typeof value.completed === "boolean" &&
    (!("id" in value) ||
      value.id === undefined ||
      typeof value.id === "string")
  );
}

function isTaskArray(value: unknown): value is Tasks[] {
  return Array.isArray(value) && value.every(isTask);
}

export function parseCheckInTasks(value: string | string[] | undefined): Tasks[] {
  const serialized = Array.isArray(value) ? value[0] : value;

  if (!serialized) {
    throw new Error("The daily task list is missing.");
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(serialized);
  } catch {
    throw new Error("The daily task list is invalid.");
  }

  if (!isTaskArray(parsed)) {
    throw new Error("The daily task list is invalid.");
  }

  return parsed;
}
