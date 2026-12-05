import "dotenv/config";
import { parseArgs } from "node:util";
import { prisma } from "@/lib/prisma";
import { openMonthIfNeeded } from "@/lib/month-open";
import { HOUSEHOLD_SCHEMA_VERSION, type MessageTemplates, type PersonColor } from "@splithouse/shared";
import { DEFAULT_MESSAGE_TEMPLATES } from "@/lib/messages/default-templates";
import { JAN_2027_CONFIG, NOV_2026_CONFIG, PERSON_IDS, ROOM_IDS, VERSION_A_CONFIG } from "@/lib/fixtures/household";
import {
  buildAirconCharges,
  buildMonthCharges,
  buildPersonalOneOffCharge,
  buildSharedOneOffCharges,
  buildUtilitiesCharges,
  type EngineCharge,
} from "@/lib/split/engine";
import { BILL_FIXTURE } from "@/lib/fixtures/bill";
import { generateBillFixturePdf } from "@/lib/fixtures/generate-bill-pdf";
import { countPdfPages } from "@/services/bill/read-bill.service";
import { correctionFields, type CorrectionFields } from "@/lib/corrections/correction-fields";
import { NOTIFICATION_GROUP_ROWS, NOTIFICATION_TYPE_ROWS } from "@/lib/notifications/rows";

// Fictional household (see "SplitHouse — Data Model.md", "Fixtures", in the
// split-house-app-docs repo). Dev branch only: refuses to run against production. Always wipes the domain
// tables first (never the Better Auth tables) and reseeds, so it is safe to
// rerun — `npm run seed:reset` is just this script.
if (process.env.NODE_ENV === "production") {
  console.error("Refusing to seed: NODE_ENV is production.");
  process.exit(1);
}

/**
 * The Home states the seed can set up for the current month. Aug to Oct 2026 are the
 * same in every scenario. `devNow` is the `DEV_NOW` to use with it. Later Phase 5
 * steps add their scenarios here.
 */
const SCENARIOS = {
  // October is not created and only Aug and Sep are seeded: Home's first request on 1 Oct opens
  // October, so a bill for October can be uploaded.
  uploadOct: { devNow: "2026-10-01T09:00:00+08:00" },
  // November is not created: Home's first request on 1 Nov opens it.
  upload: { devNow: "2026-11-01T09:00:00+08:00" },
  // November is not created either; it has an unsaved bill draft waiting.
  draft: { devNow: "2026-11-01T09:00:00+08:00" },
  // November is open with its bill saved and utilities charges built, and no message sent.
  unsent: { devNow: "2026-11-01T09:00:00+08:00" },
  // As unsent, with the monthly messages opened on 2 Nov, Jordan's rent nudged, and a few payments in.
  collecting: { devNow: "2026-11-03T09:00:00+08:00" },
  // As collecting a day later: Jordan's rent is paid and his utilities are due today.
  dueToday: { devNow: "2026-11-04T09:00:00+08:00" },
  // As collecting a week on: everyone's utilities are paid, so the bill is fully collected, but it
  // is not marked paid yet.
  fullyCollected: { devNow: "2026-11-10T09:00:00+08:00" },
  // As collecting, but every charge is paid and the bill is marked paid.
  settled: { devNow: "2026-11-29T09:00:00+08:00" },
  // As settled, then a shared fridge repair (Equal, due 24 Nov) added on 21 Nov, after the messages went out: Priya
  // (with Sam's share, collected through her) and Jordan are unsent again (Phase 13B).
  addedAfterSend: { devNow: "2026-11-21T12:00:00+08:00" },
  // As unsent, plus aircon servicing ($110, due 20 Nov) added on 1 Nov before any message: its rows wait for the
  // first message with the utilities, so they read Not sent too (Phase 13B.4).
  addChargeFirstRound: { devNow: "2026-11-01T12:00:00+08:00" },
  // As collecting, with one of each Add charge kind saved on 1 Nov, before the 2 Nov messages (Phase 13B.3): aircon
  // servicing ($110, by units), a fridge repair ($120, Per share), a cleaning fee ($90, Custom: Sam at $0) and Sam's
  // replacement key ($8.20, Personal, collected through Priya, due 2 Nov so already overdue).
  addChargeSaved: { devNow: "2026-11-03T09:00:00+08:00" },
  // As upload, plus a December 2026 version that no month has opened: saved values not in effect yet.
  householdUpcoming: { devNow: "2026-11-03T09:00:00+08:00" },
  // As upload, but Room 3 is part of the landlord rent, so everyone is in the Rent row's total.
  householdRoom3InTotal: { devNow: "2026-11-03T09:00:00+08:00" },
  // First run (Welcome, 11.3): no month is open. See FIRST_RUN_STEPS for the steps each one has done.
  firstRunEmpty: { devNow: "2026-11-08T09:00:00+08:00" },
  firstRunStarted: { devNow: "2026-11-08T09:00:00+08:00" },
  firstRunProgress: { devNow: "2026-11-08T09:00:00+08:00" },
  // Every required step done: Recurring charges next, with the fixture's Starhub charge on the first version (16.5.1).
  firstRunRequired: { devNow: "2026-11-08T09:00:00+08:00" },
  // As firstRunRequired with Recurring charges done, plus Jordan’s custom Monthly breakdown template (Custom messages
  // `custom`, 11.7).
  firstRunCustom: { devNow: "2026-11-08T09:00:00+08:00" },
  // As firstRunCustom, with Custom messages saved: Welcome's `messagesDone`, Reminders next (14.11).
  firstRunMessagesDone: { devNow: "2026-11-08T09:00:00+08:00" },
  firstRunAllDone: { devNow: "2026-11-08T09:00:00+08:00" },
} as const;

type ScenarioName = keyof typeof SCENARIOS;

/**
 * The First run scenarios and the Welcome steps each has done. `firstRunEmpty` is a wiped database
 * with no household; once Rent & rooms is done the household is the fixture's, as one first
 * version starting in the start month, with no month opened from it.
 */
const FIRST_RUN_STEPS: Partial<Record<keyof typeof SCENARIOS, string[]>> = {
  firstRunEmpty: [],
  firstRunStarted: ["startMonth"],
  firstRunProgress: ["startMonth", "rentAndRooms", "people"],
  firstRunRequired: ["startMonth", "rentAndRooms", "people", "householdSplits"],
  firstRunCustom: ["startMonth", "rentAndRooms", "people", "householdSplits", "recurring"],
  firstRunMessagesDone: ["startMonth", "rentAndRooms", "people", "householdSplits", "recurring", "messages"],
  firstRunAllDone: ["startMonth", "rentAndRooms", "people", "householdSplits", "recurring", "messages", "reminders"],
};

/** The First run scenarios with Jordan’s custom Monthly breakdown template. Custom messages is only saved with one. */
const FIRST_RUN_CUSTOM: readonly ScenarioName[] = ["firstRunCustom", "firstRunMessagesDone", "firstRunAllDone"];

/** The start month saved in every First run scenario past `firstRunEmpty`: this month. */
const FIRST_RUN_START_MONTH = "2026-11";


function parseScenario(): ScenarioName {
  const { values } = parseArgs({ options: { scenario: { type: "string", default: "upload" } } });
  const name = values.scenario;
  if (!name || !(name in SCENARIOS)) {
    console.error(`Unknown scenario "${name}". Use one of: ${Object.keys(SCENARIOS).join(", ")}.`);
    process.exit(1);
  }
  return name as ScenarioName;
}

const scenario = parseScenario();

const PERSON_NAMES: Record<string, string> = {
  [PERSON_IDS.alex]: "Alex",
  [PERSON_IDS.priya]: "Priya",
  [PERSON_IDS.sam]: "Sam",
  [PERSON_IDS.jordan]: "Jordan",
};

const PERSON_COLORS: Record<string, PersonColor> = {
  [PERSON_IDS.alex]: "TEAL",
  [PERSON_IDS.priya]: "BLUE",
  [PERSON_IDS.sam]: "ORANGE",
  [PERSON_IDS.jordan]: "GREEN",
};

// Every saved bill gets the synthetic two-page fixture PDF (invented values, nothing from a real
// bill), so Open on View bill shows a real document. Its values do not match each month's bill.
const SAMPLE_PDF = new Uint8Array(await generateBillFixturePdf());
const SAMPLE_PDF_PAGES = await countPdfPages(SAMPLE_PDF);

async function wipeDomainTables() {
  await prisma.messageEvent.deleteMany();
  await prisma.charge.deleteMany();
  await prisma.chargeGroup.deleteMany();
  await prisma.idempotentRequest.deleteMany();
  await prisma.billFile.deleteMany();
  await prisma.bill.deleteMany();
  await prisma.billDraft.deleteMany();
  await prisma.month.deleteMany();
  await prisma.householdVersion.deleteMany();
  await prisma.messageTemplates.deleteMany();
  await prisma.person.deleteMany();
  await resetNotificationRows();
  await prisma.setup.deleteMany();
}

/**
 * Clears the event FYIs and puts the notification switches and types back as the migration seeds them, so a reset
 * starts with the default switches.
 */
async function resetNotificationRows() {
  await prisma.notificationEvent.deleteMany();
  await prisma.notificationType.deleteMany();
  await prisma.notificationGroup.deleteMany();
  await prisma.notificationGroup.createMany({ data: [...NOTIFICATION_GROUP_ROWS] });
  await prisma.notificationType.createMany({ data: [...NOTIFICATION_TYPE_ROWS] });
}

async function seedPeople() {
  for (const [personId, name] of Object.entries(PERSON_NAMES)) {
    await prisma.person.create({
      data: {
        id: personId,
        name,
        whatsappE164: personId === PERSON_IDS.alex ? null : "+6581234567",
        color: PERSON_COLORS[personId],
        isOwner: personId === PERSON_IDS.alex,
      },
    });
  }
}

type ChargeInsert = Omit<EngineCharge, "category"> & {
  category: EngineCharge["category"] | "CORRECTION";
  month: string;
  householdVersionId: string;
  billId?: string;
  chargeGroupId?: string;
  /** What a `CORRECTION` fixes, from {@link correctionFields}. */
  corrects?: CorrectionFields;
  createdAt?: string;
  paidCents?: number;
  paidOn?: string;
  paidByPersonId?: string;
};

async function insertCharge(c: ChargeInsert) {
  return prisma.charge.create({
    data: {
      month: c.month,
      personId: c.personId,
      payViaPersonId: c.payViaPersonId,
      category: c.category,
      label: c.label,
      amountCents: c.amountCents,
      dueDate: c.dueDate ? new Date(c.dueDate) : null,
      billId: c.billId ?? null,
      chargeGroupId: c.chargeGroupId ?? null,
      correctsChargeId: c.corrects?.correctsChargeId ?? null,
      correctsMonth: c.corrects?.correctsMonth ?? null,
      correctsCategory: c.corrects?.correctsCategory ?? null,
      ...(c.createdAt ? { createdAt: new Date(c.createdAt) } : {}),
      householdVersionId: c.householdVersionId,
      paidCents: c.paidCents ?? null,
      paidOn: c.paidOn ? new Date(c.paidOn) : null,
      paidByPersonId: c.paidByPersonId ?? null,
    },
  });
}

function payerFor(c: { personId: string; payViaPersonId: string | null }): string {
  return c.payViaPersonId ?? c.personId;
}

/** Sample Electricity, Gas and Water lines that add up to a past month's Current Charges. */
function sampleLines(currentChargesCents: number) {
  const electricity = Math.round(currentChargesCents * 0.65);
  const gas = Math.round(currentChargesCents * 0.1);
  return [
    { label: "Electricity", cents: electricity },
    { label: "Gas", cents: gas },
    { label: "Water", cents: currentChargesCents - electricity - gas },
  ];
}

interface PastMonthResult {
  rentAndRecurring: Awaited<ReturnType<typeof insertCharge>>[];
  utilities: Awaited<ReturnType<typeof insertCharge>>[];
  billId: string;
}

async function seedPastMonth(
  month: string,
  householdVersionId: string,
  billingPeriod: { start: string; end: string; dueDate: string; currentChargesCents: number },
): Promise<PastMonthResult> {
  const bill = await prisma.bill.create({
    data: {
      month,
      currentChargesCents: billingPeriod.currentChargesCents,
      billingPeriodStart: new Date(billingPeriod.start),
      billingPeriodEnd: new Date(billingPeriod.end),
      dueDate: new Date(billingPeriod.dueDate),
      lines: sampleLines(billingPeriod.currentChargesCents),
      parseStatus: "PARSED",
      createdAt: new Date(`${month}-02T10:00:00+08:00`),
      file: {
        create: {
          filename: `${month}-sample-bill.pdf`,
          mimeType: "application/pdf",
          sizeBytes: SAMPLE_PDF.byteLength,
          pageCount: SAMPLE_PDF_PAGES,
          bytes: SAMPLE_PDF,
        },
      },
    },
  });

  const rentAndRecurring = await Promise.all(
    buildMonthCharges(VERSION_A_CONFIG, month).map((c) =>
      insertCharge({ ...c, month, householdVersionId }),
    ),
  );
  const utilities = await Promise.all(
    buildUtilitiesCharges(VERSION_A_CONFIG, { month, currentChargesCents: billingPeriod.currentChargesCents }).map(
      (c) => insertCharge({ ...c, month, householdVersionId, billId: bill.id }),
    ),
  );

  return { rentAndRecurring, utilities, billId: bill.id };
}

async function markPaid(chargeId: string, personId: string, paidOn: string) {
  const charge = await prisma.charge.findUniqueOrThrow({ where: { id: chargeId } });
  await prisma.charge.update({
    where: { id: chargeId },
    data: { paidCents: charge.amountCents, paidOn: new Date(paidOn), paidByPersonId: personId },
  });
}

/**
 * Stores Add charge charges as its save does: a ChargeGroup for a shared one (none for Personal) and its charges,
 * added at `createdAt`.
 */
async function seedAddCharge(
  householdVersionId: string,
  createdAt: string,
  charges: EngineCharge[],
  group: { splitMethod: "EQUAL" | "PER_SHARE" | "PER_UNIT" | "CUSTOM"; totalCents: number } | null,
) {
  const saved = group ? await prisma.chargeGroup.create({ data: { scope: "SHARED", ...group } }) : null;
  for (const c of charges) {
    await insertCharge({ ...c, month: "2026-11", householdVersionId, chargeGroupId: saved?.id, createdAt });
  }
}

async function markBillPaid(billId: string, paidOn: string) {
  const bill = await prisma.bill.findUniqueOrThrow({ where: { id: billId } });
  await prisma.bill.update({
    where: { id: billId },
    data: { paidCents: bill.currentChargesCents, paidOn: new Date(paidOn) },
  });
}

async function seedMonthlyMessage(month: string, personId: string, chargeId: string, openedAt: string) {
  await prisma.messageEvent.create({
    data: {
      month,
      personId,
      kind: "MONTHLY",
      chargeId,
      renderedText: `Hi ${PERSON_NAMES[personId]}! Eto na yung breakdown for ${month}. (seed placeholder text)`,
      openedAt: new Date(openedAt),
    },
  });
}

/** A person's September utilities charge, the one October's corrections fix. */
function septemberUtilities(personId: string) {
  return prisma.charge.findFirstOrThrow({ where: { month: "2026-09", personId, category: "UTILITIES" } });
}

/**
 * October 2026: one late-paid charge, one unpaid, plus September's correction. Left out of the
 * `uploadOct` scenario, where it is 1 Oct and Home opens October itself.
 */
async function seedOctober(versionAId: string) {
  await prisma.month.create({ data: { month: "2026-10", householdVersionId: versionAId, openedAt: new Date("2026-10-01T09:00:00+08:00") } });
  const oct = await seedPastMonth("2026-10", versionAId, {
    start: "2026-09-16",
    end: "2026-10-15",
    dueDate: "2026-10-25",
    currentChargesCents: 42800,
  });
  const samRent = oct.rentAndRecurring.find((c) => c.personId === PERSON_IDS.sam)!;
  await markPaid(samRent.id, PERSON_IDS.sam, "2026-10-29"); // paid late, in full
  const jordanRent = oct.rentAndRecurring.find((c) => c.personId === PERSON_IDS.jordan)!;
  // left unpaid on purpose
  for (const charge of [...oct.rentAndRecurring, ...oct.utilities]) {
    if (charge.id === samRent.id || charge.id === jordanRent.id) continue;
    await markPaid(charge.id, payerFor(charge), "2026-10-18");
  }
  for (const personId of [PERSON_IDS.priya, PERSON_IDS.sam, PERSON_IDS.jordan]) {
    const charge = [...oct.rentAndRecurring, ...oct.utilities].find((c) => c.personId === personId);
    if (charge) await seedMonthlyMessage("2026-10", personId, charge.id, "2026-10-02T10:00:00+08:00");
  }
  await prisma.messageEvent.create({
    data: {
      month: "2026-10",
      personId: PERSON_IDS.jordan,
      kind: "NUDGE",
      chargeId: jordanRent.id,
      renderedText: `Hi ${PERSON_NAMES[PERSON_IDS.jordan]}! Paalala lang, yung Rent for 2026-10 ay due na. (seed placeholder text)`,
      openedAt: new Date("2026-10-27T18:00:00+08:00"),
    },
  });
  // A shortfall found later in Jordan's September utilities, corrected in October.
  const jordanSepUtilities = await septemberUtilities(PERSON_IDS.jordan);
  await insertCharge({
    personId: PERSON_IDS.jordan,
    category: "CORRECTION",
    label: "Utilities correction (Sep)",
    amountCents: 1500,
    payViaPersonId: null,
    dueDate: "2026-10-25", // the same as October's utilities
    month: "2026-10",
    corrects: correctionFields(jordanSepUtilities, PERSON_IDS.alex),
    createdAt: "2026-10-05T10:00:00+08:00",
    householdVersionId: versionAId,
  });
  // Sam overpaid September's utilities: a refund, added on 2 Oct and saved already paid that day, as a lower
  // correction is. Sam's utilities go through Priya, so the refund does too and Priya is its payer.
  const samSepUtilities = await septemberUtilities(PERSON_IDS.sam);
  const samRefund = await insertCharge({
    personId: PERSON_IDS.sam,
    category: "CORRECTION",
    label: "Utilities correction (Sep)",
    amountCents: -500,
    payViaPersonId: samSepUtilities.payViaPersonId,
    dueDate: "2026-10-02", // a refund is due the day it is saved, as the save does
    month: "2026-10",
    corrects: correctionFields(samSepUtilities, PERSON_IDS.alex),
    createdAt: "2026-10-02T10:00:00+08:00",
    householdVersionId: versionAId,
  });
  await markPaid(samRefund.id, payerFor(samSepUtilities), "2026-10-02");
}

/**
 * A First run scenario: the household so far and the `Setup` row, with no month, charge or bill.
 *
 * @param doneSteps - The Welcome steps done, in order.
 */
async function seedFirstRun(doneSteps: string[]) {
  await wipeDomainTables();
  if (doneSteps.includes("rentAndRooms")) {
    await seedPeople();
    await prisma.householdVersion.create({
      data: { startsFromMonth: FIRST_RUN_START_MONTH, schemaVersion: HOUSEHOLD_SCHEMA_VERSION, config: NOV_2026_CONFIG },
    });
  }
  if (FIRST_RUN_CUSTOM.includes(scenario)) {
    const templates: MessageTemplates = {
      ...DEFAULT_MESSAGE_TEMPLATES,
      overrides: [
        {
          personId: PERSON_IDS.jordan,
          kind: "MONTHLY",
          text: "Hi {name}! Here’s your breakdown for {month}.\n\n{lines}\n\nTotal: {total}\nPlease send by {dueDate}. Thanks!",
        },
      ],
    };
    await prisma.messageTemplates.create({ data: { templates } });
  }
  if (doneSteps.length > 0) {
    await prisma.setup.create({ data: { startMonth: FIRST_RUN_START_MONTH, doneSteps } });
  }
  console.log(`Seeded First run, scenario "${scenario}": ${doneSteps.length} steps done, no month open.`);
  console.log(`Run the backend with DEV_NOW=${SCENARIOS[scenario].devNow}`);
}

async function main() {
  const firstRunSteps = FIRST_RUN_STEPS[scenario];
  if (firstRunSteps) return seedFirstRun(firstRunSteps);

  await wipeDomainTables();
  await seedPeople();

  const versionA = await prisma.householdVersion.create({
    data: { startsFromMonth: "2026-08", schemaVersion: HOUSEHOLD_SCHEMA_VERSION, config: VERSION_A_CONFIG },
  });
  const novemberConfig =
    scenario === "householdRoom3InTotal"
      ? {
          ...NOV_2026_CONFIG,
          rooms: NOV_2026_CONFIG.rooms.map((r) => (r.id === ROOM_IDS.room3 ? { ...r, includeInTotal: true } : r)),
        }
      : NOV_2026_CONFIG;
  await prisma.householdVersion.create({
    data: { startsFromMonth: "2026-11", schemaVersion: HOUSEHOLD_SCHEMA_VERSION, config: novemberConfig },
  });
  if (scenario === "householdUpcoming") {
    await prisma.householdVersion.create({
      data: { startsFromMonth: "2026-12", schemaVersion: HOUSEHOLD_SCHEMA_VERSION, config: JAN_2027_CONFIG },
    });
  }

  // --- August 2026: fully paid and settled. ---
  await prisma.month.create({ data: { month: "2026-08", householdVersionId: versionA.id, openedAt: new Date("2026-08-01T09:00:00+08:00") } });
  const aug = await seedPastMonth("2026-08", versionA.id, {
    start: "2026-07-16",
    end: "2026-08-15",
    dueDate: "2026-08-25",
    currentChargesCents: 39500,
  });
  for (const charge of [...aug.rentAndRecurring, ...aug.utilities]) {
    await markPaid(charge.id, payerFor(charge), "2026-08-20");
  }
  await markBillPaid(aug.billId, "2026-08-22");
  for (const personId of [PERSON_IDS.priya, PERSON_IDS.sam, PERSON_IDS.jordan]) {
    const charge = [...aug.rentAndRecurring, ...aug.utilities].find((c) => c.personId === personId);
    if (charge) await seedMonthlyMessage("2026-08", personId, charge.id, "2026-08-02T10:00:00+08:00");
  }

  // --- September 2026: fully paid, but corrected later (in October). ---
  await prisma.month.create({ data: { month: "2026-09", householdVersionId: versionA.id, openedAt: new Date("2026-09-01T09:00:00+08:00") } });
  const sep = await seedPastMonth("2026-09", versionA.id, {
    start: "2026-08-16",
    end: "2026-09-15",
    dueDate: "2026-09-25",
    currentChargesCents: 40100,
  });
  for (const charge of [...sep.rentAndRecurring, ...sep.utilities]) {
    await markPaid(charge.id, payerFor(charge), "2026-09-21");
  }
  await markBillPaid(sep.billId, "2026-09-22");
  for (const personId of [PERSON_IDS.priya, PERSON_IDS.sam, PERSON_IDS.jordan]) {
    const charge = [...sep.rentAndRecurring, ...sep.utilities].find((c) => c.personId === personId);
    if (charge) await seedMonthlyMessage("2026-09", personId, charge.id, "2026-09-02T10:00:00+08:00");
  }

  if (scenario !== "uploadOct") await seedOctober(versionA.id);

  // --- November 2026: no month, charges or bill are created. Home opens it on the first
  // request on or after 1 Nov (version B), with rent and recurring charges only and no bill. ---
  if (scenario === "draft") {
    // The synthetic bill PDF and what the parser reads from it (`ParsedBill`); nothing from a real bill.
    await prisma.billDraft.create({
      data: {
        month: "2026-11",
        filename: "2026-11-sample-bill.pdf",
        bytes: SAMPLE_PDF,
        parsedJson: BILL_FIXTURE,
        parseOk: true,
      },
    });
  }

  if (
    scenario === "unsent" ||
    scenario === "collecting" ||
    scenario === "dueToday" ||
    scenario === "fullyCollected" ||
    scenario === "settled" ||
    scenario === "addedAfterSend" ||
    scenario === "addChargeFirstRound" ||
    scenario === "addChargeSaved"
  ) {
    // Opened through the same function Home uses, so November has version B's rent and recurring
    // charges. The bill is synthetic, with the Nov 2026 fixture total and the View bill board's
    // sample lines; due 16 Nov, saved on 1 Nov.
    const november = await openMonthIfNeeded(prisma, "2026-11");
    if (!november) throw new Error("No household version covers 2026-11");
    const bill = await prisma.bill.create({
      data: {
        month: "2026-11",
        currentChargesCents: 41230,
        billingPeriodStart: new Date("2026-10-03"),
        billingPeriodEnd: new Date("2026-11-02"),
        dueDate: new Date("2026-11-16"),
        lines: [
          { label: "Electricity", cents: 26845 },
          { label: "Gas", cents: 4120 },
          { label: "Water", cents: 10265 },
        ],
        parseStatus: "PARSED",
        createdAt: new Date("2026-11-01T09:00:00+08:00"),
        file: {
          create: {
            filename: "2026-11-sample-bill.pdf",
            mimeType: "application/pdf",
            sizeBytes: SAMPLE_PDF.byteLength,
            pageCount: SAMPLE_PDF_PAGES,
            bytes: SAMPLE_PDF,
          },
        },
      },
    });
    for (const c of buildUtilitiesCharges(NOV_2026_CONFIG, { month: "2026-11", currentChargesCents: 41230 })) {
      await insertCharge({ ...c, month: "2026-11", householdVersionId: november.householdVersionId, billId: bill.id });
    }

    const versionId = november.householdVersionId;
    if (scenario === "addChargeFirstRound" || scenario === "addChargeSaved") {
      const aircon = { label: "Aircon servicing", totalCents: 11000, dueDate: "2026-11-20" };
      const at = scenario === "addChargeFirstRound" ? "2026-11-01T11:00:00+08:00" : "2026-11-01T12:00:00+08:00";
      await seedAddCharge(versionId, at, buildAirconCharges(NOV_2026_CONFIG, aircon), { splitMethod: "PER_UNIT", totalCents: 11000 });
    }
    if (scenario === "addChargeSaved") {
      const at = "2026-11-01T12:00:00+08:00";
      const fridge = { label: "Fridge repair", totalCents: 12000, dueDate: "2026-11-15" };
      // The household's shares: 1.5 each for Alex and Priya, 1 each for Sam and Jordan.
      const shares = [
        { personId: PERSON_IDS.alex, units: 1500 },
        { personId: PERSON_IDS.priya, units: 1500 },
        { personId: PERSON_IDS.sam, units: 1000 },
        { personId: PERSON_IDS.jordan, units: 1000 },
      ];
      await seedAddCharge(versionId, at, buildSharedOneOffCharges(NOV_2026_CONFIG, fridge, { method: "PER_SHARE", parts: shares }), {
        splitMethod: "PER_SHARE",
        totalCents: 12000,
      });
      const cleaning = { label: "Cleaning", totalCents: 9000, dueDate: "2026-11-10" };
      const parts = [
        { personId: PERSON_IDS.alex, amountCents: 3000 },
        { personId: PERSON_IDS.priya, amountCents: 3000 },
        { personId: PERSON_IDS.sam, amountCents: 0 },
        { personId: PERSON_IDS.jordan, amountCents: 3000 },
      ];
      await seedAddCharge(versionId, at, buildSharedOneOffCharges(NOV_2026_CONFIG, cleaning, { method: "CUSTOM", parts }), {
        splitMethod: "CUSTOM",
        totalCents: 9000,
      });
      const key = { label: "Replacement key", totalCents: 820, dueDate: "2026-11-02" };
      await seedAddCharge(versionId, at, [buildPersonalOneOffCharge(NOV_2026_CONFIG, key, PERSON_IDS.sam)], null);
    }

    if (
      scenario === "collecting" ||
      scenario === "dueToday" ||
      scenario === "fullyCollected" ||
      scenario === "settled" ||
      scenario === "addedAfterSend" ||
      scenario === "addChargeSaved"
    ) {
      const charges = await prisma.charge.findMany({ where: { month: "2026-11" } });
      const find = (personId: string, category: string) => {
        const charge = charges.find((c) => c.personId === personId && c.category === category);
        if (!charge) throw new Error(`No ${category} charge for ${personId}`);
        return charge;
      };
      // Jordan and Priya are the payers who get a monthly message (Sam rides in Priya's).
      await seedMonthlyMessage("2026-11", PERSON_IDS.jordan, find(PERSON_IDS.jordan, "UTILITIES").id, "2026-11-02T10:00:00+08:00");
      await seedMonthlyMessage("2026-11", PERSON_IDS.priya, find(PERSON_IDS.priya, "UTILITIES").id, "2026-11-02T10:05:00+08:00");
      // Jordan's rent was due 1 Nov and is still unpaid, so it was nudged on 2 Nov.
      const jordanRent = find(PERSON_IDS.jordan, "RENT");
      await prisma.messageEvent.create({
        data: {
          month: "2026-11",
          personId: PERSON_IDS.jordan,
          kind: "NUDGE",
          chargeId: jordanRent.id,
          renderedText: `Hi ${PERSON_NAMES[PERSON_IDS.jordan]}! Paalala lang, yung Rent for 2026-11 ay due na. (seed placeholder text)`,
          openedAt: new Date("2026-11-02T18:00:00+08:00"),
        },
      });
      // Sam paid his rent early, and Priya paid her utilities, so some is back and coverage is partial.
      await markPaid(find(PERSON_IDS.sam, "RENT").id, PERSON_IDS.sam, "2026-11-03");
      await markPaid(find(PERSON_IDS.priya, "UTILITIES").id, PERSON_IDS.priya, "2026-11-03");
      // Jordan paid the rent he was nudged for; his utilities fall due on the 4th.
      if (scenario === "dueToday") await markPaid(jordanRent.id, PERSON_IDS.jordan, "2026-11-03");
      if (scenario === "fullyCollected") {
        // Jordan paid his utilities on the 4th and Priya paid Sam's on the 8th; Jordan's rent is
        // still unpaid, so the month is collecting with the bill fully covered.
        await markPaid(find(PERSON_IDS.jordan, "UTILITIES").id, PERSON_IDS.jordan, "2026-11-04");
        await markPaid(find(PERSON_IDS.sam, "UTILITIES").id, PERSON_IDS.priya, "2026-11-08");
      }
      if (scenario === "settled" || scenario === "addedAfterSend") {
        // Jordan's rent came late, the rest of what was left came on the 27th, and the bill went on
        // its due date. The owner's own charges are not payments to anyone.
        await markPaid(jordanRent.id, PERSON_IDS.jordan, "2026-11-05");
        const unpaid = await prisma.charge.findMany({
          where: { month: "2026-11", paidCents: null, personId: { not: PERSON_IDS.alex } },
        });
        for (const c of unpaid) await markPaid(c.id, c.payViaPersonId ?? c.personId, "2026-11-27");
        // Jordan's $X,XXX.XX correction from October came in with the rest, so nothing he pays is left open.
        const correction = await prisma.charge.findFirstOrThrow({
          where: { month: "2026-10", personId: PERSON_IDS.jordan, category: "CORRECTION" },
        });
        await markPaid(correction.id, PERSON_IDS.jordan, "2026-11-27");
        await markBillPaid(bill.id, "2026-11-16");
      }
      if (scenario === "addedAfterSend") {
        // Added on 21 Nov through the same split as the Add charge sheet, with a group as its save makes.
        const basics = { label: "Fridge repair", totalCents: 12000, dueDate: "2026-11-24" };
        await seedAddCharge(versionId, "2026-11-21T10:00:00+08:00", buildSharedOneOffCharges(NOV_2026_CONFIG, basics, { method: "EQUAL" }), {
          splitMethod: "EQUAL",
          totalCents: 12000,
        });
      }
    }
  }

  console.log(`Seeded ${scenario === "uploadOct" ? "Aug-Sep" : "Aug-Oct"} 2026 (history), scenario "${scenario}".`);
  console.log(`Run the backend with DEV_NOW=${SCENARIOS[scenario].devNow}`);
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
