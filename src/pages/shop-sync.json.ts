// What the shop shows of the notes: the input of scripts/shop-sync.mjs, which
// writes it to Shopify. `products`: each product note with a shopHandle.
// `policies`: each field note with a shopPolicy, for Shopify's store policy of
// that type (checkout only ever shows Shopify's own policies). Built here so
// the shop uses the site's own rendering and link graph; every URL in it is
// absolute, because the shop is on another domain.
import type { APIRoute } from 'astro';
import { getCollection } from 'astro:content';
import { getImage } from 'astro:assets';
import { SITE, getTopicTitles, relationshipGroups, noteTitle, noteUrl, opening, type Note } from '../lib/notes';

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

// Shopify's ShopPolicyType for each shopPolicy.
const policyTypes = {
  refund: 'REFUND_POLICY',
  'contact-information': 'CONTACT_INFORMATION',
  shipping: 'SHIPPING_POLICY',
  'terms-of-service': 'TERMS_OF_SERVICE',
} as const;

async function policies() {
  const notes = await getCollection('notes', (note) => note.data.form === 'field-note' && !!note.data.shopPolicy);
  const seen = new Map<string, string>();
  return notes.map((note) => {
    if (note.data.form !== 'field-note' || !note.data.shopPolicy) throw new Error('unreachable');
    const { shopPolicy } = note.data;
    const other = seen.get(shopPolicy);
    if (other) throw new Error(`${note.id} and ${other} are both shopPolicy: ${shopPolicy}; a policy is one note.`);
    seen.set(shopPolicy, note.id);
    const html = note.rendered?.html;
    if (!html) throw new Error(`${note.id}: a policy note needs a body, in Markdown (.md).`);
    return {
      note: note.id,
      type: policyTypes[shopPolicy],
      title: note.data.title,
      url: absolute(noteUrl(note) as string),
      bodyHtml: absoluteLinks(html),
    };
  });
}

async function products() {
  const notes = await getCollection('notes', (note) => note.data.form === 'product' && !!note.data.shopHandle);
  return Promise.all(
    notes.map(async (note) => {
      if (note.data.form !== 'product' || !note.data.shopHandle) throw new Error('unreachable');
      const html = note.rendered?.html;
      if (!html) throw new Error(`${note.id}: a product note needs a body, in Markdown (.md).`);
      const groups = await relationshipGroups(note);
      return {
        note: note.id,
        handle: note.data.shopHandle,
        title: note.data.title,
        descriptionHtml: absoluteLinks(html),
        seo: { title: note.data.title, description: opening(note, 160) },
        status: note.data.status,
        topics: await getTopicTitles(note),
        relationshipGroups: await Promise.all(
          groups.map(async (group) => ({
            label: group.label,
            schema: group.schema ?? null,
            cards: await Promise.all(group.notes.map(card)),
          })),
        ),
      };
    }),
  );
}

export const GET: APIRoute = async () => {
  const payload = { products: await products(), policies: await policies() };
  return new Response(JSON.stringify(payload, null, 2), { headers: { 'Content-Type': 'application/json' } });
};
