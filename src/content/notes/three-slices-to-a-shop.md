---
title: Three slices to a shop
form: journal
date: 2026-11-30
---

Today's design: [Content model — shortobsessions.com + shop](/notes/content-model/). It ships in three slices.

**Slice 1 — publish this design on the site, using the model itself**

- New menu now: About · Field notes · Journal · Shop. Old URLs (`/notes/`, `/how/`, `/inspirations/`) don't matter for now; no redirects yet.
- This spec goes up as a reference of how the shop is designed. it's a spec of the shop. Post it **as written**, removing anything that is of time rather than timeless, including file paths (routes can stay) as a field note. Create new topics **specs** and **ai generated** and tag this field note. Slices go to a todays' journal entry.
- Decorate the journal entry with some of the screenshots in asset folder showcasing today's design. delete the rest

Build only what that tasks needs, don't update what you don't need to.
Delete the unused placeholder `species`/`plates`/`products` collections and their content.
build and validate before finishing

**Slice 2 — launch the shop**

Skeleton theme in `shop-theme/` + CI deploy (Header and Card as Liquid snippets), T-shirt (and poster) product notes, link types (`grew-from`, `uses`), sync script, shop landing and product page as designed, plus whatever shortobsessions.com needs for launch.

**Slice 3 — the rest**

Migrate How?, Notes, Inspirations, About into notes and links; redirects; topic pages; filters; journeys; JSON-LD, `.md` copies, `llms.txt`.
Update the design system

![Design: the Field notes view, cards with orange borders, subject pills and a quiet stage on each](../../assets/notes/design-field-notes-cards.png)

![Design: a note page, Web analytics, with margin notes and its Uses, Related and Linked from groups](../../assets/notes/design-note-page.png)

![Design: an image note, Google defines short obsessions, and the T-shirt it grew into](../../assets/notes/design-image-note-grew-into.png)

![Design: the AI Overview T-shirt product page in the shop, with Grew from, Uses and Related cards](../../assets/notes/design-tshirt-product-page.png)
