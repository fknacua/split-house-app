import type { SetupRecurringResponse } from "@splithouse/shared";
import { ApiError } from "@/lib/api";
import { buildRecurringPage } from "@/lib/setup/build-recurring";
import { requireStepsBefore } from "@/lib/setup/steps";
import { readFormContext, requireConfig, type HouseholdFormDb } from "@/services/household/household-form.service";

/**
 * Reads First run's Recurring charges page from the first version. Read-only.
 *
 * @param db - The Prisma client, or a fake in tests.
 * @returns The Recurring charges page, ready to render.
 * @throws {ApiError} 409 `setup_done` once a month is open; 409 for the first required step not done
 * (`start_month_first`, `rooms_first`, `people_first`, `splits_first`).
 */
export async function getSetupRecurring(db: HouseholdFormDb): Promise<SetupRecurringResponse> {
  const context = await readFormContext(db);
  if (!context.firstSetup) throw new ApiError(409, "setup_done", "The household is already set up.");
  requireStepsBefore("recurring", context.doneSteps);
  const { month, activeMonth, config, people } = requireConfig(context);
  return buildRecurringPage({ month, activeMonth, config, people });
}
