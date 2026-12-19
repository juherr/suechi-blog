#!/usr/bin/env node
// Builds the round 360x360 thumbnails of the home page and archive grids,
// like Spun's "home-post" image size. For each post it takes the featured
// image, or else the first local image of the post.
//
// Writes public/thumbs/<post>.jpg and src/data/thumbs.json (both generated,
// not committed). Runs before every build and dev server; existing
// thumbnails are kept, so only new posts cost time. .cache/thumbs-sources.txt
// records the image each thumbnail was made from: a thumbnail is redone when
// its post now uses another image, and removed when its post is gone.
import { readdir, readFile, writeFile, mkdir, access, rm } from 'node:fs/promises';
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

// "<post> <source>" per line, from the previous local run (CI starts empty).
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
  if (previous.get(id) !== source || !(await exists(target))) {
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
  sources[id] = source;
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
    .map(([id, source]) => `${id} ${source}`)
    .join('\n') + '\n',
);

await writeFile(mapFile, JSON.stringify(map, null, 2) + '\n');
console.log(
  `Thumbnails: ${Object.keys(map).length} posts (${made} new, ${removed} removed), ${missing} with only missing images`,
);
