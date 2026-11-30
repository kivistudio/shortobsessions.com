import { z } from 'astro/zod';
import { parse } from 'yaml';
import raw from '../content/relationship-types.yaml?raw';

const relationshipTypeSchema = z.object({
  label: z.string(),
  inverse: z.string(),
  schema: z.string().optional(),
});

export type RelationshipType = z.infer<typeof relationshipTypeSchema>;

export const relationshipTypes: Record<string, RelationshipType> = z.record(z.string(), relationshipTypeSchema).parse(parse(raw));

export const relationshipTypeIds = Object.keys(relationshipTypes) as [string, ...string[]];
