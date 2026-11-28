import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/api", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/api")>()),
  requireSession: vi.fn().mockResolvedValue({ user: { email: "owner@example.com" } }),
}));
vi.mock("@/lib/prisma", () => ({ prisma: {} }));

import { HOUSEHOLD_SCHEMA_VERSION, apiErrorBodySchema, setupRecurringResponseSchema, type HouseholdConfig } from "@splithouse/shared";
import { ApiError, requireSession } from "@/lib/api";
import { NOV_2026_CONFIG, PERSON_IDS } from "@/lib/fixtures/household";
import { prisma } from "@/lib/prisma";
import { GET } from "./route";

const REQUIRED = ["startMonth", "rentAndRooms", "people", "householdSplits"];

const PEOPLE = [
  { id: PERSON_IDS.alex, name: "Alex", whatsappE164: null, color: "TEAL", isOwner: true },
  { id: PERSON_IDS.priya, name: "Priya", whatsappE164: null, color: "BLUE", isOwner: false },
  { id: PERSON_IDS.sam, name: "Sam", whatsappE164: null, color: "ORANGE", isOwner: false },
  { id: PERSON_IDS.jordan, name: "Jordan", whatsappE164: null, color: "GREEN", isOwner: false },
];

const request = () => new Request("http://localhost/api/setup/recurring");

/** Points the mocked Prisma client at First run with one version, the start month and the given done steps. */
function useFirstRun({
  config = NOV_2026_CONFIG,
  startMonth = "2026-12",
  doneSteps = REQUIRED,
  opened = null,
}: { config?: HouseholdConfig; startMonth?: string; doneSteps?: string[]; opened?: string | null } = {}) {
  Object.assign(prisma, {
    month: { findFirst: async () => (opened ? { month: opened } : null), findUnique: async () => null },
    householdVersion: {
      findMany: async () => [{ startsFromMonth: startMonth, schemaVersion: HOUSEHOLD_SCHEMA_VERSION, config }],
    },
    setup: { findUnique: async () => ({ startMonth, doneSteps }) },
    person: { findMany: async () => PEOPLE },
  });
}

async function expectError(response: Response, status: number, code: string) {
  expect(response.status).toBe(status);
  expect(apiErrorBodySchema.parse(await response.json()).error.code).toBe(code);
}

beforeEach(() => {
  vi.stubEnv("DEV_NOW", "2026-11-29T09:00:00+08:00");
  useFirstRun();
});
afterEach(() => vi.unstubAllEnvs());

describe("GET /api/setup/recurring", () => {
  it("returns Household's Recurring tab on the first version, parsing with the shared schema", async () => {
    const response = await GET(request(), undefined);
    expect(response.status).toBe(200);
    const body = setupRecurringResponseSchema.parse(await response.json());
    expect(body).toMatchObject({
      title: "Recurring charges",
      sub: "Optional",
      save: { label: "Done", enabled: true },
      skip: { label: "Not now" },
    });
    expect(body.recurring.title).toBe("Recurring charges");
    expect(body.recurring.rows).toEqual([
      {
        chargeId: "recurring-starhub",
        initial: "P",
        name: "Priya",
        color: "BLUE",
        facts: [
          { label: "Charge", value: "Starhub" },
          { label: "Amount · due 7th", value: "$27.50" },
        ],
        actions: [{ label: "Edit", target: { kind: "edit-recurring", chargeId: "recurring-starhub" } }],
      },
    ]);
    expect(body.empty).toBeNull();
    expect(body.addMore).toEqual({ label: "Add more", target: { kind: "add-recurring" } });
  });

  it("drops the pending note and the dated subtitle, and words the remove dialog for First run", async () => {
    const body = setupRecurringResponseSchema.parse(await (await GET(request(), undefined)).json());
    expect(body.recurring.pendingNote).toBeNull();
    expect(body.recurring.sheet.datedTitle).toBeNull();
    expect(body.recurring.sheet.charges[0].removeDialog).toEqual({
      title: "Remove Starhub?",
      body: "You need to add it again if you wish to include it again.",
    });
  });

  it("lets End month start from the start month", async () => {
    useFirstRun({ startMonth: "2027-01" });
    const body = setupRecurringResponseSchema.parse(await (await GET(request(), undefined)).json());
    expect(body.recurring.sheet.endMonths[0]).toBe("2027-01");
    expect(body.recurring.sheet.endMonths).toHaveLength(36);
  });

  it("offers the primary tenant and the tenants, never the owner", async () => {
    const body = setupRecurringResponseSchema.parse(await (await GET(request(), undefined)).json());
    expect(body.recurring.sheet.people.map((p) => p.name)).toEqual(["Priya", "Sam", "Jordan"]);
  });

  it("shows People's empty card, with no Add more, and keeps Done disabled with no charge", async () => {
    useFirstRun({ config: { ...NOV_2026_CONFIG, recurring: [] } });
    const body = setupRecurringResponseSchema.parse(await (await GET(request(), undefined)).json());
    expect(body.recurring.rows).toEqual([]);
    expect(body.empty).toEqual({
      text: "No recurring charges yet",
      add: { label: "Add charge", target: { kind: "add-recurring" } },
    });
    expect(body.addMore).toBeNull();
    expect(body.save.enabled).toBe(false);
  });

  it("answers 409 splits_first before Household splits is done", async () => {
    useFirstRun({ doneSteps: ["startMonth", "rentAndRooms", "people"] });
    await expectError(await GET(request(), undefined), 409, "splits_first");
  });

  it("answers 409 setup_done once a month is open", async () => {
    useFirstRun({ opened: "2026-12" });
    await expectError(await GET(request(), undefined), 409, "setup_done");
  });

  it("answers 401 without a session", async () => {
    vi.mocked(requireSession).mockRejectedValueOnce(new ApiError(401, "unauthorized", "Sign in first."));
    expect((await GET(request(), undefined)).status).toBe(401);
  });
});
