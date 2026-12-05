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
