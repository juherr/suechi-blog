#!/usr/bin/env node
// Builds the round 360x360 thumbnails of the home page and archive grids,
// like Spun's "home-post" image size. For each post it takes the featured
// image, or else the first local image of the post.
//
// Writes public/thumbs/<post>.jpg and src/data/thumbs.json (both generated,
// not committed). Runs before every build and dev server; existing
// thumbnails are kept, so only new posts cost time. .cache/thumbs-sources.txt
// records, for each thumbnail, the image it was made from, that image's size
// and modification time, and the recipe (this script and the sharp version).
// A thumbnail is redone when any of them changes, and removed when its post
// is gone.
import { createHash } from 'node:crypto';
import { readdir, readFile, writeFile, mkdir, access, rm, stat } from 'node:fs/promises';
import { join } from 'node:path';
import sharp from 'sharp';

const root = new URL('..', import.meta.url).pathname;
const postsDir = join(root, 'src/content/posts');
const outDir = join(root, 'public/thumbs');
const mapFile = join(root, 'src/data/thumbs.json');
const sourcesFile = join(root, '.cache/thumbs-sources.txt');
const exists = (p) =>
  access(p).then(
    () => true,
    () => false,
  );

await mkdir(outDir, { recursive: true });
await mkdir(join(root, '.cache'), { recursive: true });

// Prefer the original upload over a WordPress resized copy (photo-300x200.jpg).
async function bestSource(path) {
  const original = path.replace(/-\d+x\d+(?=\.[a-z]+$)/i, '');
  if (original !== path && (await exists(join(root, 'public', original)))) return original;
  return (await exists(join(root, 'public', path))) ? path : null;
}

// Any edit of this script (size, crop, quality...) or a sharp update redoes
// every thumbnail.
const recipe = createHash('sha256')
  .update(await readFile(new URL(import.meta.url)))
  .update(`sharp ${sharp.versions.sharp} vips ${sharp.versions.vips}`)
  .digest('hex')
  .slice(0, 16);

// What a thumbnail depends on: the image path, its size and modification time
// (a retouched photo keeps its name), and the recipe. A replaced image with
// the same size and time is not seen; a content hash would catch it, but
// would read every image at each build.
async function fingerprint(source) {
  const info = await stat(join(root, 'public', source));
  return `${source}\t${info.size}:${Math.trunc(info.mtimeMs)}\t${recipe}`;
}

// "<post> <fingerprint>" per line, from the previous local run (CI starts empty).
const previous = new Map(
  (await readFile(sourcesFile, 'utf8').catch(() => ''))
    .split('\n')
    .filter(Boolean)
    .map((line) => [line.slice(0, line.indexOf(' ')), line.slice(line.indexOf(' ') + 1)]),
);
const sources = {};

const map = {};
let made = 0;
let missing = 0;
for (const name of (await readdir(postsDir)).sort()) {
  if (!name.endsWith('.md')) continue;
  const text = await readFile(join(postsDir, name), 'utf8');
  const id = name.replace(/\.md$/, '');
  const featured = text.match(/^featuredImage:\s*"([^"]+)"/m)?.[1];
  const candidates = [
    featured,
    ...[...text.matchAll(/(?:src="|\]\()(\/wp-content\/uploads\/[^"\s)]+\.(?:jpe?g|png|gif|webp))/gi)].map((m) => m[1]),
  ].filter(Boolean);

  let source = null;
  for (const candidate of candidates) {
    source = await bestSource(decodeURI(candidate));
    if (source) break;
  }
  if (!source) {
    if (candidates.length) missing += 1;
    continue;
  }

  const thumb = `/thumbs/${id}.jpg`;
  const target = join(root, 'public', thumb);
  const key = await fingerprint(source);
  if (previous.get(id) !== key || !(await exists(target))) {
    try {
      await sharp(join(root, 'public', source))
        .rotate()
        .resize(360, 360, { fit: 'cover' })
        .jpeg({ quality: 80 })
        .toFile(target);
      made += 1;
    } catch (error) {
      console.warn(`Skipped ${source}: ${error.message}`);
      continue;
    }
  }
  map[id] = thumb;
  sources[id] = key;
}

// Drop thumbnails whose post is gone or has no usable image any more, so a
// restored cache never publishes them.
let removed = 0;
for (const name of await readdir(outDir)) {
  if (name.endsWith('.jpg') && !map[name.slice(0, -4)]) {
    await rm(join(outDir, name));
    removed += 1;
  }
}
await writeFile(
  sourcesFile,
  Object.entries(sources)
    .map(([id, key]) => `${id} ${key}`)
    .join('\n') + '\n',
);

await writeFile(mapFile, JSON.stringify(map, null, 2) + '\n');
console.log(
  `Thumbnails: ${Object.keys(map).length} posts (${made} new, ${removed} removed), ${missing} with only missing images`,
);
