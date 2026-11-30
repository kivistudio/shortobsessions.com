import { getCollection, getEntries, type CollectionEntry } from 'astro:content';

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
