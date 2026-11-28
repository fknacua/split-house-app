import type { HouseholdConfig, PersonColor, SetupRecurringResponse } from "@splithouse/shared";
import { buildRecurringSection } from "@/lib/household/build-recurring-section";
import { runningCharges } from "@/lib/household/plan-recurring-edit";

/** What `buildRecurringPage` reads. */
export interface RecurringPageInput {
  /** The start month, `YYYY-MM`: the month First run's edits start from. */
  month: string;
  /** The calendar month. */
  activeMonth: string;
  /** First run's one version's config. */
  config: HouseholdConfig;
  /** Everyone's `Person` rows, for names and colors. */
  people: { id: string; name: string; color: PersonColor }[];
}

const ADD = { kind: "add-recurring" } as const;

/**
 * First run's Recurring charges page (deviation F25, not drawn), display-ready: Household's Recurring tab and sheet on
 * the first version, in first-setup mode, with People's empty card and `Add more`. `Done` is allowed once a charge runs
 * in the start month; `Not now` skips the step and keeps whatever is saved.
 *
 * @param input - The start month, the calendar month, the config and everyone's rows.
 * @returns The response for `GET /api/setup/recurring`.
 */
export function buildRecurringPage({ month, activeMonth, config, people }: RecurringPageInput): SetupRecurringResponse {
  const hasCharges = runningCharges(config, month).length > 0;
  return {
    title: "Recurring charges",
    sub: "Optional",
    recurring: buildRecurringSection({
      month,
      activeMonth,
      config,
      nextConfig: config,
      names: new Map(people.map((p) => [p.id, p.name])),
      colors: new Map(people.map((p) => [p.id, p.color])),
      firstSetup: true,
    }),
    empty: hasCharges ? null : { text: "No recurring charges yet", add: { label: "Add charge", target: ADD } },
    addMore: hasCharges ? { label: "Add more", target: ADD } : null,
    save: { label: "Done", enabled: hasCharges },
    skip: { label: "Not now" },
  };
}
