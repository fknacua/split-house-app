import { describe, expect, it } from "vitest";
import { doneStepsOf, requiredStepsDone, requireStepsBefore } from "./steps";

describe("doneStepsOf", () => {
  it("keeps known steps in step order, once each", () => {
    expect(doneStepsOf(["people", "reminders", "startMonth", "retiredStep", "people", "rentAndRooms"])).toEqual([
      "startMonth",
      "rentAndRooms",
      "people",
      "reminders",
    ]);
  });
});

describe("requiredStepsDone", () => {
  it("needs the four required steps, not Custom messages or Reminders", () => {
    expect(requiredStepsDone(["startMonth", "rentAndRooms", "people"])).toBe(false);
    expect(requiredStepsDone(["startMonth", "rentAndRooms", "people", "householdSplits"])).toBe(true);
  });
});

describe("requireStepsBefore", () => {
  it("allows Start month with nothing done", () => {
    expect(() => requireStepsBefore("startMonth", [])).not.toThrow();
  });

  it.each([
    ["rentAndRooms", [], "start_month_first", "Choose the start month first."],
    ["people", ["startMonth"], "rooms_first", "Save Rent & rooms first."],
    ["householdSplits", ["startMonth", "rentAndRooms"], "people_first", "Save people first."],
    ["recurring", ["startMonth", "rentAndRooms", "people"], "splits_first", "Save Household splits first."],
    [
      "messages",
      ["startMonth", "rentAndRooms", "people", "householdSplits"],
      "recurring_first",
      "Finish or skip Recurring charges first.",
    ],
    [
      "reminders",
      ["startMonth", "rentAndRooms", "people", "householdSplits", "recurring"],
      "messages_first",
      "Save or skip Custom messages first.",
    ],
  ] as const)("refuses %s with the first earlier step not done", (step, done, code, message) => {
    expect(() => requireStepsBefore(step, done)).toThrow(expect.objectContaining({ status: 409, code, message }));
  });

  it("allows Recurring charges once the four required steps are done", () => {
    expect(() => requireStepsBefore("recurring", ["startMonth", "rentAndRooms", "people", "householdSplits"])).not.toThrow();
  });

  it("allows Custom messages once Recurring charges is done or skipped", () => {
    expect(() =>
      requireStepsBefore("messages", ["startMonth", "rentAndRooms", "people", "householdSplits", "recurring"]),
    ).not.toThrow();
  });

  it("allows Reminders once Custom messages is done or skipped", () => {
    expect(() =>
      requireStepsBefore("reminders", ["startMonth", "rentAndRooms", "people", "householdSplits", "recurring", "messages"]),
    ).not.toThrow();
  });
});
