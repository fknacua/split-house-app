import Constants from 'expo-constants';

/** Build variant the app was built as: see `app.config.ts`. */
export type AppVariant = 'development' | 'preview' | 'production';

const value: unknown = Constants.expoConfig?.extra?.appVariant;

/**
 * This build's variant, from `extra.appVariant` in the app config. Anything missing or unknown
 * counts as `production`, so the real app never shows dev or staging chrome by mistake.
 */
export const APP_VARIANT: AppVariant =
  value === 'development' || value === 'preview' ? value : 'production';

/**
 * Whether the dev tools show: the Test tab with the component test page, and the screen state
 * gallery. On in the dev build and the staging app, so a change can be tried on staging too; never
 * in production.
 */
export const SHOW_DEV_TOOLS: boolean = __DEV__ || APP_VARIANT === 'preview';
