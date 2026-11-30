import { defineCollection, reference } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

// Everything is a note. Folders are only for whoever edits the files
// (journal entries sit in journal/, named by date): the id, and so the URL,
// is the file name alone, so moving a file never breaks a link. The `form`
// decides the URL and the required fields. Only the forms in use exist here;
// add one when a note needs it.

export const stages = ['idea', 'short-obsession', 'artifact', 'abandoned'] as const;

const shared = {
  topics: z.array(reference('notes')).default([]),
  updated: z.coerce.date().optional(),
};

const notes = defineCollection({
  loader: glob({
    base: './src/content/notes',
    pattern: '**/*.{md,mdx}',
    generateId: ({ entry }) => entry.replace(/^.*\//, '').replace(/\.mdx?$/, ''),
  }),
  schema: z.discriminatedUnion('form', [
    z.object({
      ...shared,
      title: z.string(),
      form: z.literal('field-note'),
      date: z.coerce.date(),
      stage: z.enum(stages),
    }),
    z.object({
      ...shared,
      // No title: an entry's date is its heading.
      form: z.literal('journal'),
      date: z.coerce.date(),
    }),
    z.object({
      ...shared,
      title: z.string(),
      form: z.literal('topic'),
    }),
  ]),
});

export const collections = { notes };
