// Writes the notes to Shopify.
//
// Each product note goes to its Shopify product: the title and SEO title (the
// note's title; the handle stays as it is), the description (its body), the
// SEO description (the opening of its body), and metafields in the `notes`
// namespace for the theme: the status, the subjects and the relationship
// groups as compact cards. Shopify owns everything
// else (published or draft, variants, prices, stock, fulfilment); this never
// touches it.
//
// Each policy note (a field note with a shopPolicy) goes to Shopify's store
// policy of that type, which checkout shows. The shop's notes.policies
// metafield lists them ({ type, title, url }), so the theme's footer links to
// the notes instead of Shopify's policy pages. It's written even when empty,
// so a policy that loses its note links to Shopify's page again (which keeps
// the note's last text: nothing here deletes a policy).
//
// Input: a build's dist/shop-sync.json (src/pages/shop-sync.json.ts). The
// deploy workflow moves it out of dist/ before the site is uploaded, so it's
// never public, and runs this once the site is deployed, so the shop links to
// pages and images that are already live.
//
//   SHOPIFY_STORE=<shop>.myshopify.com SHOPIFY_ADMIN_TOKEN=… \
//     node scripts/shop-sync.mjs <file> [--dry-run]
//
// The token needs the write_products and write_legal_policies scopes. Fails,
// before writing anything, if a note's shopHandle isn't a product in Shopify.

import { readFile } from 'node:fs/promises';

const API_VERSION = '2026-10';
const NAMESPACE = 'notes';

const args = process.argv.slice(2);
const dryRun = args.includes('--dry-run');
const source = args.find((arg) => !arg.startsWith('--'));

const { SHOPIFY_STORE: store, SHOPIFY_ADMIN_TOKEN: token } = process.env;
if (!source || !store || !token) {
  console.error('Usage: SHOPIFY_STORE=<shop>.myshopify.com SHOPIFY_ADMIN_TOKEN=… node scripts/shop-sync.mjs <file> [--dry-run]');
  process.exit(1);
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

const { products, policies } = JSON.parse(await readFile(source, 'utf8'));

const ids = await Promise.all(products.map((product) => productId(product.handle)));
const missing = products.filter((_, index) => !ids[index]);
if (missing.length > 0) {
  for (const product of missing) console.error(`${product.note}: no Shopify product with the handle "${product.handle}".`);
  process.exit(1);
}

for (const [index, product] of products.entries()) {
  const input = {
    id: ids[index],
    title: product.title,
    descriptionHtml: product.descriptionHtml,
    seo: product.seo,
    metafields: [
      metafield('status', 'single_line_text_field', product.status),
      metafield('topics', 'json', JSON.stringify(product.topics)),
      metafield('relationship_groups', 'json', JSON.stringify(product.relationshipGroups)),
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

for (const policy of policies) {
  const input = { type: policy.type, body: policy.bodyHtml };
  if (dryRun) {
    console.log(JSON.stringify(input, null, 2));
    continue;
  }
  const data = await admin(
    'mutation ($shopPolicy: ShopPolicyInput!) { shopPolicyUpdate(shopPolicy: $shopPolicy) { userErrors { field message } } }',
    { shopPolicy: input },
  );
  const { userErrors } = data.shopPolicyUpdate;
  if (userErrors.length > 0) throw new Error(`${policy.note}: ${JSON.stringify(userErrors)}`);
  console.log(`${policy.note} → ${policy.type}`);
}

const policyLinks = policies.map(({ type, title, url }) => ({ type, title, url }));
const { shop } = await admin('query { shop { id } }');
const shopMetafield = { ownerId: shop.id, ...metafield('policies', 'json', JSON.stringify(policyLinks)) };
if (dryRun) {
  console.log(JSON.stringify(shopMetafield, null, 2));
} else {
  const data = await admin(
    'mutation ($metafields: [MetafieldsSetInput!]!) { metafieldsSet(metafields: $metafields) { userErrors { field message } } }',
    { metafields: [shopMetafield] },
  );
  const { userErrors } = data.metafieldsSet;
  if (userErrors.length > 0) throw new Error(`notes.policies: ${JSON.stringify(userErrors)}`);
  console.log(`notes.policies → ${policyLinks.length} policies`);
}
