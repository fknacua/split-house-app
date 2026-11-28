import { useRouter } from 'expo-router';
import { ScrollView } from 'react-native';

import { Alert, Button, Screen, SubpageFooter, SubpageHeader } from '@/components';
import { useMarkSetupStep, useSkipSetupStep } from '@/hooks';
import { RecurringSection } from '@/screens/household/components/recurring-section';
import type { RecurringPageProps } from '../types';

/**
 * First run's Recurring charges page (deviation F25, not drawn): Household's Recurring tab, with People's empty card and
 * `Add more`, the charge cards, the add and edit sheet and the remove dialog, on the first version. Each charge is saved by the
 * sheet, so `Done` only marks the step and goes back to Welcome; it waits for a charge. `Not now` skips the step and
 * keeps any saved charges. A failed mark or skip shows above the buttons, as on Custom messages.
 */
export function RecurringPage({ page }: RecurringPageProps) {
  const router = useRouter();
  const mark = useMarkSetupStep();
  const skipStep = useSkipSetupStep();
  const failed = mark.error ?? skipStep.error;

  return (
    <Screen>
      <SubpageHeader title={page.title} subtitle={page.sub} />
      <ScrollView contentContainerClassName="px-4 pb-4 pt-2">
        <RecurringSection recurring={page.recurring} firstRun={{ empty: page.empty, addMore: page.addMore }} />
      </ScrollView>
      <SubpageFooter>
        {failed ? <Alert variant="danger" message={failed.message} className="mb-1.5" /> : null}
        <Button
          label={page.save.label}
          loading={mark.isPending}
          disabled={!page.save.enabled || skipStep.isPending}
          onPress={() => mark.mutate('recurring', { onSuccess: () => router.back() })}
        />
        <Button
          label={page.skip.label}
          variant="ghost"
          loading={skipStep.isPending}
          disabled={mark.isPending}
          onPress={() => skipStep.mutate('recurring', { onSuccess: () => router.back() })}
        />
      </SubpageFooter>
    </Screen>
  );
}
