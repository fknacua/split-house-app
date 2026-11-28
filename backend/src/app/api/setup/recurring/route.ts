import { requireSession, route } from "@/lib/api";
import { prisma } from "@/lib/prisma";
import { getSetupRecurring } from "@/services/setup/setup-recurring.service";

/** First run's Recurring charges page. */
export const GET = route(async (request) => {
  await requireSession(request);
  return Response.json(await getSetupRecurring(prisma));
});
