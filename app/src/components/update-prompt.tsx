import { useSegments } from 'expo-router';
import * as Updates from 'expo-updates';
import { useEffect, useState } from 'react';
import { AppState } from 'react-native';

import { UpdateReadyDialog } from '@/components/update-ready-dialog';

/**
 * Asks EAS Update for a newer update and downloads it. Failures (offline, a check already running)
 * are ignored: the next return to the app, or the next launch, tries again.
 */
async function fetchNewUpdate() {
  try {
    const { isAvailable } = await Updates.checkForUpdateAsync();
    if (isAvailable) await Updates.fetchUpdateAsync();
  } catch {
    // Nothing to show: an update is optional and the check runs again later.
  }
}

/**
 * Shows the "Update ready" prompt once an over-the-air update has downloaded (SPH-122). The app
 * checks on launch (`expo-updates`' own check) and, with this mounted, each time it comes back to
 * the foreground. The prompt opens only on the main tabs, never over a form or flow, so Restart now
 * can't throw away unsaved input. Later hides it for that update; a newer one asks again.
 * Renders nothing in the dev build, where updates are off.
 */
export function UpdatePrompt() {
  const { isUpdatePending, downloadedUpdate } = Updates.useUpdates();
  const segments = useSegments();
  const [dismissedId, setDismissedId] = useState<string | undefined>();

  useEffect(() => {
    if (!Updates.isEnabled) return;
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') void fetchNewUpdate();
    });
    return () => subscription.remove();
  }, []);

  if (!Updates.isEnabled) return null;

  const updateId = downloadedUpdate?.updateId;
  const onTabs = segments[0] === '(tabs)';
  const open = isUpdatePending && onTabs && updateId !== dismissedId;

  return (
    <UpdateReadyDialog
      open={open}
      onRestart={() => void Updates.reloadAsync()}
      onLater={() => setDismissedId(updateId)}
    />
  );
}
