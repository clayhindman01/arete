import { generateAdaptiveDailyPlan } from "@/lib/ai";
import { supabase } from "@/lib/supabase";
import {
  applyRecurringChanges,
  canAdaptRecurringPlan,
  parseAdaptivePlan,
  previousSevenDays,
} from "@/lib/adaptivePlan";
import type { PlanGeneration, Tasks } from "@/types/PlanGeneration";

const recurringPlan: PlanGeneration = {
  goal: { title: "Walk", description: "Be active", target_date: "2027-01-01" },
  commitments: [
    {
      title: "Activity",
      description: "Move",
      routines: [
        {
          title: "Daily walk",
          frequency: "daily",
          days_of_week: ["M", "T", "W", "Th", "F", "S", "Su"],
          tasks: [
            {
              title: "Walk",
              description: "Walk for 20 minutes",
              estimated_minutes: 20,
              one_word_description: "walk",
              completed: false,
            },
          ],
        },
      ],
    },
  ],
};

jest.mock("@/lib/supabase", () => ({
  supabase: {
    functions: {
      invoke: jest.fn(),
    },
  },
}));

const mockedInvoke = supabase.functions.invoke as jest.Mock;

describe("adaptive daily plan generation", () => {
  beforeEach(() => {
    mockedInvoke.mockResolvedValue({
      data: { text: JSON.stringify({ summary: "Updated plan", tasks: [] }) },
      error: null,
    });
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it("includes the free-text yesterday plan feedback in the adaptive plan payload", async () => {
    await generateAdaptiveDailyPlan({
      tasks: [],
      recurringPlan,
      recurringAllowed: true,
      recentPlans: [
        {
          plan_date: "2026-08-20",
          daily_tasks: [{ title: "Walk", completed: false }],
        },
      ],
      checkIn: {
        yesterdayDifficulty: "easy",
        yesterdayDifficultyNote:
          "The plan was a little too intense for my energy.",
        energyScale: 3,
        availableTime: "30to60",
        todaysImpediments: "Traveling later today",
      },
    });

    expect(mockedInvoke).toHaveBeenCalledWith(
      "generate-ai",
      expect.objectContaining({
        body: expect.objectContaining({
          prompt: expect.stringContaining("yesterday_plan_feedback"),
        }),
      }),
    );

    const request = mockedInvoke.mock.calls[0][1];
    expect(JSON.parse(request.body.prompt).recent_plans).toEqual([
      expect.objectContaining({ plan_date: "2026-08-20" }),
    ]);
    expect(JSON.parse(request.body.prompt).recurring_plan).toEqual(
      recurringPlan,
    );
  });
});

describe("adaptive plan review", () => {
  it("uses only the seven calendar days before today, including across a year boundary", () => {
    const dates = ["2025-12-24", "2025-12-25", "2025-12-31", "2026-01-01"];
    expect(
      previousSevenDays(
        dates.map((plan_date) => ({ plan_date })),
        "2026-01-01",
      ).map((plan) => plan.plan_date),
    ).toEqual(["2025-12-25", "2025-12-31"]);
  });

  it("applies reviewed recurring changes without changing the schedule or original plan", () => {
    const change = {
      commitment_index: 0,
      routine_index: 0,
      task_index: 0,
      title: "Walk",
      description: "Walk for 10 minutes",
      estimated_minutes: 10,
      reason: "Missed several walks",
    };
    const parsed = parseAdaptivePlan(
      JSON.stringify({
        summary: "Make the walk manageable",
        tasks: [],
        recurring_changes: [change],
      }),
      [],
      recurringPlan,
    );
    const updated = applyRecurringChanges(
      recurringPlan,
      parsed.recurring_changes,
      "2026-01-01",
    );
    expect(updated.commitments[0].routines[0].tasks[0]).toMatchObject({
      description: "Walk for 10 minutes",
      estimated_minutes: 10,
      one_word_description: "walk",
    });
    expect(updated.commitments[0].routines[0].days_of_week).toEqual(
      recurringPlan.commitments[0].routines[0].days_of_week,
    );
    expect(
      recurringPlan.commitments[0].routines[0].tasks[0].estimated_minutes,
    ).toBe(20);
    expect(updated.last_recurring_adaptation_date).toBe("2026-01-01");
    expect(applyRecurringChanges(recurringPlan, [], "2026-01-01")).toEqual(
      recurringPlan,
    );
  });

  it("waits for evidence and a full week after the last recurring change", () => {
    const history = [
      { plan_date: "2026-01-07", daily_tasks: [{ completed: true }] },
      { plan_date: "2026-01-06", daily_tasks: [{ completed: false }] },
    ];
    expect(
      canAdaptRecurringPlan(recurringPlan, history.slice(0, 1), "2026-01-08"),
    ).toBe(false);
    expect(
      canAdaptRecurringPlan(
        { ...recurringPlan, last_recurring_adaptation_date: "2026-01-02" },
        history,
        "2026-01-08",
      ),
    ).toBe(false);
    expect(
      canAdaptRecurringPlan(
        { ...recurringPlan, last_recurring_adaptation_date: "2026-01-01" },
        history,
        "2026-01-08",
      ),
    ).toBe(true);
    expect(() =>
      parseAdaptivePlan(
        JSON.stringify({
          summary: "Updated",
          tasks: [],
          recurring_changes: [
            {
              commitment_index: 0,
              routine_index: 0,
              task_index: 0,
              title: "Walk",
              description: "Walk",
              estimated_minutes: 10,
              reason: "Missed",
            },
          ],
        }),
        [],
        recurringPlan,
        false,
      ),
    ).toThrow();
  });

  it("preserves completed tasks even when the model changes or omits them", () => {
    const completed: Tasks = {
      id: "done",
      title: "Walk",
      description: "Done",
      estimated_minutes: 20,
      one_word_description: "walk",
      completed: true,
      completed_at: "2026-01-01T10:00:00Z",
    };
    const response = {
      summary: "Updated",
      tasks: [
        {
          id: "done",
          title: "Changed",
          description: "Changed",
          estimated_minutes: 10,
          completed: false,
        },
      ],
      recurring_changes: [],
    };
    expect(
      parseAdaptivePlan(JSON.stringify(response), [completed], recurringPlan)
        .tasks,
    ).toEqual([completed]);
    response.tasks = [];
    expect(
      parseAdaptivePlan(JSON.stringify(response), [completed], recurringPlan)
        .tasks,
    ).toEqual([completed]);
  });

  it("rejects malformed or duplicate recurring adjustments", () => {
    const change = {
      commitment_index: 0,
      routine_index: 0,
      task_index: 0,
      title: "Walk",
      description: "Walk",
      estimated_minutes: 10,
      reason: "Missed",
    };
    for (const changes of [
      [{ ...change, task_index: 8 }],
      [change, change],
      [{ ...change, estimated_minutes: 0 }],
    ]) {
      expect(() =>
        parseAdaptivePlan(
          JSON.stringify({
            summary: "Updated",
            tasks: [],
            recurring_changes: changes,
          }),
          [],
          recurringPlan,
        ),
      ).toThrow();
    }
  });
});
