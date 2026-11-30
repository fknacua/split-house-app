import { Badge } from '@/components';

/**
 * The `Sample` badge on a template preview card, so the preview's names and amounts aren't mistaken for a message
 * that was sent or is about to be.
 */
export function SampleBadge() {
  return <Badge label="Sample" variant="info" className="self-start" />;
}
