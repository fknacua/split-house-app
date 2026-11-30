import { describe, expect, it } from "vitest";

import { billDueBadge, chargeBadge, dueInBadge, HOME_BADGES } from "./badges";

const unpaid = { refund: false, paid: false, messageUnsent: false, sent: false };

describe("badge tones", () => {
  it("marks the bill states that wait on the user as primary, like Not sent", () => {
    expect(HOME_BADGES.needsBill.tone).toBe("primary");
    expect(HOME_BADGES.billNotUploaded.tone).toBe("primary");
    expect(HOME_BADGES.notSent.tone).toBe("primary");
  });

  it("shows every due-soon charge in info, up to three days out", () => {
    expect(chargeBadge({ ...unpaid, days: 0 })).toEqual({ label: "Due today", tone: "info" });
    expect(chargeBadge({ ...unpaid, days: 1 })).toEqual({ label: "Due tomorrow", tone: "info" });
    expect(chargeBadge({ ...unpaid, days: 2 })).toEqual({ label: "Due in 2 days", tone: "info" });
    expect(chargeBadge({ ...unpaid, days: 3 })).toEqual({ label: "Due in 3 days", tone: "info" });
    expect(chargeBadge({ ...unpaid, days: 4 })).toEqual({ label: "Upcoming", tone: "neutral" });
    expect(chargeBadge({ ...unpaid, days: 4, sent: true })).toEqual({ label: "Sent · unpaid", tone: "neutral" });
  });

  it("turns the bill row's countdown info at three days, neutral before", () => {
    expect(billDueBadge(1)).toEqual({ label: "In 1 day", tone: "info" });
    expect(billDueBadge(3)).toEqual({ label: "In 3 days", tone: "info" });
    expect(billDueBadge(4)).toEqual({ label: "In 4 days", tone: "neutral" });
    expect(billDueBadge(-2)).toEqual({ label: "Overdue 2 days", tone: "danger" });
  });

  it("keeps a far-off countdown neutral where every day is counted", () => {
    expect(dueInBadge(3)).toEqual({ label: "Due in 3 days", tone: "info" });
    expect(dueInBadge(9)).toEqual({ label: "Due in 9 days", tone: "neutral" });
  });
});
