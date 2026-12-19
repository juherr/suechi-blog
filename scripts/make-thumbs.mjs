#!/usr/bin/env node
// Builds the round 360x360 thumbnails of the home page and archive grids,
// like Spun's "home-post" image size. For each post it takes the featured
// image, or else the first local image of the post.
//
// Writes public/thumbs/<post>.jpg and src/data/thumbs.json (both generated,
// not committed). Runs before every build and dev server; existing
// thumbnails are kept, so only new posts cost time.
import { readdir, readFile, writeFile, mkdir, access } from 'node:fs/promises';
import { join } from 'node:path';
import sharp from 'sharp';

const root = new URL('..', import.meta.url).pathname;
const postsDir = join(root, 'src/content/posts');
const outDir = join(root, 'public/thumbs');
const mapFile = join(root, 'src/data/thumbs.json');
const exists = (p) => access(p).then(() => true, () => false);

await mkdir(outDir, { recursive: true });

// Prefer the original upload over a WordPress resized copy (photo-300x200.jpg).
async function bestSource(path) {
  const original = path.replace(/-\d+x\d+(?=\.[a-z]+$)/i, '');
  if (original !== path && (await exists(join(root, 'public', original)))) return original;
  return (await exists(join(root, 'public', path))) ? path : null;
}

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
  if (!(await exists(target))) {
    try {
      await sharp(join(root, 'public', source)).rotate().resize(360, 360, { fit: 'cover' }).jpeg({ quality: 80 }).toFile(target);
      made += 1;
    } catch (error) {
      console.warn(`Skipped ${source}: ${error.message}`);
      continue;
    }
  }
  map[id] = thumb;
}

await writeFile(mapFile, JSON.stringify(map, null, 2) + '\n');
console.log(`Thumbnails: ${Object.keys(map).length} posts (${made} new), ${missing} with only missing images`);
