// What the shop shows of each product note: the input of scripts/shop-sync.mjs,
// which writes it to Shopify. Built here so the shop uses the site's own
// rendering and link graph; every URL in it is absolute, because the shop is
// on another domain.
import type { APIRoute } from 'astro';
import { getCollection } from 'astro:content';
import { getImage } from 'astro:assets';
import { SITE, getTopicTitles, linkGroups, noteTitle, noteUrl, opening, type Note } from '../lib/notes';

const absolute = (url: string) => (url.startsWith('/') ? `${SITE}${url}` : url);

const absoluteLinks = (html: string) => html.replace(/(href|src)="\/(?!\/)/g, `$1="${SITE}/`);

async function cardImage(src: ImageMetadata, alt: string) {
  const { src: url, attributes } = await getImage({ src, width: 720 });
  return { src: absolute(url), alt, width: attributes.width, height: attributes.height };
}

// A compact card, as the shop's card snippet takes it.
async function card(note: Note) {
  const url = noteUrl(note);
  const image = note.data.form === 'image' || note.data.form === 'product' ? note.data.image : undefined;
  const showsText = note.data.form !== 'image' && note.data.form !== 'product';
  return {
    title: noteTitle(note),
    url: url && absolute(url),
    text: showsText ? opening(note) : null,
    image: image ? await cardImage(image.src, image.alt) : null,
    status: note.data.form === 'product' ? note.data.status : null,
    topics: await getTopicTitles(note),
  };
}

export const GET: APIRoute = async () => {
  const products = await getCollection('notes', (note) => note.data.form === 'product' && !!note.data.shopHandle);
  const payload = await Promise.all(
    products.map(async (note) => {
      if (note.data.form !== 'product' || !note.data.shopHandle) throw new Error('unreachable');
      const html = note.rendered?.html;
      if (!html) throw new Error(`${note.id}: a product note needs a body, in Markdown (.md).`);
      const groups = await linkGroups(note);
      return {
        note: note.id,
        handle: note.data.shopHandle,
        descriptionHtml: absoluteLinks(html),
        seo: { title: note.data.title, description: opening(note, 160) },
        status: note.data.status,
        topics: await getTopicTitles(note),
        linkGroups: await Promise.all(
          groups.map(async (group) => ({
            label: group.label,
            schema: group.schema ?? null,
            cards: await Promise.all(group.notes.map(card)),
          })),
        ),
      };
    }),
  );
  return new Response(JSON.stringify(payload, null, 2), { headers: { 'Content-Type': 'application/json' } });
};
