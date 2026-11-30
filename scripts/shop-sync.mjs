// Writes each product note to its Shopify product: the description (the
// note's body), the SEO title and description (its title and the opening of
// its body), and metafields in the `notes` namespace for the theme: the status,
// the subjects and the link groups as compact cards.
//
// Shopify owns everything else (published or draft, variants, prices, stock,
// fulfilment); this never touches it.
//
// Input: the site's /shop-sync.json, built by src/pages/shop-sync.json.ts.
//
//   SHOPIFY_STORE=<shop>.myshopify.com SHOPIFY_ADMIN_TOKEN=… \
//     node scripts/shop-sync.mjs [url or file] [--dry-run]
//
// Defaults to the live site's file, so the shop links to pages and images
// that are already deployed. Fails, before writing anything, if a note's
// shopHandle isn't a product in Shopify.

import { readFile } from 'node:fs/promises';

const API_VERSION = '2026-10';
const NAMESPACE = 'notes';

const args = process.argv.slice(2);
const dryRun = args.includes('--dry-run');
const source = args.find((arg) => !arg.startsWith('--')) ?? 'https://shortobsessions.com/shop-sync.json';

const { SHOPIFY_STORE: store, SHOPIFY_ADMIN_TOKEN: token } = process.env;
if (!store || !token) {
  console.error('Set SHOPIFY_STORE (<shop>.myshopify.com) and SHOPIFY_ADMIN_TOKEN.');
  process.exit(1);
}

async function readSource() {
  if (!/^https?:\/\//.test(source)) return JSON.parse(await readFile(source, 'utf8'));
  const response = await fetch(source);
  if (!response.ok) throw new Error(`${source}: ${response.status} ${response.statusText}`);
  return response.json();
}

async function admin(query, variables) {
  const response = await fetch(`https://${store}/admin/api/${API_VERSION}/graphql.json`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Shopify-Access-Token': token },
    body: JSON.stringify({ query, variables }),
  });
  if (!response.ok) throw new Error(`Shopify: ${response.status} ${response.statusText}`);
  const { data, errors } = await response.json();
  if (errors) throw new Error(`Shopify: ${JSON.stringify(errors)}`);
  return data;
}

async function productId(handle) {
  const data = await admin(
    'query ($handle: String!) { productByIdentifier(identifier: { handle: $handle }) { id } }',
    { handle },
  );
  return data.productByIdentifier?.id ?? null;
}

const metafield = (key, type, value) => ({ namespace: NAMESPACE, key, type, value });

const products = await readSource();

const ids = await Promise.all(products.map((product) => productId(product.handle)));
const missing = products.filter((_, index) => !ids[index]);
if (missing.length > 0) {
  for (const product of missing) console.error(`${product.note}: no Shopify product with the handle "${product.handle}".`);
  process.exit(1);
}

for (const [index, product] of products.entries()) {
  const input = {
    id: ids[index],
    descriptionHtml: product.descriptionHtml,
    seo: product.seo,
    metafields: [
      metafield('status', 'single_line_text_field', product.status),
      metafield('topics', 'json', JSON.stringify(product.topics)),
      metafield('link_groups', 'json', JSON.stringify(product.linkGroups)),
    ],
  };
  if (dryRun) {
    console.log(JSON.stringify(input, null, 2));
    continue;
  }
  const data = await admin(
    'mutation ($product: ProductUpdateInput!) { productUpdate(product: $product) { userErrors { field message } } }',
    { product: input },
  );
  const { userErrors } = data.productUpdate;
  if (userErrors.length > 0) throw new Error(`${product.note}: ${JSON.stringify(userErrors)}`);
  console.log(`${product.note} → ${product.handle}`);
}
