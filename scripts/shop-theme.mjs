// Publishes shop-theme/ on Shopify.
//
//   SHOPIFY_FLAG_STORE=<shop>.myshopify.com SHOPIFY_CLI_THEME_TOKEN=… \
//     node scripts/shop-theme.mjs publish
//
// If the theme files differ from the commit the live theme was built from,
// pushes them to a new unpublished theme named main-<commit> and publishes it.
// The previous live theme is kept as rollback-<commit>; the rollback before it
// is deleted. The deploy workflow runs this on every push to main.
//
// The live theme's name records the commit it came from. A live theme without
// that name (or whose commit isn't in the checkout) counts as changed. Results
// go to the GitHub job summary when GITHUB_STEP_SUMMARY is set.
//
// Local development doesn't use this: `astro dev` previews the theme
// (src/integrations/shop-theme-dev.mjs).

import { execFileSync, spawnSync } from 'node:child_process';
import { appendFileSync } from 'node:fs';
import { THEME_ASSETS, copyThemeAssets } from './shop-theme-assets.mjs';

// Every file that ends up in the pushed theme, including the assets copied in.
const THEME_PATHS = ['shop-theme', ...Object.keys(THEME_ASSETS)];
const RELEASE = /^main-([0-9a-f]{7,40})$/;
const ROLLBACK = /^rollback-/;

// SHOPIFY_CLI overrides the CLI command, for testing against a stub.
const cli = (process.env.SHOPIFY_CLI ?? 'pnpm dlx @shopify/cli@5.1.0').split(' ');
const store = process.env.SHOPIFY_FLAG_STORE;

const [command] = process.argv.slice(2);

function summary(markdown) {
  console.log(markdown);
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${markdown}\n`);
}

// The JSON objects in a command's output, whether one per line or pretty-printed
// over several lines (as `theme list` prints its result). Other lines are skipped.
function jsonObjects(stdout) {
  const objects = [];
  let pending = '';
  for (const line of stdout.split('\n')) {
    if (!pending && !line.trim().startsWith('{')) continue;
    pending += `${line}\n`;
    try {
      objects.push(JSON.parse(pending));
      pending = '';
    } catch {
      // Not a whole object yet: keep reading lines.
    }
  }
  return objects;
}

// Runs a theme command with --json and returns its result object. The output
// can also hold event objects (they have a `type`), so the result is the other
// object, the one carrying `key`. A cancelled or partial result is a failure.
function theme(args, key) {
  const result = spawnSync(cli[0], [...cli.slice(1), 'theme', ...args, '--no-input', '--json'], {
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'inherit'],
  });
  const objects = jsonObjects(result.stdout);
  const error = objects.find((object) => object.error);
  if (result.status !== 0 || error) {
    throw new Error(`shopify theme ${args[0]} failed: ${error ? JSON.stringify(error.error) : result.stdout}`);
  }
  const found = objects.find((object) => !('type' in object) && key in object);
  if (!found) throw new Error(`shopify theme ${args[0]}: no "${key}" in the output: ${result.stdout}`);
  if (found.status === 'cancelled' || found.status === 'partial') {
    throw new Error(`shopify theme ${args[0]}: ${found.status}: ${JSON.stringify(found)}`);
  }
  return found;
}

const list = (role) => theme(['list', '--role', role], 'themes').themes;
const commitOf = (name) => name.match(RELEASE)?.[1] ?? null;
const git = (...args) => execFileSync('git', args, { encoding: 'utf8' }).trim();

// Whether the theme files at HEAD differ from those at `commit`.
function changedSince(commit) {
  if (!commit) return true;
  if (spawnSync('git', ['cat-file', '-e', `${commit}^{commit}`]).status !== 0) return true;
  return spawnSync('git', ['diff', '--quiet', commit, 'HEAD', '--', ...THEME_PATHS]).status !== 0;
}

function publish() {
  const [live] = list('live');
  if (!changedSince(commitOf(live.name))) {
    summary(`**Theme:** the live theme (${live.name}) matches main. Nothing to publish.`);
    return;
  }

  // Left behind by a run that failed before publishing.
  for (const stale of list('unpublished').filter((t) => RELEASE.test(t.name))) {
    theme(['delete', '--theme', stale.id, '--force'], 'themes');
    console.log(`Deleted the unpublished ${stale.name}.`);
  }
  copyThemeAssets('shop-theme');
  const name = `main-${git('rev-parse', '--short=12', 'HEAD')}`;
  const pushed = theme(['push', '--path', 'shop-theme', '--unpublished', '--theme', name], 'theme');

  for (const old of list('unpublished').filter((t) => ROLLBACK.test(t.name))) {
    theme(['delete', '--theme', old.id, '--force'], 'themes');
    console.log(`Deleted the old rollback ${old.name}.`);
  }
  const rollback = `rollback-${commitOf(live.name) ?? 'original'}`;
  theme(['rename', '--live', '--name', rollback], 'theme');
  theme(['publish', '--theme', pushed.theme.id, '--force'], 'theme');
  summary(`**Theme published:** ${name} is live. The previous live theme is kept as ${rollback}.`);
}

if (!store) {
  console.error('Set SHOPIFY_FLAG_STORE (<shop>.myshopify.com) and SHOPIFY_CLI_THEME_TOKEN.');
  process.exit(1);
}
if (command === 'publish') publish();
else {
  console.error('Usage: node scripts/shop-theme.mjs publish');
  process.exit(1);
}
