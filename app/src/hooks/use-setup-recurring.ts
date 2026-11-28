import { useQuery } from '@tanstack/react-query';

import { apiFetch } from '@/lib/api';
import { queryKeys } from '@/lib';
import type { SetupRecurringResponse } from '@splithouse/shared';

/**
 * First run's Recurring charges page: Household's Recurring list and sheet on the first version, and whether `Done` is
 * allowed, with the text already written (`GET /api/setup/recurring`).
 */
export function useSetupRecurring() {
  return useQuery({
    queryKey: queryKeys.setupRecurring,
    queryFn: () => apiFetch<SetupRecurringResponse>('/api/setup/recurring'),
  });
}
