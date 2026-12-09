import React, { act } from "react";
import { createRoot, Root } from "react-dom/client";
import PlanScreen from "@/app/plan";
import { getActivePlan, saveGeneratedPlan } from "@/lib/db";

jest.mock("react-native", () => {
  const React = jest.requireActual<typeof import("react")>("react");
  return {
    Alert: { alert: jest.fn() },
    Platform: { OS: "web", select: (values: { default: unknown }) => values.default },
    StyleSheet: { create: (styles: unknown) => styles, hairlineWidth: 1 },
    View: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
    KeyboardAvoidingView: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
    ScrollView: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
    Text: ({ children }: { children: React.ReactNode }) => <span>{children}</span>,
    TouchableOpacity: ({ children, onPress, accessibilityLabel, disabled }: any) => (
      <button onClick={onPress} aria-label={accessibilityLabel} disabled={disabled}>{children}</button>
    ),
    TextInput: ({ value, onChangeText, accessibilityLabel, placeholder }: any) => (
      <input value={value} onChange={(event) => onChangeText(event.target.value)} aria-label={accessibilityLabel} placeholder={placeholder} />
    ),
  };
});
jest.mock("react-native-safe-area-context", () => ({
  SafeAreaView: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));
jest.mock("@expo/vector-icons/MaterialCommunityIcons", () => () => null);
jest.mock("expo-router", () => ({ useRouter: () => ({ back: jest.fn(), push: jest.fn() }) }));
jest.mock("@/lib/ProfileContext", () => ({ useProfile: () => ({ user: { id: "user-1" } }) }));
jest.mock("@/lib/db", () => ({ getActivePlan: jest.fn(), saveGeneratedPlan: jest.fn() }));
jest.mock("@/components/ui/Loader", () => () => null);

const plan = {
  goal: { title: "Run", description: "Get moving", target_date: "2027-01-01" },
  commitments: [{
    title: "Training",
    description: "Run regularly",
    routines: [{
      title: "Runs",
      frequency: "daily",
      days_of_week: ["M"],
      tasks: [{
        title: "Easy run",
        description: "Run gently",
        estimated_minutes: 20,
        one_word_description: "Run",
        completed: false,
      }],
    }],
  }],
};

describe("Your plan tasks", () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(async () => {
    (globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
    (getActivePlan as jest.Mock).mockResolvedValue({ plan_json: plan });
    (saveGeneratedPlan as jest.Mock).mockResolvedValue(undefined);
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
    await act(async () => root.render(<PlanScreen />));
  });

  afterEach(async () => {
    await act(async () => root.unmount());
    container.remove();
    jest.clearAllMocks();
  });

  it("edits a compact task and saves the edited plan", async () => {
    expect(container.querySelector('[aria-label="Task title"]')).toBeNull();
    await act(async () => {
      (container.querySelector('[aria-label="Edit Easy run"]') as HTMLButtonElement).click();
    });

    const title = container.querySelector('[aria-label="Task title"]') as HTMLInputElement;
    await act(async () => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(title, "Long run");
      title.dispatchEvent(new Event("input", { bubbles: true }));
    });
    await act(async () => {
      (container.querySelector('[aria-label="Done editing Long run"]') as HTMLButtonElement).click();
    });
    expect(container.querySelector('[aria-label="Task title"]')).toBeNull();

    await act(async () => {
      (container.querySelector('[aria-label="Save changes"]') as HTMLButtonElement).click();
    });
    expect(saveGeneratedPlan).toHaveBeenCalledWith(
      "user-1",
      expect.objectContaining({
        commitments: [expect.objectContaining({
          routines: [expect.objectContaining({
            tasks: [expect.objectContaining({ title: "Long run" })],
          })],
        })],
      }),
    );
  });

  it("opens a new task for editing and prevents saving it while invalid", async () => {
    await act(async () => {
      (container.querySelector('[aria-label="Add task"]') as HTMLButtonElement).click();
    });
    expect(container.querySelector('[aria-label="Task title"]')).not.toBeNull();
    await act(async () => {
      (container.querySelector('[aria-label="Done editing untitled task"]') as HTMLButtonElement).click();
    });
    expect(container.textContent).toContain("Title is required");
    expect(container.textContent).toContain("Description is required");

    await act(async () => {
      (container.querySelector('[aria-label="Save changes"]') as HTMLButtonElement).click();
    });
    expect(saveGeneratedPlan).not.toHaveBeenCalled();
  });
});
