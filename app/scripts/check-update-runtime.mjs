/**
 * Stops `npm run update-preview` and `npm run update-production` before they publish an update no
 * installed APK would take. It compares this checkout's runtime version (the fingerprint of the
 * native code and native config) with the one of the latest finished EAS build of the same
 * profile. If they differ, the native side changed and a new APK is needed instead.
 *
 * Run it with APP_VARIANT set, as the npm scripts do, so the fingerprint matches the APK's variant.
 * Usage: node scripts/check-update-runtime.mjs <preview|production>
 */
import { execSync } from 'node:child_process';

const profile = process.argv[2];
if (profile !== 'preview' && profile !== 'production') {
  console.error('Usage: node scripts/check-update-runtime.mjs <preview|production>');
  process.exit(1);
}

/**
 * Runs a command and returns its stdout; stderr (npm warnings) is not printed.
 * @param {string} command - The shell command.
 * @returns {string} What it printed on stdout.
 * @throws {Error} When the command exits with an error.
 */
function run(command) {
  return execSync(command, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
}

/**
 * Stops the update with a message.
 * @param {string} message - Why nothing was published.
 */
function stop(message) {
  console.error(`\nNot published: ${message}\n`);
  process.exit(1);
}

let local;
let build;
try {
  local = JSON.parse(run('npx expo-updates fingerprint:generate --platform android')).hash;
  build = JSON.parse(
    run(
      `npx eas-cli build:list --platform android --build-profile ${profile} --status finished --limit 1 --json --non-interactive`,
    ),
  )[0];
} catch (error) {
  stop(`the runtime check couldn't run (${error.message.split('\n')[0]}).`);
}

if (!build) {
  stop(`there is no finished "${profile}" build on EAS. Build an APK first.`);
}

const built = build.runtime?.version;
const when = build.completedAt?.slice(0, 10);
const commit = build.gitCommitHash?.slice(0, 7);

if (!built) {
  stop(
    `the latest "${profile}" build (${when}, ${commit}) was made without expo-updates, so it can't take updates. Build a new APK instead.`,
  );
}

if (built !== local) {
  stop(
    `this checkout's runtime version is ${local.slice(0, 7)}, but the latest "${profile}" build (${when}, ${commit}) has ${built.slice(0, 7)}. The native side changed, so no installed APK would take this update. Build a new APK instead.`,
  );
}

console.log(`Runtime ${local.slice(0, 7)} matches the latest "${profile}" build (${when}, ${commit}). Publishing.`);
