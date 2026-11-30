// `astro dev` also runs the shop: a local preview of shop-theme/ on the real
// store, through `shopify theme dev`, with links in both directions kept local.
//
// - Shop → site: the theme reads the site's address from its `site_url`
//   setting (production default in shop-theme/config/settings_schema.json).
//   This writes a development copy of the theme to .shop-theme-dev/
//   (gitignored), with `site_url` set to this dev server, and previews that
//   copy. shop-theme/ itself is never changed, so the local address can't be
//   deployed.
// - Site → shop: PUBLIC_SHOP_URL in .env.development is the preview's address;
//   its port is the one `theme dev` serves on.
//
// While the dev server runs, a change in shop-theme/ or in the site files the
// theme copies in (scripts/shop-theme-assets.mjs) goes into the copy, and
// `theme dev` pushes it. If the Shopify CLI can't start, the site keeps running.
//
// Signing in: SHOPIFY_CLI_THEME_TOKEN in .env (an Admin API token with the
// write_themes scope, as in CI), or the CLI's own login on first run.

import { spawn } from 'node:child_process';
import { cpSync, existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseEnv } from 'node:util';
import { THEME_ASSETS, copyThemeAsset, copyThemeAssets } from '../../scripts/shop-theme-assets.mjs';

const STORE = 'kcuudp-d5.myshopify.com';
const SHOPIFY_CLI = ['pnpm', 'dlx', '@shopify/cli@5.1.0'];

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const SOURCE = join(ROOT, 'shop-theme');
const COPY = join(ROOT, '.shop-theme-dev');
const SETTINGS = join('config', 'settings_data.json');
const ASSET_SOURCES = Object.keys(THEME_ASSETS).map((source) => join(ROOT, source));

// Astro doesn't put .env files into process.env, and the CLI needs the token.
function readEnv() {
  const files = ['.env', '.env.development'].map((file) => join(ROOT, file)).filter(existsSync);
  return Object.assign({}, ...files.map((file) => parseEnv(readFileSync(file, 'utf8'))));
}

// settings_data.json opens with a /* … */ notice from Shopify; JSON.parse can't read it.
function writeSiteUrl(siteUrl) {
  const file = join(COPY, SETTINGS);
  const settings = JSON.parse(readFileSync(file, 'utf8').replace(/^\s*\/\*[\s\S]*?\*\//, ''));
  settings.current = { ...settings.current, site_url: siteUrl };
  writeFileSync(file, `${JSON.stringify(settings, null, 2)}\n`);
}

function buildCopy(siteUrl) {
  rmSync(COPY, { recursive: true, force: true });
  cpSync(SOURCE, COPY, { recursive: true });
  copyThemeAssets(COPY);
  writeSiteUrl(siteUrl);
}

// Mirrors one changed file into the copy.
function updateCopy(file, siteUrl) {
  if (ASSET_SOURCES.includes(file)) {
    copyThemeAsset(relative(ROOT, file), COPY);
    return true;
  }
  if (!file.startsWith(SOURCE + '/')) return false;
  const target = join(COPY, relative(SOURCE, file));
  if (existsSync(file)) cpSync(file, target);
  else rmSync(target, { force: true });
  if (relative(SOURCE, file) === SETTINGS) writeSiteUrl(siteUrl);
  return true;
}

export default function shopThemeDev() {
  let child;
  return {
    name: 'shop-theme-dev',
    hooks: {
      'astro:server:setup': ({ server, logger }) => {
        server.watcher.add([SOURCE, ...ASSET_SOURCES]);
        server.httpServer?.on('close', () => child?.kill());

        server.httpServer?.once('listening', () => {
          const env = readEnv();
          const siteUrl = `http://localhost:${server.httpServer.address().port}`;
          const shopUrl = env.PUBLIC_SHOP_URL ? new URL(env.PUBLIC_SHOP_URL) : null;
          if (!shopUrl?.port) {
            logger.warn('No shop preview: set PUBLIC_SHOP_URL, with a port, in .env.development.');
            return;
          }

          buildCopy(siteUrl);
          for (const event of ['add', 'change', 'unlink']) {
            server.watcher.on(event, (file) => {
              if (updateCopy(file, siteUrl)) logger.info(`shop theme: ${relative(ROOT, file)}`);
            });
          }

          const [command, ...args] = SHOPIFY_CLI;
          child = spawn(command, [...args, 'theme', 'dev', '--path', COPY, '--store', STORE, '--host', shopUrl.hostname, '--port', shopUrl.port], {
            cwd: ROOT,
            env: { ...process.env, ...env },
            stdio: 'inherit',
          });
          child.on('error', (error) => logger.warn(`No shop preview: ${error.message}`));
          child.on('exit', (code) => {
            if (code) logger.warn(`The shop preview stopped (shopify theme dev exited with ${code}). The site keeps running.`);
          });
          logger.info(`Shop preview starting at ${shopUrl.origin}`);
        });
      },
    },
  };
}
