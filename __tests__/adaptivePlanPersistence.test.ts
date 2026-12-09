import {
  createOrUpdateLatentPlan,
  getRecentDailyPlans,
  updateRecurringPlan,
} from "@/lib/db";
import { applyRecurringChanges } from "@/lib/adaptivePlan";
import type { PlanGeneration } from "@/types/PlanGeneration";
import { supabase } from "@/lib/supabase";

jest.mock("@/lib/supabase", () => ({
  supabase: {
    auth: { getUser: jest.fn() },
    from: jest.fn(),
  },
}));

const plan: PlanGeneration = {
  goal: { title: "Walk", description: "Move", target_date: "2027-01-01" },
  commitments: [
    {
      title: "Activity",
      description: "Move",
      routines: [
        {
          title: "Walk",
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

const updated = applyRecurringChanges(
  plan,
  [
    {
      commitment_index: 0,
      routine_index: 0,
      task_index: 0,
      title: "Walk",
      description: "Walk for 10 minutes",
      estimated_minutes: 10,
      reason: "Missed walks",
    },
  ],
  "2026-01-01",
);

beforeEach(() => {
  jest.clearAllMocks();
  (supabase.auth.getUser as jest.Mock).mockResolvedValue({
    data: { user: { id: "user-1" } },
  });
});

it("saves the reviewed plan and builds future task pools from its updated tasks", async () => {
  const builder = {
    update: jest.fn().mockReturnThis(),
    upsert: jest.fn().mockReturnThis(),
    eq: jest.fn().mockReturnThis(),
    select: jest.fn().mockReturnThis(),
    maybeSingle: jest
      .fn()
      .mockResolvedValue({ data: { id: "plan-1" }, error: null }),
    single: jest.fn().mockResolvedValue({ data: {}, error: null }),
  };
  (supabase.from as jest.Mock).mockReturnValue(builder);

  await updateRecurringPlan("plan-1", plan, updated);
  expect(supabase.from).toHaveBeenCalledWith("ai_plans");
  expect(builder.update).toHaveBeenCalledWith({ plan_json: updated });
  expect(builder.eq).toHaveBeenCalledWith("plan_json", JSON.stringify(plan));

  await createOrUpdateLatentPlan(updated);
  expect(supabase.from).toHaveBeenCalledWith("user_latent_plans");
  expect(builder.upsert).toHaveBeenCalledWith(
    expect.objectContaining({
      weekly_task_pool: [
        expect.objectContaining({
          title: "Walk",
          description: "Walk for 10 minutes",
          estimated_minutes: 10,
          allowed_days: plan.commitments[0].routines[0].days_of_week,
        }),
      ],
    }),
    expect.anything(),
  );
});

it("rejects a recurring update if the active plan changed elsewhere", async () => {
  const builder = {
    update: jest.fn().mockReturnThis(),
    eq: jest.fn().mockReturnThis(),
    select: jest.fn().mockReturnThis(),
    maybeSingle: jest.fn().mockResolvedValue({ data: null, error: null }),
  };
  (supabase.from as jest.Mock).mockReturnValue(builder);
  await expect(updateRecurringPlan("plan-1", plan, updated)).rejects.toThrow(
    "recurring plan changed",
  );
});

it("uses the latest version per day and preserves completion and task details", async () => {
  const builder = {
    select: jest.fn().mockReturnThis(),
    eq: jest.fn().mockReturnThis(),
    gte: jest.fn().mockReturnThis(),
    lte: jest.fn().mockReturnThis(),
    order: jest.fn(),
  };
  builder.order.mockReturnValueOnce(builder).mockResolvedValueOnce({
    data: [
      {
        plan_date: "2026-01-01",
        daily_tasks: [
          {
            title: "Walk",
            description: "10 minutes",
            estimated_minutes: 10,
            completed: true,
          },
        ],
      },
      {
        plan_date: "2026-01-01",
        daily_tasks: [{ title: "Old walk", completed: false }],
      },
      {
        plan_date: "2025-12-31",
        daily_tasks: [
          {
            title: "Walk",
            description: "20 minutes",
            estimated_minutes: 20,
            completed: false,
          },
        ],
      },
    ],
    error: null,
  });
  (supabase.from as jest.Mock).mockReturnValue(builder);
  const plans = await getRecentDailyPlans("user-1");
  expect(plans).toHaveLength(2);
  expect(plans[0].daily_tasks).toEqual([
    {
      title: "Walk",
      description: "10 minutes",
      estimated_minutes: 10,
      completed: true,
    },
  ]);
  expect(plans[1].daily_tasks[0].completed).toBe(false);
});
