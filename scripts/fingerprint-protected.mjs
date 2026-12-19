// Writes tests/protected-fingerprints.json from the password-protected posts,
// which are not in this repository (they live in a separate, private Astro
// project). The file holds only truncated hashes of 8-word runs, never the
// text, titles or addresses; npm run test:site then fails if any of these
// runs appears in dist/.
//
// Run it on the computer that has the private project:
//   node scripts/fingerprint-protected.mjs ~/Projects/Perso/sue-chi-prive/src/content/posts
//
// Runs that also appear in the public posts or comments of this repository
// (quotes, common phrases) are left out, so the check only flags protected text.
import { existsSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { htmlToText, RUN, shingleHashes } from './lib/fingerprint.ts';

/** One fingerprint in EVERY runs: a copied passage of RUN + EVERY - 1 words is still caught. */
const EVERY = 4;

const source = process.argv[2];
if (!source || !existsSync(source) || !statSync(source).isDirectory()) {
  console.error('Usage: node scripts/fingerprint-protected.mjs <folder of the protected posts (.md)>');
  process.exit(1);
}

const root = new URL('..', import.meta.url).pathname;
const walk = (dir) =>
  readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? walk(path) : [path];
  });
// Front matter (title, dates, tags) is dropped: titles are already checked by
// the hashed addresses of tests/legacy-urls.json.
const body = (file) => htmlToText(readFileSync(file, 'utf8').replace(/^---\n[\s\S]*?\n---\n/, ''));

const publicRuns = new Set();
for (const dir of ['src/content', 'src/data/comments']) {
  for (const file of walk(join(root, dir))) {
    const text = file.endsWith('.json') ? readFileSync(file, 'utf8') : body(file);
    for (const h of shingleHashes(htmlToText(text))) publicRuns.add(h);
  }
}

const posts = walk(source).filter((file) => /\.mdx?$/.test(file));
const shingles = new Set();
for (const file of posts) {
  for (const h of shingleHashes(body(file), EVERY)) if (!publicRuns.has(h)) shingles.add(h);
}

const out = join(root, 'tests/protected-fingerprints.json');
writeFileSync(
  out,
  JSON.stringify(
    {
      $comment: `Truncated SHA-256 of ${RUN}-word runs of the password-protected posts, one run in ${EVERY}. Made by scripts/fingerprint-protected.mjs; holds no text.`,
      posts: posts.length,
      shingles: [...shingles].sort(),
    },
    null,
    2,
  ) + '\n',
);
console.log(`${out}: ${shingles.size} fingerprints of ${posts.length} posts.`);
