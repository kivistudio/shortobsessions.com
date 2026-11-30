---
title: Content model — shortobsessions.com + shop
form: field-note
date: 2026-11-30
status: idea
topics: [specs, ai-generated]
---

## Principles

- Everything is an **object**: a note describing a thing. Lists (Field notes, Journal, topic pages) are **views**.
- Git is the source of truth. Shopify is a publish target.
- One way to do each thing. A new form only when it changes the URL or the required fields.

## One collection: `notes`

One folder of notes, and one of their images. Subfolders are allowed and only help whoever edits the files: journal entries sit in their own folder, each file named by its date, and image notes sit beside their image in another. File name = id = slug, whatever the folder, so moving a file never breaks a link; file names must be unique across folders.

Shared fields (every form):

| Field     | Notes                                                                                                                                                                                                                                                                                                                                                           |
| --------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `title`   | Required except on `image` and `journal` notes.                                                                                                                                                                                                                                                                                                                 |
| `form`    | `field-note` · `journal` · `image` · `link` · `topic` · `product`                                                                                                                                                                                                                                                                                               |
| `topics`  | References to notes with `form: topic`. Shown as the subject pills (teal).                                                                                                                                                                                                                                                                                      |
| `related` | Links to other notes. Each entry is `{ to: <id>, as: <relationship type> }`; `as` is optional, and a link without it is shown under "Related". See **Links** below.                                                                                                                                                                                                                            |
| `updated` | Optional. Set when a note grows or changes status.                                                                                                                                                                                                                                                                                                               |
| `image`   | Optional: `src` (a file in the notes' image folder, Astro `image()`), `alt` (required; for screenshots, the text in the screenshot), `caption` (optional, naming system: subject, place, month year). One per note; more images go in the body. Also the product image on cards. An image note's card shows only the image; the note page shows it as a figure. |
| body      | Required except on `image` and `link` notes. Its opening is what cards, the meta description, search snippets and `llms.txt` use; there is no separate summary field. **Every note has its own page**, even an idea that is only an /image or a summary (its page shows that, plus its links). Cards show the opening of the body, or the image.                |

Per form:

| `form`       | Extra fields                                                                                                                                                                                                                                               | URL                                                                          |
| ------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| `field-note` | `date` (required), `status` (required), `shopPolicy` (optional: `refund` · `contact-information` · `shipping` · `terms-of-service`; makes the note that Shopify store policy, see **Products and the shop**) | `/notes/<slug>/`                                                             |
| `journal`    | `date` (required). No title: the date is its heading.                                                                                                                                                                                                      | `/notes/<slug>/`                                                             |
| `image`      | `image` (required), `date` (required). Title optional: the page falls back to the caption. No status. Drop an image into the image notes' folder and the note is written for you, with today's date and alt text guessed from the file name, ready to edit. | `/notes/<slug>/`                                                             |
| `link`       | `url` (required, an external page). The card shows the site name and page title, plus your note if any. No status.                                                                                                                                          | `/notes/<slug>/`                                                             |
| `topic`      | —                                                                                                                                                                                                                                                          | `/topics/<slug>/`                                                            |
| `product`    | `status` (required), `shopHandle` (optional). Material, colour, sizes and price are Shopify variant data, not note fields.                                                                                                                                  | `shop.shortobsessions.com/products/<shopHandle>/` — never a page on our site |

A journal entry is never converted. When it grows into a field note, the field note is a new note with a `grew-from` link to the entry, and the entry stays in the Journal as it was.

**Growing into something else is a new object.** When an idea becomes an article or a product, the idea stays as it is (usually `status: idea` forever) and a new note is created with a `grew-from` link to the idea. The new note has its own status. Pages show "Grew from" (stored) and "Grew into" (computed). Example: the AI Overview screenshot (idea) → grewInto → the T-shirt (product, short obsession).

Makers (Printful) and tools (Jost, PostHog) are ordinary notes, reached with `uses` links. Inspirations become `link` notes (Marginalia, Atlantic 1866, gwern.net…).

**About** is an ordinary field note at `/notes/about/`; the menu's About points to it and `/about/` redirects there.

## Links

One way to connect notes: the `related` list.

```yaml
related:
  - { to: google-defines-short-obsessions, as: grew-from }
  - { to: printful, as: uses }
  - { to: jost, as: uses }
  - { to: hyperfocus } # no type: shown under "Related"
```

**Relationship types** live in one data file, not in code. Adding a type is adding an entry; nothing else changes.

```yaml
grew-from: { label: Grew from, inverse: Grew into, schema: isBasedOn }
uses: { label: Uses, inverse: Used in }
```

- `label` is the heading on the linking note; `inverse` is the heading on the linked note, computed, never stored.
- `schema` (optional) is the schema.org property structured data emits for the link.
- `requiredOn` / `max` (optional, none used yet) are checked by the graph.
- An unknown type fails the build, so typos can't invent new types.
- Name: in YAML the key is `as` (it reads as "jost as uses"); in docs and code these are **relationship types**. Two types to start: `grew-from` and `uses`.

## Statuses

`status: idea | short-obsession | artifact | abandoned`

```
idea → short obsession → artifact     (it became something)
                       ↘ abandoned    (it faded or hit a dead end)
```

An artifact can later become abandoned (a note no longer tended, a product no longer made).

- Required on field notes and products. Absent on journal, image, link and topic notes: a screenshot or a bookmark doesn't grow itself; what grows from it is a new note with a `grew-from` link.
- New field notes start as `idea`: publishing early is the default.
- Set by hand. **Status never controls whether a product is published in Shopify.**
- Dots and a word in the card's meta line, the note header and the shop product page; never in link labels or compact cards. The marker links to a note explaining the statuses (in Ela's own words; credits Maggie Appleton and Mike Caulfield as inspiration).
- Changing status sets `updated`.

## Views

Menu: About · Field notes · Journal (+ Shop).

| View        | URL               | Shows                                                                                                                                                                                                                                                                                                |
| ----------- | ----------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Field notes | `/field-notes/`   | Field notes, image and link notes (and products), never journal entries. Cards (Pinterest-style, no fixed height, orange border): the image, or the title and the opening of the body; subject pills; quiet status and date. Filter by subject, type (field note, image, link, product), status, date. |
| Journal     | `/journal/`       | Full journal entries, newest first, each with its own link. Not cards. Numbered pages (`/journal/2/`…), so crawlers reach every entry.                                                                                                                                                               |
| Topic       | `/topics/<slug>/` | The topic's own text, then the Field notes cards filtered to that subject                                                                                                                                                                                                                            |
| All         | `/notes/`         | Everything, newest first (plain index for readers and crawlers)                                                                                                                                                                                                                                      |

Garden and stream: Field notes are the garden (linked, revised), Journal is the stream (dated).

## Margin notes

Any note can appear in the margin of another as a **compact card** (the same Card, small). There is no separate "aside" type. A marker in the text reveals it.

## Links and the graph

- Links in text: ordinary Markdown links (`[web analytics](/notes/web-analytics/)`). `[[…]]` wikilinks only if this gets tedious.
- The graph (~40 lines, no plugin): at build time reads every note's reference fields and the links in its body, builds "linked from" for each note, and **fails the build** on a link to a note that doesn't exist, `topics` pointing at a non-topic, an unknown relationship type, a broken `requiredOn`/`max` rule, or a `grew-from` cycle. Computes inverse headings (Grew into, Used in).
- Each note page shows "Linked from".

## Products and the shop

- Shop: Shopify on `shop.shortobsessions.com`, **Skeleton theme**, theme code in the site's repo, deployed by CI with the Shopify CLI (Theme Access password as CI secret). Not Shopify's GitHub integration (it writes admin edits back to the repo and needs the theme at the branch root). The theme editor is not used.
- Ownership: Shopify owns published/draft, variants, prices, stock, fulfilment (Printful, creativehub). Git owns everything in the product note.
- Sync (git → Shopify Admin API), for products with a `shopHandle`: description (from body), SEO title/description (from the title and the opening of the body), metafields (typed links with their labels, topics, status for display, notes that link to it). Fails if the handle doesn't exist in Shopify.
- Policies (returns, contact information, shipping, terms of service) are ordinary field notes with a `shopPolicy`, at most one note per policy (two fail the build). The sync writes each note's body to Shopify's store policy of that type, because checkout only shows Shopify's own policies, and lists the notes in a shop metafield so the shop footer links to the notes rather than Shopify's policy pages. Policies without a note (Shopify's generated privacy policy) keep Shopify's page.
- On shortobsessions.com, products appear as compact cards (image, title, status) wherever they're linked, linking to the shop only if `shopHandle` is set. **No prices** on the Astro site for now (prices live in Shopify).
- Shop landing (Skeleton): the products as `product` cards (cut-out image on the faint feedleheads background, title and detail, price, size, Buy now).
- Product page (Skeleton): price, size and **Buy now** (no cart at launch: Buy now goes straight to Shopify checkout through a cart permalink); plus description and the note's relationship groups (Grew from, Uses, Related) as compact cards linking back to shortobsessions.com and structured data from the metafields. Shares the design tokens with the site.

## AI and crawlers

Static HTML; JSON-LD per form with `about`, `mentions`, and the `schema` property of each typed link (e.g. `isBasedOn` for `grew-from`), pointing at canonical URLs across both domains; a Markdown copy of each note at `/notes/<slug>.md`; `llms.txt` built from titles and the opening of each body.

## One set of parts

Two shared components, used on every page of the site and the shop:

- **Header**: so.. mark and the one-line menu (About · Field notes · Journal · Shop), light or dark.
- **Card**, three variants from one component:
  - `note`: orange border; image notes show only the image; text notes show the title and the opening of the body; subject pills (teal, `#6FB5A8`); quiet status and date.
  - `compact`: the same, small, without the status and date: margin notes and every relationship group (Grew from, Grew into, Uses, Related, Linked from).
  - `product`: no border, image on transparent, title above, price/size/Buy now (shop landing).

Statuses are quiet: dots plus a word in the meta line. Subjects are the prominent element.
