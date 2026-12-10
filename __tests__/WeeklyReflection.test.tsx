import React, { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import WeeklyReflection from "@/app/modal";
import { getActivePlan, getRecentDailyPlans, getWeeklyCheckIns } from "@/lib/db";

jest.mock("react-native", () => ({
  Platform: { select: (values: { default: unknown }) => values.default },
  StyleSheet: { create: (styles: unknown) => styles },
  ScrollView: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  View: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  Text: ({ children }: { children: React.ReactNode }) => <span>{children}</span>,
  TouchableOpacity: ({ children }: { children: React.ReactNode }) => <button>{children}</button>,
}));
jest.mock("react-native-safe-area-context", () => ({
  SafeAreaView: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));
jest.mock("expo-router", () => ({
  useRouter: () => ({ push: jest.fn() }),
  useFocusEffect: (callback: () => void) => {
    const React = jest.requireActual<typeof import("react")>("react");
    React.useEffect(callback, [callback]);
  },
}));
jest.mock("@/lib/db", () => ({
  getActivePlan: jest.fn(),
  getRecentDailyPlans: jest.fn(),
  getWeeklyCheckIns: jest.fn(),
}));
jest.mock("@/components/ui/Button", () => () => null);
jest.mock("@/components/ui/Loader", () => () => null);

describe("weekly reflection empty activity", () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
    jest.useFakeTimers().setSystemTime(new Date("2026-08-17T12:00:00"));
    (getActivePlan as jest.Mock).mockResolvedValue(null);
    (getWeeklyCheckIns as jest.Mock).mockResolvedValue([]);
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(async () => {
    await act(async () => root.unmount());
    container.remove();
    jest.useRealTimers();
    jest.clearAllMocks();
  });

  it("shows missing data rather than 0% or a fabricated win for an empty week", async () => {
    (getRecentDailyPlans as jest.Mock).mockResolvedValue([]);
    await act(async () => root.render(<WeeklyReflection />));

    expect(container.textContent).toContain("No tasks were planned this week");
    expect(container.textContent).toContain("No tasks planned");
    expect(container.textContent).toContain("No completed tasks to celebrate");
    expect(container.textContent).not.toContain("0%");
    expect(container.textContent).not.toContain("consistent rhythm");
    expect(container.textContent).not.toContain("Compared with last week");
  });

  it("distinguishes days with uncompleted tasks from days without planned tasks", async () => {
    (getRecentDailyPlans as jest.Mock).mockResolvedValue([{
      plan_date: "2026-08-10",
      daily_tasks: [{ title: "Read", completed: false }],
    }]);
    await act(async () => root.render(<WeeklyReflection />));

    expect(container.textContent).toContain("0 of 1 tasks completed");
    expect(container.textContent).toContain("No completed tasks to celebrate");
    expect(container.textContent).toContain("No planned tasks were completed");
    expect(container.textContent).not.toContain("consistent rhythm");
    const days = Array.from(container.querySelectorAll("span"))
      .filter((element) => element.textContent === "Mon" || element.textContent === "Tue");
    expect(days[0].parentElement?.textContent).toBe("Mon0%");
    expect(days[1].parentElement?.textContent).toBe("Tue—");
  });
});
