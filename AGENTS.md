# AGENTS.md — orientation for AI assistants working on this repo

This file is read by Claude Code, Cursor, Aider, OpenAI Codex, etc. Ground yourself in it before making changes.

## What this repo is

`shortobsessions.com` — an umbrella brand for short, intense fixations. One clean Astro
static site: an umbrella shell plus self-contained obsession "parts", each its own route.

- **`/`** — landing page (video background + obsession buttons).
- **`/about/`** — about page.
- **`/anna-atkins/`** — _Photographs of British Algæ_ reader (Anna Atkins, 1843–1853):
  310 plates, 3 volumes, flip-book reading view.
- **`/field-notes/`** — the garden: field notes as cards.
- **`/journal/`** — the stream: full journal entries, newest first, in numbered pages.
- **`/notes/<slug>/`** — every note's own page.

Notes are one content collection (`src/content/notes/`, schema in `src/content.config.ts`).
Journal entries sit in `src/content/notes/journal/`, one file per entry, named by date
(`2026-11-30.md`). A note's id and URL are its file name, whatever its folder.
Image notes: drop an image into `src/content/notes/images/` and `src/integrations/image-notes.mjs`
renames it to a slug and writes its note beside it, and deletes any note whose image is gone
(when `astro dev` starts and whenever an image changes while it runs, on demand with
`mise run image-notes`, and in the pre-commit hook). A build fails if an image has no note. Show any note in an MDX note's margin as a compact card: `<SideNote><Card note="…" variant="compact" /></SideNote>`.
The content model behind them, and the shop it feeds, is itself a note:
`src/content/notes/content-model.md` (`/notes/content-model/`). Read it before changing
notes, their pages or the shop.

## The shop

`shop.shortobsessions.com` is Shopify; this repo owns its theme and its product text.

- **`shop-theme/`** is the theme, built on Shopify's Skeleton theme (no sections, no JSON
  templates; the theme editor isn't used). The header and card are Liquid snippets that mirror
  `Card.astro` and the site's header. Its `assets/tokens.css`, `feedleheads.jpg` and `logo.svg`
  are copied in from the site by `pnpm shop-theme:assets` (gitignored: one source). Its links
  to the site use the `site_url` theme setting (production by default).
- **Local preview:** `astro dev` also runs `shopify theme dev` on a generated copy of the theme
  (`.shop-theme-dev/`, with `site_url` set to the dev server) at `PUBLIC_SHOP_URL` from
  `.env.development`, which the site's shop links use in dev. See
  `src/integrations/shop-theme-dev.mjs`.
- **Product notes** (`form: product`) are the product's text. A build's `dist/shop-sync.json`
  (`src/pages/shop-sync.json.ts`) renders them with their relationship groups, and
  `scripts/shop-sync.mjs` writes that to each product's description, SEO and `notes.*`
  metafields. Shopify owns status, variants, prices, stock and fulfilment.
- **Policy notes** (a field note with `shopPolicy`: `refund`, `contact-information`, `shipping`,
  `terms-of-service`; one note per policy) are the shop's legal policies. The same sync writes
  each to its Shopify store policy (what checkout shows) and lists them in the shop's
  `notes.policies` metafield, so `shop-theme/snippets/footer.liquid` links to the notes.
- **Deploying:** every push to `main` runs `.github/workflows/deploy.yml`: the site, then the
  theme (`scripts/shop-theme.mjs publish`, when its files changed), then the product sync. The
  sync's file is moved out of `dist/` before upload, so it's never public.
- **Relationship types** live in `src/content/relationship-types.yaml`.

Built with **Astro** (vanilla output, no React, no client framework). The Anna Atkins reader
is a single-file vanilla HTML/CSS/JS page (`src/pages/anna-atkins/index.astro`) that imports
its generated data and serves its images from `public/anna-atkins/`.

This repo is the extracted, tidied successor to the original `studio-tools` repo (formerly
`so.london`, GitHub `kivistudio/atkins-cyanotypes`), which kept the site tangled with a pile
of image-processing tools and data-acquisition scripts. Those stay behind in `studio-tools`.

## Engineering principles

These are load-bearing across every change. They override habits.

- **Always pin to the latest stable.** When picking a version for any dependency — Astro,
  Node, pnpm, anything in `package.json` — check the current stable release before pinning,
  and use it. If a major version dropped recently, read its migration notes.
- **Code for maintainability.** The next person to open a file should understand it without a
  tour. Clear naming, small focused files, intentional structure. If you're writing a comment
  to explain _what_ code does, rename the thing instead. Reserve comments for _why_.
- **Best software engineering practices, applied honestly.** Boring conventions over clever
  ones. One way to do each thing. Don't add abstraction until the second concrete use case
  exists. Don't introduce a framework or build tool unless its absence is actively painful.
- **Remove unused code.** When a change leaves code, CSS rules, data fields, files or
  comments that nothing uses any more, delete them in the same change — don't leave them
  "just in case". Before deleting, search the repo to confirm nothing references them.
- **Verify your own work.** Before claiming done, run the relevant smoke (`pnpm build`,
  `pnpm preview`, a Playwright screenshot). If you can't verify something, say so.

## Running locally

```sh
# One-time
mise trust                   # mise ignores this repo's [settings] until trusted
mise install                 # Node from mise.toml; pnpm from package.json's "packageManager"
mise run install
mise tasks                   # every other task (dev, build, preview, clean)
```

Browser testing — Playwright via uvx:

```sh
uvx --from playwright python your_test.py
```

## The Anna Atkins data

The reader imports two generated files and serves one image folder:

- `public/anna-atkins/plates.json` — 310 plates (catalog view): taxonomy, habitat, range,
  and the exact species string for the iNaturalist photo lookup.
- `public/anna-atkins/volumes.json` — 14 books (one per NYPL container), 741 pages in original
  book reading order (each recto followed by its verso scans): drives the flip-book + shelf.
- `public/anna-atkins/book/` — 741 NYPL `q`-size JPGs (~1600px long edge, ~970 MB committed).
  Every visual in the reader reads the same `{NNN}_{slug}_id{imageID}.jpg` per capture.

`volumes.json` is imported by `src/pages/anna-atkins/index.astro`: the shelf is rendered at
build time and the reader script receives it via Astro's `define:vars`. `plates.json` is
imported only by `src/pages/anna-atkins/catalog.astro` — the unfinished catalogue, parked on
its own unlinked, `noindex` page until it goes back on the main page.

**There is no data pipeline in this repo.** These artifacts are generated in the
`studio-tools` repo (from the NYPL API + a ~94 GB ProtonDrive archive of TIFF masters) and
copied here. To regenerate, run the pipeline there and copy the outputs over.

## Anna Atkins reader conventions

After changing the reader, open it in a desktop browser and flip through a Part. Check that:

- each page turn looks clean: no mirrored or see-through page shows during the flip;
- nothing behind the reader scrolls or flashes a scrollbar while it's open;
- the closed cover shows on its own, and every open spread pairs the right left and right pages;
- the page counter and page-jump box land on the page they say.

## Conventions to keep (site-wide)

- **`<script>` blocks for small interactivity** (the Anna Atkins reader), never a client
  framework.
- **Semantic HTML first.** Use the element that means what you intend, not a styled `<div>`.
  Landmarks (`<main>`, `<nav>`, `<header>`, `<footer>`); one `<h1>` per page (an `.sr-only`
  one is fine when the visible mark is a logo) and no skipped heading levels; a `<section>`
  with a heading for each thematic block; real lists (`<ul>`/`<ol>`/`<li>`) for lists;
  `<button>` for actions vs `<a>` for navigation; `<figure>`/`<figcaption>` for media; notes
  as an endnotes `<section>` (`role="doc-endnotes"`), never a page `<footer>`. Reach for
  `<div>`/`<span>` only when no semantic element fits (e.g. a pure layout wrapper).
- **The site name in prose is _short obsessions_** — lowercase, italic (`_short obsessions_`
  in Markdown, `<i class="about__name">` on the About page). Plain-text slots that can't carry
  italics (`<title>`, `aria-label`, `.sr-only`, code comments) keep "Short Obsessions". The
  phrase as a generic term or quoted search query ("short obsessions" in the Hyperfocus note) is not the
  name and stays plain.
- **Every article carries its dates.** Any page of prose (About, a note) shows when it
  was published. When its content changes, set
  its "Last updated on" date to that day (`<PageDates>` on pages, `updated` on notes). Fixing
  typos or markup alone isn't an update.
- **Outbound links never use `rel="noreferrer"`** (nor `referrerpolicy="no-referrer"` or a
  site-wide `<meta name="referrer">` that hides the origin). The author wants every site she
  links to (the NYPL, small blogs, tools) to see shortobsessions.com in its analytics.
- **`assets/` at the repo root is the shared asset library** for non-source files (encoded
  video, the intro image). Astro consumes from here via Vite `import`; Vite hashes the URLs in
  `dist/_astro/`.
- **`public/` is for files that need a fixed public URL** — `CNAME` and the `anna-atkins/`
  subtree (data + images).
- **Custom domain via `public/CNAME`.** GitHub Pages reads it on every deploy.

## Design system — where to look

- **`src/styles/tokens.css`** is the single source for every colour, type style, spacing
  step and tracking value. Each token's job (and the _why_, where it isn't obvious) is in
  the comment beside it — read it there, not here.
- **The design system artifact** (claude.ai, "Short Obsessions":
  https://claude.ai/artifact/UFMyjCE4jB74echqvhdB1d) is the visual reference and brand book:
  the Swiss and Tufte principles, voice, component anatomy.

The rules that aren't visible in the code:

- Use the tokens; no ad-hoc values. When no role fits, add a role token to `tokens.css`
  rather than using a palette value in a component.
- Every page, obsession pages included, loads `tokens.css` and overrides only what differs;
  page-specific values get page-specific names (`--atkins-paper`, not `--paper`).
- Desktop and tablet only for now: phones aren't a target, so don't spend effort on phone
  layouts until we decide to.

The site follows the Swiss / International Typographic Style (Müller-Brockmann, Ruder):
hierarchy from a small rational scale and active whitespace; ink + two accents;
flush-left, ragged-right; restraint over decoration.

## Build hygiene

- `public/anna-atkins/book/` (~970 MB) **is** committed on purpose — the site must be
  self-contained for GitHub Pages.

## Pitfalls observed in earlier sessions

- JSON-injection regexes that stopped on the first `;` silently truncated data (some titles
  contain semicolons). Always anchor on end-of-line.
- `body.style.overflow = 'hidden'` alone wasn't enough to suppress the document scrollbar
  during page flips; a `.reader-open` class on `<html>` that locks html + body fixed it.
- **`libvpx-vp9` produced larger files than `libx264` for the landing footage.** We ship only
  the H.264 mp4 (`assets/video/landing.mp4`). Don't add a webm back unless you've verified it's
  actually smaller.

## Committing

When a small, well-defined task is finished (and the build passes), commit it without
waiting to be asked: one commit per task, on the current feature branch, never on `main`.
Don't push or open a PR unless asked. Leave unrelated untracked files out of the commit.

## Deployment

GitHub Pages from GitHub Actions (`.github/workflows/deploy.yml`). Keep the
`node-version` of every workflow in `.github/workflows/` in sync with `mise.toml`. Repo:
`https://github.com/kivistudio/so.london`.

Every push to main deploys everything, in three jobs: `build` (the site), `deploy` (Pages,
in its own job because `deploy-pages` didn't find the artifact uploaded in the same job), then
`shop`, which builds again, runs the product and policy sync from the build's
`shop-sync.json` (moved out of `dist/` so it's never public), then publishes the theme
(`scripts/shop-theme.mjs publish`, only when the theme files differ from the commit the live
theme was built from; the previous live theme is kept as `rollback-<commit>`). The sync goes
first so the metafields the theme reads are in place when it goes live. There are no preview themes: the shop is previewed locally by `astro dev`.
The shop steps use a Dev Dashboard app, which has no permanent token: the job exchanges the
`SHOPIFY_CLIENT_ID` and `SHOPIFY_ADMIN_API` (the app's client secret) secrets for a 24-hour
Admin API token. The app needs `read_themes`, `write_themes`, `read_products`,
`write_products` and `write_legal_policies`.

## When in doubt

Read the actual content rather than guessing. For visual changes, run `mise run dev` and use
Playwright (via `uvx --from playwright python ...`) to screenshot what you change before
claiming success.
