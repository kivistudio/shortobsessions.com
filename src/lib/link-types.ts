import { z } from 'astro/zod';
import { parse } from 'yaml';
import raw from '../content/link-types.yaml?raw';

const linkTypeSchema = z.object({
  label: z.string(),
  inverse: z.string(),
  schema: z.string().optional(),
});

export type LinkType = z.infer<typeof linkTypeSchema>;

export const linkTypes: Record<string, LinkType> = z.record(z.string(), linkTypeSchema).parse(parse(raw));

export const linkTypeIds = Object.keys(linkTypes) as [string, ...string[]];
