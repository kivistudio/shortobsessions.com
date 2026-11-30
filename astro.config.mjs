import { defineConfig } from 'astro/config';

import mdx from '@astrojs/mdx';
import sitemap from '@astrojs/sitemap';
import { unified } from '@astrojs/markdown-remark';
import rehypeExternalLinks from 'rehype-external-links';
import rehypeSlug from 'rehype-slug';
import rehypeAutolinkHeadings from 'rehype-autolink-headings';
import imageNotes from './src/integrations/image-notes.mjs';
import shopThemeDev from './src/integrations/shop-theme-dev.mjs';

export default defineConfig({
  site: 'https://shortobsessions.com',
  output: 'static',
  // Two notes with the same file name (in different folders) would share a URL:
  // fail the build instead of warning.
  prerenderConflictBehavior: 'error',
  build: { format: 'directory' },
  trailingSlash: 'ignore',
  // The local shop theme preview links back to http://localhost:4321, so the
  // dev server must not drift to another port: fail if 4321 is busy. Astro
  // has no strict-port option of its own, so it's set on Vite.
  server: { port: 4321 },
  vite: { server: { strictPort: true } },
  integrations: [
    mdx(),
    // The catalogue is parked on a noindex page (see AGENTS.md), so it stays
    // out of the sitemap too.
    sitemap({ filter: (page) => !page.includes('/anna-atkins/catalog/') }),
    imageNotes(),
    shopThemeDev(),
  ],
  markdown: {
    // Astro 7.4 renders Markdown with Sätteri by default; these rehype plugins
    // need the remark/rehype pipeline, so we select it explicitly. MDX inherits
    // this processor via extendMarkdownConfig.
    processor: unified({
      rehypePlugins: [
        // Every external link in markdown/MDX opens in a new tab with
        // rel="noopener". No noreferrer: linked sites should see shortobsessions.com
        // in their analytics (see AGENTS.md). Relative/internal links are left
        // untouched. MDX inherits this via extendMarkdownConfig.
        [rehypeExternalLinks, { target: '_blank', rel: ['noopener'] }],
        // Headings become self-linking anchors: rehypeSlug adds an id to each
        // heading, then rehypeAutolinkHeadings wraps the heading text in an
        // <a href="#id"> so every header is a permalink to itself. Order matters —
        // slug must run before autolink so the ids exist to link to.
        rehypeSlug,
        [rehypeAutolinkHeadings, { behavior: 'wrap' }],
      ],
    }),
  },
});
