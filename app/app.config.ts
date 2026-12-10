import type { ConfigContext, ExpoConfig } from 'expo/config';

/**
 * Build variant, from `APP_VARIANT` (set per profile in eas.json and by the
 * npm start scripts). `development` and `preview` each build their own
 * package, so the dev build and the staging app install next to the
 * production app; anything else builds the real app.
 */
type Variant = 'development' | 'preview' | 'production';

const VARIANT: Variant =
  process.env.APP_VARIANT === 'development' || process.env.APP_VARIANT === 'preview'
    ? process.env.APP_VARIANT
    : 'production';

/** Android package and launcher name per variant. */
const VARIANTS: Record<Variant, { androidPackage: string; name: string }> = {
  development: { androidPackage: 'com.splithouse.app.dev', name: 'SplitHouse Dev' },
  preview: { androidPackage: 'com.splithouse.app.preview', name: 'SplitHouse Staging' },
  production: { androidPackage: 'com.splithouse.app', name: 'SplitHouse' },
};

const { androidPackage: ANDROID_PACKAGE, name: APP_NAME } = VARIANTS[VARIANT];

/** EAS project, shared by every variant. EAS Update serves its updates from it too. */
const EAS_PROJECT_ID = '9b0f3d6a-7202-4226-8da4-2de005d8bc8c';

/**
 * Expo app config. The scheme stays `splithouse` in every variant, since the
 * auth client and the backend's trusted origins use it.
 * @param context The static config Expo passes in (empty without an app.json).
 * @returns The resolved app config for the current variant.
 */
export default ({ config }: ConfigContext): ExpoConfig => ({
  ...config,
  name: APP_NAME,
  slug: 'split-house-app',
  version: '1.0.0',
  orientation: 'portrait',
  icon: './assets/images/icon.png',
  scheme: 'splithouse',
  userInterfaceStyle: 'automatic',
  // The fingerprint hashes native code and native config (variant included),
  // so an update only reaches an APK built from the same native code.
  runtimeVersion: { policy: 'fingerprint' },
  updates: {
    // The dev build loads its JS from Metro. Staging and production take EAS
    // Updates from their build profile's channel (eas.json): checked on launch,
    // applied on the next launch.
    enabled: VARIANT !== 'development',
    url: `https://u.expo.dev/${EAS_PROJECT_ID}`,
  },
  android: {
    package: ANDROID_PACKAGE,
    adaptiveIcon: {
      backgroundColor: '#0D5C63',
      foregroundImage: './assets/images/android-icon-foreground.png',
      monochromeImage: './assets/images/android-icon-monochrome.png',
    },
    predictiveBackGestureEnabled: false,
  },
  web: {
    output: 'static',
    favicon: './assets/images/favicon.png',
  },
  plugins: [
    'expo-router',
    [
      'expo-splash-screen',
      {
        backgroundColor: '#0D5C63',
        image: './assets/images/splash-icon.png',
        imageWidth: 200,
      },
    ],
    [
      'expo-notifications',
      {
        icon: './assets/images/notification-icon.png',
        color: '#0D5C63',
      },
    ],
    'expo-font',
    'expo-secure-store',
    '@react-native-google-signin/google-signin',
    '@react-native-community/datetimepicker',
    'expo-sharing',
  ],
  experiments: {
    typedRoutes: true,
    reactCompiler: true,
  },
  extra: {
    // Read at runtime by src/lib/app-variant.ts (the dev and staging colour strip).
    appVariant: VARIANT,
    router: {},
    eas: {
      projectId: EAS_PROJECT_ID,
    },
  },
  owner: 'fknacua',
});
