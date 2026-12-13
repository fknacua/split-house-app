import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { APP_VARIANT, type AppVariant } from '@/lib/app-variant';

/** Strip colour per non-production variant. */
const STRIP_CLASS: Record<Exclude<AppVariant, 'production'>, string> = {
  development: 'bg-info',
  preview: 'bg-person-purple',
};

/**
 * A 5px colour line just below the status bar, on every screen, so the dev build (info) and the
 * staging app (purple) can't be mistaken for the real app. Renders nothing in production. Mounted
 * once in the root layout, drawn over the screens, and ignores touches.
 */
export function EnvStrip() {
  const insets = useSafeAreaInsets();
  if (APP_VARIANT === 'production') return null;
  return (
    <View
      className={`absolute left-0 right-0 h-[5px] ${STRIP_CLASS[APP_VARIANT]}`}
      style={{ top: insets.top, pointerEvents: 'none' }}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    />
  );
}
