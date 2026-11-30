// Drop an image into src/content/notes/images/ and it becomes an image note:
// the file is renamed to a slug and a Markdown note is written beside it, with
// today's date and alt text guessed from the file name, ready to edit.
// A note whose image is gone (deleted or renamed) is deleted; a renamed image
// gets a fresh note.
//
// When this runs:
//   - `astro dev`: on start, and whenever an image is added, renamed or
//     deleted while it runs;
//   - on demand: `mise run image-notes` (runs this file);
//   - before each commit: the pre-commit hook in .githooks/.
// A build never writes notes: it fails if an image has none, so a note only
// reaches the site once it's in git.

import { existsSync, readFileSync, readdirSync, renameSync, unlinkSync, writeFileSync } from 'node:fs';
import { basename, dirname, extname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const IMAGES_DIR = fileURLToPath(new URL('../content/notes/images/', import.meta.url));
const IMAGE_EXTENSIONS = new Set(['.png', '.jpg', '.jpeg', '.webp', '.gif', '.avif']);
const SRC_LINE = /^(\s*src:\s*)\.\/(.+?)\s*$/m;

const slugify = (name) =>
  name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

const today = () => new Date().toISOString().slice(0, 10);

const isImage = (file) => IMAGE_EXTENSIONS.has(extname(file).toLowerCase());

const isNote = (file) => ['.md', '.mdx'].includes(extname(file));

const inImagesDir = (file) => dirname(file) === join(IMAGES_DIR, '.');

// The image file a note points at, or null if it has no `src: ./…` line.
function imageOf(note) {
  const match = readFileSync(note, 'utf8').match(SRC_LINE);
  return match ? join(IMAGES_DIR, match[2]) : null;
}

function scan() {
  if (!existsSync(IMAGES_DIR)) return { orphanNotes: [], imagesWithoutNotes: [] };
  const files = readdirSync(IMAGES_DIR).map((file) => join(IMAGES_DIR, file));
  const notes = files.filter(isNote);
  const pointedAt = new Set(notes.map(imageOf));
  return {
    orphanNotes: notes.filter((note) => imageOf(note) && !existsSync(imageOf(note))),
    imagesWithoutNotes: files.filter((file) => isImage(file) && !pointedAt.has(file)),
  };
}

// Whether another note or image in the folder already uses this slug. The
// image being named doesn't count, so an image already at its slug keeps it.
const slugTaken = (slug, image) =>
  readdirSync(IMAGES_DIR).some(
    (file) =>
      file !== basename(image) &&
      (isNote(file) || isImage(file)) &&
      basename(file, extname(file)).toLowerCase() === slug,
  );

// The image renamed to a slug, and the note path that goes with it. A slug
// already in use gets a number (`slug-2`, `slug-3`…), so nothing is overwritten.
function slugPaths(image) {
  const base = slugify(basename(image, extname(image)));
  let slug = base;
  for (let n = 2; slugTaken(slug, image); n++) slug = `${base}-${n}`;
  return {
    slug,
    image: join(IMAGES_DIR, `${slug}${extname(image).toLowerCase()}`),
    note: join(IMAGES_DIR, `${slug}.md`),
  };
}

// A note is written before its image is renamed to a slug, so the renamed
// image already has a note when the dev server's watcher reports it.

function createNote(image) {
  const target = slugPaths(image);
  const alt = basename(image, extname(image)).replace(/[-_]+/g, ' ').trim();
  writeFileSync(
    target.note,
    `---
form: image
date: ${today()}
image:
  src: ./${basename(target.image)}
  # Describe the image; for a screenshot, the text in it.
  alt: ${JSON.stringify(alt)}
---
`,
  );
  if (image !== target.image) renameSync(image, target.image);
  return `Created image note ${target.slug}: edit its alt text in images/${target.slug}.md`;
}

function deleteNote(note) {
  unlinkSync(note);
  return `Deleted image note ${basename(note, extname(note))}: its image is gone`;
}

// Brings notes in line with the images: every image gets a note, and every
// note whose image is gone is deleted. Returns one line per change.
function syncImageNotes() {
  const { orphanNotes, imagesWithoutNotes } = scan();
  return [...imagesWithoutNotes.map(createNote), ...orphanNotes.map(deleteNote)];
}

export default function imageNotes() {
  return {
    name: 'image-notes',
    hooks: {
      'astro:config:setup': ({ command, logger }) => {
        if (command === 'dev') {
          for (const change of syncImageNotes()) logger.info(change);
        }
        if (command === 'build') {
          const missing = scan().imagesWithoutNotes.map((file) => basename(file));
          if (missing.length > 0) {
            throw new Error(`Images without a note in src/content/notes/images/: ${missing.join(', ')}. Run \`mise run image-notes\`, check the alt text and commit the notes.`);
          }
        }
      },
      'astro:server:setup': ({ server, logger }) => {
        const onImageEvent = (file) => {
          if (!inImagesDir(file) || !isImage(file)) return;
          for (const change of syncImageNotes()) logger.info(change);
        };
        server.watcher.add(IMAGES_DIR);
        server.watcher.on('add', onImageEvent);
        server.watcher.on('unlink', onImageEvent);
      },
    },
  };
}

// `node src/integrations/image-notes.mjs [--fail-if-changed]`: sync the notes
// now. The pre-commit hook passes --fail-if-changed so a commit stops for the
// changes to be checked.
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const changes = syncImageNotes();
  for (const change of changes) console.log(change);
  if (changes.length > 0 && process.argv.includes('--fail-if-changed')) {
    console.log('Check the image notes, then add them and commit again.');
    process.exit(1);
  }
}
