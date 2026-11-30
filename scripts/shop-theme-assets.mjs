// The site files the shop theme uses, copied in so they have one source: the
// design tokens, the backdrop and the logo.
//
//   node scripts/shop-theme-assets.mjs [theme folder]
//
// Copies them into <theme folder>/assets/ (default shop-theme/, where they're
// gitignored). CI runs it before pushing the theme; the local theme preview
// (src/integrations/shop-theme-dev.mjs) copies them into its own copy.

import { copyFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));

// Source, from the repo root → file name in the theme's assets/.
export const THEME_ASSETS = {
  'src/styles/tokens.css': 'tokens.css',
  'assets/feedleheads.jpg': 'feedleheads.jpg',
  'assets/logos/logo-in-black.svg': 'logo.svg',
};

export function copyThemeAsset(source, themeDir) {
  copyFileSync(join(ROOT, source), join(themeDir, 'assets', THEME_ASSETS[source]));
}

export function copyThemeAssets(themeDir) {
  for (const source of Object.keys(THEME_ASSETS)) copyThemeAsset(source, themeDir);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  copyThemeAssets(resolve(process.argv[2] ?? 'shop-theme'));
}
