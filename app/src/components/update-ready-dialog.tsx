import { RefreshCw } from 'lucide-react-native';

import { ConfirmDialog } from '@/components/confirm-dialog';

/**
 * The "Update ready" prompt (SPH-122): an over-the-air update has downloaded and runs once the app
 * restarts. The `neutral` confirm dialog, with Restart now filled and first and Later in outline
 * under it. Later, a tap on the scrim (which does nothing) or the Android back gesture leave the
 * update to apply on the next launch.
 *
 * @param open - Whether the prompt is shown.
 * @param onRestart - Called by Restart now; the caller reloads the app into the new update.
 * @param onLater - Called by Later and the Android back gesture.
 */
export function UpdateReadyDialog({
  open,
  onRestart,
  onLater,
}: {
  open: boolean;
  onRestart: () => void;
  onLater: () => void;
}) {
  return (
    <ConfirmDialog
      open={open}
      tone="neutral"
      icon={RefreshCw}
      title="Update ready"
      body="SplitHouse has been updated."
      note="Restart now to use it, or the changes will apply the next time you open the app."
      confirmLabel="Restart now"
      onConfirm={onRestart}
      cancelLabel="Later"
      onCancel={onLater}
    />
  );
}
