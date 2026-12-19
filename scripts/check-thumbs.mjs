// Checks the built site for its round grid thumbnails: every thumbnail of
// src/data/thumbs.json must be shown by at least one page of dist/, and every
// /thumbs/ image a page shows must exist in dist/thumbs. Run after a build
// (npm run test:thumbs); from a clean checkout it proves that the prebuild
// step generated the thumbnails before Astro rendered the grids.
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join, relative } from 'node:path';

const root = new URL('..', import.meta.url).pathname;
const dist = join(root, 'dist');
const mapFile = join(root, 'src/data/thumbs.json');

const failures = [];
if (!existsSync(dist)) failures.push('dist/ does not exist: run `npm run build` first.');
if (!existsSync(mapFile)) failures.push('src/data/thumbs.json does not exist.');
if (failures.length) {
  console.error(failures.join('\n'));
  process.exit(1);
}

/** @type {Record<string, string>} */
const map = JSON.parse(readFileSync(mapFile, 'utf8'));
const expected = new Set(Object.values(map));
if (expected.size === 0) failures.push('src/data/thumbs.json is empty.');

/** @param {string} dir @returns {string[]} */
function htmlFiles(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return htmlFiles(path);
    return entry.name.endsWith('.html') ? [path] : [];
  });
}

const shown = new Set();
for (const file of htmlFiles(dist)) {
  const html = readFileSync(file, 'utf8');
  for (const [, src] of html.matchAll(/\ssrc="(\/thumbs\/[^"]+)"/g)) {
    shown.add(src);
    if (!existsSync(join(dist, decodeURI(src)))) {
      failures.push(`${relative(dist, file)} shows ${src}, which is not in dist/.`);
    }
  }
}

const home = readFileSync(join(dist, 'index.html'), 'utf8');
if (!/\ssrc="\/thumbs\//.test(home)) failures.push('The home page shows no thumbnail.');
for (const src of expected) {
  if (!shown.has(src)) failures.push(`${src} is in thumbs.json but no page shows it.`);
}

if (failures.length) {
  console.error(`Thumbnails: ${failures.length} problem(s)\n${failures.slice(0, 50).join('\n')}`);
  process.exit(1);
}
console.log(`Thumbnails: ${expected.size} generated, ${shown.size} shown, all present in dist/thumbs.`);
