// Previews and publishes shop-theme/ on Shopify.
//
//   SHOPIFY_FLAG_STORE=<shop>.myshopify.com SHOPIFY_CLI_THEME_TOKEN=… \
//     node scripts/shop-theme.mjs preview [--force]
//     node scripts/shop-theme.mjs publish
//
// preview: if the theme files differ from the commit the live theme was built
// from, pushes them to a new unpublished theme named preview-<commit>, after
// deleting older previews. --force pushes a preview even when nothing changed.
// Skips the push when an existing preview already matches.
//
// publish: deletes the old rollback theme, renames the live theme to
// rollback-<commit> and publishes the preview.
//
// In CI, deploy-website runs preview on every push to main (with --force on a
// manual run) and publish-theme runs publish.
//
// A published preview keeps its name, so the live theme's name records the
// commit it came from. A live theme without that name (or whose commit isn't in
// the checkout) counts as changed. Results go to the GitHub job summary when
// GITHUB_STEP_SUMMARY is set.

import { execFileSync, spawnSync } from 'node:child_process';
import { appendFileSync } from 'node:fs';

// Every file that ends up in the pushed theme, including what shop-theme:assets copies in.
const THEME_PATHS = ['shop-theme', 'src/styles/tokens.css', 'assets/feedleheads.jpg', 'assets/logos/logo-in-black.svg'];
const PREVIEW = /^preview-([0-9a-f]{7,40})$/;
const ROLLBACK = /^rollback-/;

// SHOPIFY_CLI overrides the CLI command, for testing against a stub.
const cli = (process.env.SHOPIFY_CLI ?? 'pnpm dlx @shopify/cli@5.1.0').split(' ');
const store = process.env.SHOPIFY_FLAG_STORE;

const [command, ...flags] = process.argv.slice(2);
const force = flags.includes('--force');

function summary(markdown) {
  console.log(markdown);
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${markdown}\n`);
}

// Runs a theme command with --json and returns its result object. The output
// can also hold event lines (they have a `type`), so the result is the other
// line, the one carrying `key`. A cancelled or partial result is a failure.
function theme(args, key) {
  const result = spawnSync(cli[0], [...cli.slice(1), 'theme', ...args, '--no-input', '--json'], {
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'inherit'],
  });
  const lines = result.stdout.split('\n').filter((line) => line.trim().startsWith('{'));
  const objects = lines.map((line) => JSON.parse(line));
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
const commitOf = (name) => name.match(PREVIEW)?.[1] ?? null;
const previewUrl = (id) => `https://${store}/?preview_theme_id=${id}`;
const git = (...args) => execFileSync('git', args, { encoding: 'utf8' }).trim();

// Whether the theme files at HEAD differ from those at `commit`.
function changedSince(commit) {
  if (!commit) return true;
  if (spawnSync('git', ['cat-file', '-e', `${commit}^{commit}`]).status !== 0) return true;
  return spawnSync('git', ['diff', '--quiet', commit, 'HEAD', '--', ...THEME_PATHS]).status !== 0;
}

function preview() {
  const [live] = list('live');
  const previews = list('unpublished').filter((t) => PREVIEW.test(t.name));

  if (!force && !changedSince(commitOf(live.name))) {
    summary(`**Theme:** the live theme (${live.name}) matches main. No preview needed.`);
    return;
  }
  const current = previews.find((t) => !changedSince(commitOf(t.name)));
  if (!force && current) {
    summary(`**Theme preview:** ${current.name} already matches main: ${previewUrl(current.id)}`);
    return;
  }

  for (const old of previews) {
    theme(['delete', '--theme', old.id, '--force'], 'themes');
    console.log(`Deleted the old preview ${old.name}.`);
  }
  execFileSync('pnpm', ['shop-theme:assets'], { stdio: 'inherit' });
  const name = `preview-${git('rev-parse', '--short=12', 'HEAD')}`;
  const pushed = theme(['push', '--path', 'shop-theme', '--unpublished', '--theme', name], 'theme');
  summary(`**Theme preview:** ${name}: ${pushed.theme.previewUrl ?? previewUrl(pushed.theme.id)}`);
  summary('To publish it, run the publish-theme workflow.');
}

function publish() {
  const previews = list('unpublished').filter((t) => PREVIEW.test(t.name));
  if (previews.length !== 1) {
    throw new Error(`Expected one preview theme, found ${previews.length}: ${previews.map((t) => t.name).join(', ') || 'none'}. Run deploy-website first to build one.`);
  }
  const [next] = previews;
  if (changedSince(commitOf(next.name))) {
    summary(`**Note:** the theme files on main have changed since ${next.name}. Publishing the preview as it is.`);
  }

  for (const old of list('unpublished').filter((t) => ROLLBACK.test(t.name))) {
    theme(['delete', '--theme', old.id, '--force'], 'themes');
    console.log(`Deleted the old rollback ${old.name}.`);
  }
  const [live] = list('live');
  const rollback = `rollback-${commitOf(live.name) ?? 'original'}`;
  theme(['rename', '--live', '--name', rollback], 'theme');
  theme(['publish', '--theme', next.id, '--force'], 'theme');
  summary(`**Theme published:** ${next.name} is live. The previous live theme is kept as ${rollback}.`);
}

if (!store) {
  console.error('Set SHOPIFY_FLAG_STORE (<shop>.myshopify.com) and SHOPIFY_CLI_THEME_TOKEN.');
  process.exit(1);
}
if (command === 'preview') preview();
else if (command === 'publish') publish();
else {
  console.error('Usage: node scripts/shop-theme.mjs preview [--force] | publish');
  process.exit(1);
}
