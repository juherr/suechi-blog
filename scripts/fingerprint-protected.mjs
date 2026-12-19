// Writes tests/protected-fingerprints.json from the password-protected posts,
// which are not in this repository (they live in a separate, private Astro
// project). The file holds only keyed hashes (HMAC-SHA256 with the secret
// PROTECTED_FINGERPRINT_KEY), never the text, titles or addresses:
// - shingles: truncated hashes of 8-word runs of the posts' text;
// - paths: hashes of the addresses that must never be built, the posts
//   themselves, the tags only they used and their date archives.
// npm run test:site then fails if any of them appears in dist/.
//
// Run it on the computer that has the private project and the key:
//   PROTECTED_FINGERPRINT_KEY=... node scripts/fingerprint-protected.mjs ~/Projects/Perso/sue-chi-prive
// (add --compare <file> to compare with an older tests/legacy-urls.json).
//
// Runs that also appear in the public posts or comments of this repository
// (quotes, common phrases) are left out, so the check only flags protected text.
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  fingerprintKey,
  htmlToText,
  KEY_VARIABLE,
  keyWitness,
  keyedHash,
  RUN,
  shingleHashes,
} from './lib/fingerprint.ts';

/** One fingerprint in EVERY runs: a copied passage of RUN + EVERY - 1 words is still caught. */
const EVERY = 4;

const project = process.argv[2];
const postsDir = project && join(project, 'src/content/posts');
const termsFile = project && join(project, 'src/data/terms.json');
if (!project || !existsSync(postsDir) || !statSync(postsDir).isDirectory() || !existsSync(termsFile)) {
  console.error(
    'Usage: node scripts/fingerprint-protected.mjs <private project, with src/content/posts and src/data/terms.json>',
  );
  process.exit(1);
}
const key = fingerprintKey();
if (!key) {
  console.error(`${KEY_VARIABLE} is not set: it must be the key saved in the repository secrets.`);
  process.exit(1);
}

const root = new URL('..', import.meta.url).pathname;
const walk = (dir) =>
  readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? walk(path) : [path];
  });
const frontMatter = (text) => text.match(/^---\n([\s\S]*?)\n---\n/)?.[1] ?? '';
const field = (text, name) => {
  const raw = frontMatter(text).match(new RegExp(`^${name}:\\s*(.+)$`, 'm'))?.[1];
  return raw === undefined ? undefined : JSON.parse(raw);
};
// Front matter (title, dates, tags) is dropped from the text: the addresses
// below cover the titles.
const body = (text) => htmlToText(text.replace(/^---\n[\s\S]*?\n---\n/, ''));
const markdown = (dir) => walk(dir).filter((file) => /\.mdx?$/.test(file));

// 1. Text.
const publicRuns = new Set();
for (const dir of ['src/content', 'src/data/comments']) {
  for (const file of walk(join(root, dir))) {
    const text = readFileSync(file, 'utf8');
    for (const h of shingleHashes(file.endsWith('.json') ? htmlToText(text) : body(text), key)) publicRuns.add(h);
  }
}
const posts = markdown(postsDir).map((file) => readFileSync(file, 'utf8'));
const shingles = new Set();
for (const text of posts) {
  for (const h of shingleHashes(body(text), key, EVERY)) if (!publicRuns.has(h)) shingles.add(h);
}

// 2. Addresses: the posts, the tags that only they used, and the year, month
// and day archives that only they filled. Public ones are left out.
const publicPosts = markdown(join(root, 'src/content/posts')).map((file) => readFileSync(file, 'utf8'));
const publicTags = new Set(publicPosts.flatMap((text) => field(text, 'tags') ?? []));
// From the permalink, which WordPress made from the local date.
const archives = (text) => {
  const m = field(text, 'permalink')?.match(/^\/(\d{4})\/(\d{2})\/(\d{2})\//);
  return m ? [`/${m[1]}/`, `/${m[1]}/${m[2]}/`, `/${m[1]}/${m[2]}/${m[3]}/`] : [];
};
const publicArchives = new Set(publicPosts.flatMap(archives));
const tagLinks = new Map(JSON.parse(readFileSync(termsFile, 'utf8')).tags.map((t) => [t.name, t.permalink]));

const protectedPosts = new Set();
const protectedOnlyTags = new Set();
const protectedOnlyDateArchives = new Set();
const missingTags = new Set();
for (const text of posts) {
  protectedPosts.add(field(text, 'permalink'));
  for (const tag of field(text, 'tags') ?? []) {
    if (publicTags.has(tag)) continue;
    if (tagLinks.has(tag)) protectedOnlyTags.add(tagLinks.get(tag));
    else missingTags.add(tag);
  }
  for (const archive of archives(text)) if (!publicArchives.has(archive)) protectedOnlyDateArchives.add(archive);
}
if (missingTags.size) {
  console.error(`${missingTags.size} tag(s) of the protected posts have no address in ${termsFile}.`);
  process.exit(1);
}

// Migration aid: --compare <old tests/legacy-urls.json> tells how many of the
// plain SHA-256 path hashes of the earlier format these addresses reproduce.
const compareAt = process.argv.indexOf('--compare');
if (compareAt > 0) {
  const old = JSON.parse(readFileSync(process.argv[compareAt + 1], 'utf8')).absent;
  const sha = (text) => createHash('sha256').update(text).digest('hex');
  for (const [kind, paths] of Object.entries({ protectedPosts, protectedOnlyTags, protectedOnlyDateArchives })) {
    const before = new Set(old[kind] ?? []);
    const found = [...paths].filter((p) => before.has(sha(p)) || before.has(sha(p.replace(/\/$/, '')))).length;
    console.log(`${kind}: ${paths.size} now, ${before.size} before, ${found} of them found before`);
  }
}

const hashed = (paths) => [...paths].map((path) => keyedHash(key, path)).sort();
const out = join(root, 'tests/protected-fingerprints.json');

// Review aid: what changes against the file in place (same key), so that a
// regeneration is read before it is committed (docs/migration/parite.md).
if (existsSync(out)) {
  const before = JSON.parse(readFileSync(out, 'utf8'));
  const now = {
    shingles: [...shingles],
    protectedPosts: hashed(protectedPosts),
    protectedOnlyTags: hashed(protectedOnlyTags),
    protectedOnlyDateArchives: hashed(protectedOnlyDateArchives),
  };
  for (const [kind, list] of Object.entries(now)) {
    const old = new Set(kind === 'shingles' ? before.shingles : (before.paths?.[kind] ?? []));
    const next = new Set(list);
    const added = list.filter((h) => !old.has(h)).length;
    const removed = [...old].filter((h) => !next.has(h)).length;
    console.log(`${kind}: ${next.size} (was ${old.size}), ${added} added, ${removed} removed`);
  }
}
writeFileSync(
  out,
  JSON.stringify(
    {
      $comment: [
        `HMAC-SHA256 (key: the ${KEY_VARIABLE} secret) of the password-protected posts.`,
        `shingles: first 16 hex characters, ${RUN}-word runs of their text, one run in ${EVERY}.`,
        'paths: addresses that must not be built or linked to, with a trailing slash.',
        'witness: HMAC of a fixed text, to tell that the key in use made this file.',
        'Made by scripts/fingerprint-protected.mjs; holds no text, title or address.',
      ],
      witness: keyWitness(key),
      posts: posts.length,
      shingles: [...shingles].sort(),
      paths: {
        protectedPosts: hashed(protectedPosts),
        protectedOnlyTags: hashed(protectedOnlyTags),
        protectedOnlyDateArchives: hashed(protectedOnlyDateArchives),
      },
    },
    null,
    2,
  ) + '\n',
);
console.log(
  `${out}: ${shingles.size} fingerprints of ${posts.length} posts; ${protectedPosts.size} posts, ` +
    `${protectedOnlyTags.size} tags and ${protectedOnlyDateArchives.size} date archives to keep absent.`,
);
