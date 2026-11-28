import { describe, expect, it } from "vitest";
import { setupResponseSchema, type SetupStepId } from "@splithouse/shared";
import { buildWelcome } from "./build-welcome";

const REQUIRED: SetupStepId[] = ["startMonth", "rentAndRooms", "people", "householdSplits"];
const states = (done: SetupStepId[]) => buildWelcome(done).rows.map((r) => r.state);

describe("buildWelcome", () => {
  it("draws `empty`: no progress, Start month current, later rows disabled, no link", () => {
    const welcome = setupResponseSchema.parse(buildWelcome([]));
    expect(welcome.heading).toBe("Set up your household");
    expect(welcome.intro).toBe(
      "Tell the app who lives here and what everyone pays. You only do this once.",
    );
    expect(welcome.progress).toBeNull();
    expect(welcome.rows.map((r) => [r.number, r.title, r.optional])).toEqual([
      ["1", "Start month", false],
      ["2", "Rent & rooms", false],
      ["3", "People", false],
      ["4", "Household splits", false],
      ["5", "Recurring charges", true],
      ["6", "Custom messages", true],
      ["7", "Reminders", true],
    ]);
    expect(welcome.rows.map((r) => r.detail)).toEqual([
      "Choose the first month you want to track",
      "Rent, due dates and rooms",
      "Add your fellow tenants and their information",
      "How you split household charges",
      "Any recurring monthly charges for the people in the household, if any",
      "Personalize your messages for each tenant if you wish",
      "A heads-up on bill day and when a payment is overdue",
    ]);
    expect(states([])).toEqual(["current", "disabled", "disabled", "disabled", "disabled", "disabled", "disabled"]);
    expect(welcome.primary).toEqual({ label: "Enter starting month", target: { kind: "start-month" } });
    expect(welcome.secondary).toBeNull();
  });

  it("draws `started`: one of seven done, Continue to Rent & rooms", () => {
    const welcome = buildWelcome(["startMonth"]);
    expect(welcome.progress).toEqual({
      text: "1 of 7 steps done",
      note: null,
      done: 1,
      segments: [
        { optional: false, done: true },
        { optional: false, done: false },
        { optional: false, done: false },
        { optional: false, done: false },
        { optional: true, done: false },
        { optional: true, done: false },
        { optional: true, done: false },
      ],
    });
    expect(states(["startMonth"])).toEqual(["done", "current", "disabled", "disabled", "disabled", "disabled", "disabled"]);
    expect(welcome.primary).toEqual({ label: "Continue: Rent & rooms", target: { kind: "edit-home" } });
    expect(welcome.secondary).toBeNull();
  });

  it("draws `progress`: three done, Continue to Household splits", () => {
    const welcome = buildWelcome(["startMonth", "rentAndRooms", "people"]);
    expect(welcome.heading).toBe("Set up your household");
    expect(welcome.progress?.text).toBe("3 of 7 steps done");
    expect(welcome.primary).toEqual({ label: "Continue: Household splits", target: { kind: "edit-splits" } });
  });

  it("draws the required steps done: Continue to Recurring charges or skip it with Not now, with its own intro", () => {
    const welcome = setupResponseSchema.parse(buildWelcome(REQUIRED));
    expect(welcome.heading).toBe("Your household is set up");
    expect(welcome.intro).toBe(
      "Recurring charges, custom messages and reminders are optional. You can change them any time in Household and Settings.",
    );
    expect(welcome.progress?.text).toBe("4 of 7 steps done");
    expect(states(REQUIRED)).toEqual(["done", "done", "done", "done", "current", "disabled", "disabled"]);
    expect(welcome.primary).toEqual({ label: "Continue: Recurring charges", target: { kind: "setup-recurring" } });
    expect(welcome.secondary).toEqual({ label: "Not now", target: { kind: "skip-step", step: "recurring" } });
  });

  it("draws `optional` once Recurring charges is done or skipped: Continue to Custom messages or skip it", () => {
    const done: SetupStepId[] = [...REQUIRED, "recurring"];
    const welcome = setupResponseSchema.parse(buildWelcome(done));
    expect(welcome.heading).toBe("Your household is set up");
    expect(welcome.intro).toBe("Custom messages and reminders are optional. You can change both any time in Settings.");
    expect(welcome.progress?.text).toBe("5 of 7 steps done");
    expect(states(done)).toEqual(["done", "done", "done", "done", "done", "current", "disabled"]);
    expect(welcome.primary).toEqual({ label: "Continue: Custom messages", target: { kind: "setup-messages" } });
    expect(welcome.secondary).toEqual({ label: "Not now", target: { kind: "skip-step", step: "messages" } });
  });

  it("draws `messagesDone`: Continue to Reminders or skip it with Not now", () => {
    const done: SetupStepId[] = [...REQUIRED, "recurring", "messages"];
    const welcome = setupResponseSchema.parse(buildWelcome(done));
    expect(welcome.heading).toBe("Your household is set up");
    expect(welcome.intro).toBe("Reminders are optional. You can change them any time in Settings.");
    expect(welcome.progress).toMatchObject({ text: "6 of 7 steps done", note: null, done: 6 });
    expect(states(done)).toEqual(["done", "done", "done", "done", "done", "done", "current"]);
    expect(welcome.primary).toEqual({ label: "Continue: Reminders", target: { kind: "setup-reminders" } });
    expect(welcome.secondary).toEqual({ label: "Not now", target: { kind: "skip-step", step: "reminders" } });
  });

  it("draws `allDone`: Finish setup, with no link under it", () => {
    const welcome = setupResponseSchema.parse(buildWelcome([...REQUIRED, "recurring", "messages", "reminders"]));
    expect(welcome.heading).toBe("You’re all set");
    expect(welcome.intro).toBe("Everything is set up. Next, upload your utilities bill if you have one already.");
    expect(welcome.progress).toMatchObject({ text: "All steps done", note: "Optional steps included", done: 7 });
    expect(welcome.progress?.segments.every((s) => s.done)).toBe(true);
    expect(welcome.rows.every((r) => r.state === "done")).toBe(true);
    expect(welcome.primary).toEqual({ label: "Finish setup", target: { kind: "finish" } });
    expect(welcome.secondary).toBeNull();
  });

  it("gives each row its own target", () => {
    expect(buildWelcome([]).rows.map((r) => r.target.kind)).toEqual([
      "start-month",
      "edit-home",
      "setup-people",
      "edit-splits",
      "setup-recurring",
      "setup-messages",
      "setup-reminders",
    ]);
  });
});
