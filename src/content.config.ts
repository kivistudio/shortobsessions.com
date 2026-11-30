import { defineCollection, reference } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

// Everything is a note: one flat folder, file name = id = slug. The `form`
// decides the URL and the required fields. Only the forms in use exist here;
// add one when a note needs it.

export const stages = ['idea', 'short-obsession', 'artifact', 'abandoned'] as const;

const shared = {
  title: z.string(),
  topics: z.array(reference('notes')).default([]),
  updated: z.coerce.date().optional(),
};

const notes = defineCollection({
  loader: glob({ base: './src/content/notes', pattern: '*.{md,mdx}' }),
  schema: z.discriminatedUnion('form', [
    z.object({
      ...shared,
      form: z.literal('field-note'),
      date: z.coerce.date(),
      stage: z.enum(stages),
    }),
    z.object({
      ...shared,
      form: z.literal('journal'),
      date: z.coerce.date(),
    }),
    z.object({
      ...shared,
      form: z.literal('topic'),
    }),
  ]),
});

export const collections = { notes };
