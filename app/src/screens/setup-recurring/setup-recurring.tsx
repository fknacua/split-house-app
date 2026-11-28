import { View } from 'react-native';

import { Alert, Screen, SubpageHeader } from '@/components';
import { useSetupRecurring } from '@/hooks';
import { HouseholdSkeleton } from '@/screens/household/components/household-skeleton';
import { RecurringPage } from './components/recurring-page';

/**
 * First run's Recurring charges page (deviation F25, not drawn): loads from `GET /api/setup/recurring`. A saved or
 * removed charge refreshes it, since every Household save refetches the setup queries. Loading shows Household's
 * Recurring skeleton.
 */
export function SetupRecurring() {
  const { data, error, isPending } = useSetupRecurring();

  if (!data) {
    return (
      <Screen>
        <SubpageHeader title="Recurring charges" subtitle="Optional" />
        <View className="px-4 pt-2">
          {error ? <Alert variant="danger" message={error.message} /> : isPending ? <HouseholdSkeleton tab="recurring" /> : null}
        </View>
      </Screen>
    );
  }

  return <RecurringPage page={data} />;
}
