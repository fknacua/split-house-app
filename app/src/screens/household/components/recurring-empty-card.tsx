import { Plus } from 'lucide-react-native';
import { Text } from 'react-native';

import { Button, Card } from '@/components';
import type { RecurringEmptyCardProps } from '../types';

/** First run's empty Recurring charges list, as People's `empty` card: `No recurring charges yet` and an outline `Add charge`. */
export function RecurringEmptyCard({ text, add, onOpen }: RecurringEmptyCardProps) {
  return (
    <Card className="items-center gap-3 px-4 py-5">
      <Text className="font-manrope-semibold text-label text-on-surface-variant">{text}</Text>
      <Button label={add.label} variant="outline" icon={Plus} onPress={() => onOpen(add.target)} />
    </Card>
  );
}
