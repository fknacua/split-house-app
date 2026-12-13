const { SourceSkips } = require('expo/fingerprint');

/**
 * Fingerprint settings for `runtimeVersion: { policy: 'fingerprint' }` (SPH-122). On top of the
 * default skip, package.json scripts are left out: ours only start Metro, run checks or call EAS,
 * so editing one must not force a new APK. If a script ever changes native output (a postinstall
 * that patches native code, say), build a new APK after changing it.
 * @type {import('expo/fingerprint').Config}
 */
const config = {
  sourceSkips:
    SourceSkips.PackageJsonAndroidAndIosScriptsIfNotContainRun | SourceSkips.PackageJsonScriptsAll,
};

module.exports = config;
