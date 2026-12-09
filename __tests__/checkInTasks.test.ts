import { parseCheckInTasks } from "@/lib/checkInTasks";
import type { Tasks } from "@/types/PlanGeneration";

const task: Tasks = {
  title: "Take a walk",
  description: "Walk around the block",
  estimated_minutes: 15,
  one_word_description: "walk",
  completed: false,
};

describe("parseCheckInTasks", () => {
  it("parses a serialized daily task array", () => {
    expect(parseCheckInTasks(JSON.stringify([task]))).toEqual([task]);
  });

  it("accepts Expo's array-shaped route parameters", () => {
    expect(parseCheckInTasks([JSON.stringify([task])])).toEqual([task]);
  });

  it.each([undefined, "not-json", JSON.stringify({ tasks: [task] })])(
    "rejects missing or invalid task data: %s",
    (value) => {
      expect(() => parseCheckInTasks(value)).toThrow(
        /daily task list is (missing|invalid)/,
      );
    },
  );

  it("rejects arrays containing malformed tasks", () => {
    expect(() => parseCheckInTasks(JSON.stringify([{ title: "Incomplete" }]))).toThrow(
      "The daily task list is invalid.",
    );
  });
});
