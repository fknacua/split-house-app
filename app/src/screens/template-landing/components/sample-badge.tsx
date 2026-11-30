import { Badge } from '@/components';

/**
 * The `Sample` badge at the top right of a template preview card, so the preview's names and amounts aren't mistaken
 * for a message that was sent or is about to be.
 *
 * @param className - Placement classes from the card, such as `self-end`.
 */
export function SampleBadge({ className }: { className?: string }) {
  return <Badge label="Sample" variant="info" className={className} />;
}
