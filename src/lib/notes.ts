import { getCollection, getEntries, type CollectionEntry } from 'astro:content';
import { relationshipTypes } from './relationship-types';

export type Note = CollectionEntry<'notes'>;
export type DatedNote = Extract<Note, { data: { date: Date } }>;

const isDated = (note: Note): note is DatedNote => 'date' in note.data;

export async function getNotes(...forms: Note['data']['form'][]): Promise<DatedNote[]> {
  const notes = await getCollection('notes', (note) => forms.includes(note.data.form));
  return notes.filter(isDated).sort((a, b) => b.data.date.valueOf() - a.data.date.valueOf());
}

export async function getTopicTitles(note: Note): Promise<string[]> {
  const topics = await getEntries(note.data.topics);
  return topics.map(noteTitle);
}

export const formatDate = (date: Date) =>
  date.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });

// Journal entries have no title: their date is their heading. An image note's
// title is optional and falls back to its caption, then its alt text.
export function noteTitle(note: Note): string {
  if (note.data.form === 'image') return note.data.title ?? note.data.image.caption ?? note.data.image.alt;
  return 'title' in note.data ? note.data.title : formatDate(note.data.date);
}

export const isoDate = (date: Date) => date.toISOString().slice(0, 10);

// The opening of the body as plain text: what cards and the meta description
// show in place of a separate summary field.
export function opening(note: Note, maxLength = 300): string {
  const text = (note.body ?? '')
    // MDX: drop import/export statements and components with what they wrap.
    .replace(/^(import|export) [\s\S]*?(;|\n\);?)\s*$/gm, '')
    .replace(/<([A-Z]\w*)[^>]*>[\s\S]*?<\/\1>|<[A-Z][^>]*\/>/g, '')
    .replace(/<[^>]+>/g, '')
    .split('\n')
    .filter((line) => !/^\s*(#|!\[|```|\|)/.test(line))
    .map((line) => line.replace(/^\s*(>|[-*]|\d+\.)\s+/, ''))
    .join(' ')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/[*_`]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  return text.length <= maxLength ? text : `${text.slice(0, maxLength).replace(/\s+\S*$/, '')}…`;
}

export const SITE = 'https://shortobsessions.com';
// The local shop preview in dev (.env.development), the shop in a build.
export const SHOP = import.meta.env.PUBLIC_SHOP_URL ?? 'https://shop.shortobsessions.com';

// Where a note lives. A product's page is in the shop, never on this site,
// and a product without a shop handle has nowhere to link to yet.
export function noteUrl(note: Note): string | null {
  if (note.data.form === 'product') {
    return note.data.shopHandle ? `${SHOP}/products/${note.data.shopHandle}` : null;
  }
  if (note.data.form === 'topic') return `/topics/${note.id}/`;
  return `/notes/${note.id}/`;
}

export interface RelationshipGroup {
  label: string;
  // The schema.org property structured data emits for these links.
  schema?: string;
  notes: Note[];
}

const linksOf = (note: Note) => note.data.related.map((link) => ({ id: link.to.id, as: link.as ?? null }));

// A note's relationship groups, in relationship-type order: each type's stored links (Grew
// from), then the computed inverse (Grew into), then links without a type (Related).
export async function relationshipGroups(note: Note): Promise<RelationshipGroup[]> {
  const all = await getCollection('notes');
  const byId = new Map(all.map((entry) => [entry.id, entry]));
  const resolve = (id: string) => {
    const target = byId.get(id);
    if (!target) throw new Error(`${note.id} links to "${id}", which isn't a note.`);
    return target;
  };
  const outgoing = (as: string | null) => linksOf(note).filter((link) => link.as === as).map((link) => resolve(link.id));
  const incoming = (as: string) =>
    all.filter((other) => linksOf(other).some((link) => link.id === note.id && link.as === as));

  const groups: RelationshipGroup[] = Object.entries(relationshipTypes).flatMap(([id, type]) => [
    { label: type.label, schema: type.schema, notes: outgoing(id) },
    { label: type.inverse, notes: incoming(id) },
  ]);
  groups.push({ label: 'Related', notes: outgoing(null) });
  return groups.filter((group) => group.notes.length > 0);
}
