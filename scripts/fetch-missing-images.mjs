#!/usr/bin/env node
// Downloads from the old WordPress site every image that the posts, pages or
// stylesheet use but that is not in public/ yet. Run it while
// blog.sue-chi.fr is still online, from a machine that can reach it:
//
//   node scripts/fetch-missing-images.mjs
//
// Then commit the new files under public/wp-content/uploads/.
import { readdir, readFile, writeFile, mkdir, access } from 'node:fs/promises';
import { dirname, join } from 'node:path';

const OLD_SITE = 'https://blog.sue-chi.fr';
const root = new URL('..', import.meta.url).pathname;
const exists = (p) =>
  access(p).then(
    () => true,
    () => false,
  );

const sources = [join(root, 'src/styles/spun.css')];
for (const folder of ['posts', 'pages']) {
  const dir = join(root, 'src/content', folder);
  for (const name of await readdir(dir)) if (name.endsWith('.md')) sources.push(join(dir, name));
}

const paths = new Set();
for (const file of sources) {
  const text = await readFile(file, 'utf8');
  for (const m of text.matchAll(/(?:src="|href="|url\(")(\/wp-content\/uploads\/[^"]+)"/g)) paths.add(m[1]);
}

let fetched = 0;
const failed = [];
for (const path of [...paths].sort()) {
  const target = join(root, 'public', decodeURI(path));
  if (await exists(target)) continue;
  try {
    const response = await fetch(OLD_SITE + path);
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    await mkdir(dirname(target), { recursive: true });
    await writeFile(target, Buffer.from(await response.arrayBuffer()));
    fetched += 1;
    process.stdout.write('.');
  } catch (error) {
    failed.push(`${path} (${error.message})`);
  }
}
console.log(`\n${fetched} images downloaded.`);
if (failed.length) console.log(`Not found on the old site either:\n  ${failed.join('\n  ')}`);
