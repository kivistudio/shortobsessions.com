import { defineCollection, reference } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';
import { relationshipTypeIds } from './lib/relationship-types';

// Everything is a note. Folders are only for whoever edits the files
// (journal entries sit in journal/, named by date; image notes in images/,
// beside their image): the id, and so the URL,
// is the file name alone, so moving a file never breaks a link. The `form`
// decides the URL and the required fields. Only the forms in use exist here;
// add one when a note needs it.

export const statuses = ['idea', 'short-obsession', 'artifact', 'abandoned'] as const;

// The Shopify store policies a field note can be (scripts/shop-sync.mjs writes
// the note to it, so checkout shows the same text as the site).
export const shopPolicies = ['refund', 'contact-information', 'shipping', 'terms-of-service'] as const;

// A link to another note: `{ to: <id>, as: <relationship type> }`. `as` is optional;
// a link without one is shown under "Related". Relationship types live in
// content/relationship-types.yaml; an unknown one, or an unknown key, fails the build.
const link = z.object({ to: reference('notes'), as: z.enum(relationshipTypeIds).optional() }).strict();

const shared = {
  topics: z.array(reference('notes')).default([]),
  related: z.array(link).default([]),
  updated: z.coerce.date().optional(),
};

const notes = defineCollection({
  loader: glob({
    base: './src/content/notes',
    pattern: '**/*.{md,mdx}',
    generateId: ({ entry }) => entry.replace(/^.*\//, '').replace(/\.mdx?$/, ''),
  }),
  schema: ({ image }) => {
    const noteImage = z.object({
      src: image(),
      // For a screenshot, the text in it.
      alt: z.string().min(1),
      // Naming system: subject, place, month year.
      caption: z.string().optional(),
    });
    return z.discriminatedUnion('form', [
      z.object({
        ...shared,
        title: z.string(),
        form: z.literal('field-note'),
        date: z.coerce.date(),
        status: z.enum(statuses),
        shopPolicy: z.enum(shopPolicies).optional(),
      }),
      z.object({
        ...shared,
        // No title: an entry's date is its heading.
        form: z.literal('journal'),
        date: z.coerce.date(),
      }),
      z.object({
        ...shared,
        // Optional: the page falls back to the caption.
        title: z.string().optional(),
        form: z.literal('image'),
        date: z.coerce.date(),
        image: noteImage,
      }),
      z.object({
        ...shared,
        title: z.string(),
        form: z.literal('topic'),
      }),
      z.object({
        ...shared,
        title: z.string(),
        // Material, colour, sizes and price are Shopify variant data, not fields.
        form: z.literal('product'),
        status: z.enum(statuses),
        // The product's handle in Shopify. Without one the product isn't in the
        // shop yet: its cards link nowhere and the sync skips it.
        shopHandle: z.string().optional(),
        image: noteImage.optional(),
      }),
    ]);
  },
});

export const collections = { notes };
