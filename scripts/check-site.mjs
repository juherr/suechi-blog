// Checks the built site in dist/ against the WordPress blog it replaces.
// No dependencies; run after `npm run build` with `npm run test:site`.
//
// - every internal link, image, srcset entry and og:image resolves, and every
//   #fragment exists on its target page;
// - every public WordPress URL of tests/legacy-urls.json answers, with and
//   without the trailing slash, the way GitHub Pages serves dist/;
// - old URLs that have no page here fall back to 404.html, whose script
//   sends them on: the real routing function of src/lib/legacy.ts runs on
//   each of them and must give the recorded target, #anchor kept, while
//   unknown paths with the same suffixes stay 404s;
// - the password-protected posts and the other WordPress-only URLs stay
//   absent: no built file, and no link, sitemap entry, feed item, wp-ids.json
//   value or search index entry points to them (checked by hash: their paths
//   are made from their titles);
// - if tests/protected-fingerprints.json exists (made on Julien's computer by
//   scripts/fingerprint-protected.mjs), no text of a protected post appears
//   in dist/, search index included;
// - every comment anchor #comment-N lands on the right comment (author and
//   date) and replies are nested under the comment they answer, as in
//   src/data/comments;
// - every WordPress gallery keeps its number of images;
// - /wp-ids.json covers every wordpressId, and the old sitemap addresses
//   are copies of the sitemap index.
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { notFoundRedirect } from '../src/lib/legacy.ts';
import { distPath } from './lib/dist-path.ts';
import { htmlToText, shingleHashes } from './lib/fingerprint.ts';
import { join, relative, sep } from 'node:path';

const root = new URL('..', import.meta.url).pathname;
const dist = join(root, 'dist');
const site = 'https://blog.sue-chi.fr';
const errors = [];
const fail = (message) => errors.push(message);

const walk = (dir) =>
  readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? walk(path) : [path];
  });

if (!existsSync(dist)) {
  console.error('dist/ is missing: run `npm run build` first.');
  process.exit(1);
}

const htmlFiles = walk(dist).filter((file) => file.endsWith('.html') && !file.includes(`${sep}pagefind${sep}`));
const pageOf = (file) => '/' + relative(dist, file).split(sep).join('/');
const cache = new Map();
const read = (file) => cache.get(file) ?? cache.set(file, readFileSync(file, 'utf8')).get(file);
const idCache = new Map();
const idsOf = (file) =>
  idCache.get(file) ??
  idCache.set(file, new Set([...read(file).matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]))).get(file);
const sha256 = (text) => createHash('sha256').update(text).digest('hex');

// Mirrors GitHub Pages: /x/ serves /x/index.html; /x serves the file x, x.html,
// or redirects (301) to /x/ when x/index.html exists. Anything else is 404.html.
// distPath() refuses any path that would leave dist/.
function resolve(path) {
  const base = distPath(dist, path);
  if (!base) return undefined;
  const candidates = base.endsWith(sep) ? [join(base, 'index.html')] : [base, `${base}.html`, join(base, 'index.html')];
  return candidates.find((file) => existsSync(file) && statSync(file).isFile());
}

// Entities that the built HTML uses in attributes and text.
const decode = (s) =>
  s
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([\da-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&nbsp;/g, '\u00a0')
    .replace(/&amp;/g, '&');

// 1. Links, assets, srcset and og:image on every page.
let linkCount = 0;
const legacy = JSON.parse(readFileSync(join(root, 'tests/legacy-urls.json'), 'utf8'));
const preExisting = new Set(legacy.preExisting);
const preExistingSeen = new Set();
function checkUrl(raw, from) {
  let url;
  try {
    url = new URL(decode(raw), site + from);
  } catch {
    return fail(`${from}: invalid URL ${raw}`);
  }
  if (url.origin !== site || !/^https?:$/.test(url.protocol)) return;
  linkCount++;
  const target = resolve(url.pathname);
  if (!target) {
    if (preExisting.has(decodeURIComponent(url.pathname))) return preExistingSeen.add(url.pathname);
    return fail(`${from}: missing target ${url.pathname}`);
  }
  let anchor;
  try {
    anchor = decodeURIComponent(url.hash.slice(1));
  } catch {
    anchor = url.hash.slice(1);
  }
  if (anchor && target.endsWith('.html') && !idsOf(target).has(anchor)) {
    fail(`${from}: missing anchor #${anchor} on ${url.pathname}`);
  }
}

for (const file of htmlFiles) {
  const html = read(file);
  const from = pageOf(file).replace(/index\.html$/, '');
  for (const [, url] of html.matchAll(/\s(?:href|src)="([^"]*)"/g)) if (url) checkUrl(url, from);
  for (const [, set] of html.matchAll(/\ssrcset="([^"]+)"/g)) {
    for (const entry of set.split(',')) checkUrl(entry.trim().split(/\s+/)[0], from);
  }
  for (const [, url] of html.matchAll(/<meta[^>]+property="og:image"[^>]+content="([^"]+)"/g)) checkUrl(url, from);
}

// 2. Legacy WordPress URLs.
let variants = 0;
for (const path of legacy.urls) {
  for (const variant of new Set([path, path.replace(/\/$/, '') || '/'])) {
    variants++;
    if (!resolve(variant)) fail(`legacy URL ${variant} does not answer`);
  }
}

const notFound = join(dist, '404.html');
if (!existsSync(notFound)) fail('dist/404.html is missing');
else if (!/<script[^>]+src="\/_astro\/[^"]+\.js"|<script type="module">/.test(read(notFound))) {
  fail('404.html has no script: old URLs in tests/legacy-urls.json "fallback" would not be sent on');
}
// The 404 page asks the host whether the target exists; here, dist/ answers.
const served = (path) => Boolean(resolve(path));
// As in a browser, location.pathname is percent-encoded: compare decoded.
const at = async (path) => {
  const { pathname, search, hash } = new URL(path, site);
  const target = await notFoundRedirect({ pathname, search, hash }, served);
  return target && decodeURI(target);
};
for (const { path, to } of legacy.fallback) {
  if (resolve(path)) fail(`fallback URL ${path} now has a page: move it to "urls" in tests/legacy-urls.json`);
  if (!resolve(to)) fail(`fallback URL ${path} should go to ${to}, which does not answer`);
  const got = await at(path);
  if (got !== to) fail(`the 404 page sends ${path} to ${got ?? 'nowhere'}, expected ${to}`);
  // WordPress linked comments as /post/comment-page-1/#comment-N.
  const anchored = await at(`${path}?x=1#comment-1`);
  if (anchored !== `${to}?x=1#comment-1`) fail(`the 404 page loses the query or #anchor of ${path}: ${anchored}`);
}
// Unknown paths with a WordPress suffix stay 404s instead of hiding a broken link.
for (const path of [
  '/n-existe-pas/page/2/',
  '/n-existe-pas/amp/',
  '/n-existe-pas/comment-page-1/',
  '/2099/01/01/rien/trackback/',
  '/n-existe-pas/embed/',
]) {
  const got = await at(path);
  if (got) fail(`the 404 page sends the unknown ${path} to ${got}; it must stay a 404`);
}

// Every built page path (with and without the trailing slash), hashed, to
// check the WordPress-only URLs without writing them down.
const builtHashes = new Set();
for (const file of walk(dist)) {
  const page = pageOf(file);
  builtHashes.add(sha256(page));
  if (page.endsWith('/index.html')) {
    const dir = page.slice(0, -'index.html'.length);
    builtHashes.add(sha256(dir));
    builtHashes.add(sha256(dir.replace(/\/$/, '')));
  }
}
const absentCounts = {};
for (const [kind, hashes] of Object.entries(legacy.absent)) {
  absentCounts[kind] = hashes.length;
  const found = hashes.filter((h) => builtHashes.has(h)).length;
  if (found) fail(`${found} WordPress URL(s) of "${kind}" are built but must stay absent`);
}
if (legacy.absent.protectedPosts.length !== 51) fail('tests/legacy-urls.json must list the 51 protected posts');

// Nothing in dist/ may point to a protected post either: links, sitemaps,
// feeds, /wp-ids.json and the Pagefind index (gzipped fragments) are read as
// text, and every same-site path in them is hashed.
const protectedHashes = new Set(legacy.absent.protectedPosts);
const searchFiles = walk(join(dist, 'pagefind')).filter((f) => f.endsWith('.pf_fragment'));
const textFiles = walk(dist).filter(
  (f) => /\.(html|xml|json|txt|webmanifest)$/.test(f) && !f.includes(`${sep}pagefind${sep}`),
);
const texts = [
  ...textFiles.map((file) => [pageOf(file), read(file)]),
  ...searchFiles.map((file) => [pageOf(file), gunzipSync(readFileSync(file)).toString('utf8')]),
];
if (!searchFiles.length) fail('dist/pagefind has no fragment: the search index was not built');
let pointers = 0;
for (const [name, text] of texts) {
  const paths = new Set();
  for (const [, raw] of text.matchAll(/(?:https?:\/\/(?:blog|nouveau)\.sue-chi\.fr)?(\/[^\s"'<>()\\]*)/g)) {
    const path = raw.split(/[?#]/)[0];
    try {
      paths.add(decodeURIComponent(path));
    } catch {
      paths.add(path);
    }
  }
  for (const path of paths) {
    pointers++;
    for (const variant of [path, path.endsWith('/') ? path.slice(0, -1) : `${path}/`]) {
      if (protectedHashes.has(sha256(variant))) fail(`${name} points to a password-protected post`);
    }
  }
}

// Text of the protected posts, if Julien has made the fingerprints (hashes of
// 8-word runs, never the text itself): see docs/migration/parite.md.
const fingerprintFile = join(root, 'tests/protected-fingerprints.json');
let fingerprintReport = 'protected text: not checked (tests/protected-fingerprints.json is missing)';
if (existsSync(fingerprintFile)) {
  const fingerprints = JSON.parse(readFileSync(fingerprintFile, 'utf8'));
  const known = new Set(fingerprints.shingles);
  let matches = 0;
  for (const [name, text] of texts) {
    const hits = shingleHashes(htmlToText(text)).filter((h) => known.has(h)).length;
    if (hits) {
      matches += hits;
      fail(`${name} contains ${hits} run(s) of words from a password-protected post`);
    }
  }
  fingerprintReport = `protected text: ${known.size} fingerprints of ${fingerprints.posts} posts, ${matches} found`;
}

for (const path of legacy.notReproduced) {
  if (resolve(path)) fail(`${path} now exists: update "notReproduced" and docs/migration/parite.md`);
}

// 3. Old sitemap index addresses serve the current index (copied after the
// build by src/integrations/sitemap-aliases.ts, so they follow it even when
// @astrojs/sitemap writes more than one sitemap).
const indexFile = join(dist, 'sitemap-index.xml');
if (!existsSync(indexFile)) fail('dist/sitemap-index.xml is missing');
else {
  for (const path of legacy.sitemaps) {
    const file = resolve(path);
    if (!file) fail(`${path} (old sitemap address) does not answer`);
    else if (read(file) !== read(indexFile)) fail(`${path} must be a copy of /sitemap-index.xml`);
  }
  for (const [, loc] of read(indexFile).matchAll(/<loc>([^<]+)<\/loc>/g)) {
    if (!resolve(new URL(loc).pathname)) fail(`sitemap-index.xml lists ${loc}, which is missing`);
  }
}

// 4. Content: posts, comments, galleries, WordPress ids.
const entries = [];
for (const collection of ['posts', 'pages']) {
  const dir = join(root, 'src/content', collection);
  for (const name of readdirSync(dir)) {
    const source = readFileSync(join(dir, name), 'utf8');
    const front = source.match(/^---\n([\s\S]*?)\n---/)?.[1] ?? '';
    entries.push({
      collection,
      name,
      body: source.slice(front.length + 8),
      permalink: front.match(/^permalink: "([^"]+)"/m)?.[1],
      wordpressId: front.match(/^wordpressId: (\d+)/m)?.[1],
    });
  }
}
const byId = new Map(entries.filter((e) => e.wordpressId).map((e) => [e.wordpressId, e]));

const idsFile = join(dist, 'wp-ids.json');
const wpIds = existsSync(idsFile) ? JSON.parse(read(idsFile)) : {};
if (!existsSync(idsFile)) fail('dist/wp-ids.json is missing');
for (const entry of entries) {
  if (!entry.permalink) fail(`src/content/${entry.collection}/${entry.name}: no permalink`);
  else if (!resolve(entry.permalink)) fail(`${entry.permalink} (${entry.name}) is not built`);
  if (!entry.wordpressId) fail(`src/content/${entry.collection}/${entry.name}: no wordpressId`);
  else if (wpIds[entry.wordpressId] !== entry.permalink) {
    fail(`wp-ids.json: ${entry.wordpressId} should map to ${entry.permalink}, found ${wpIds[entry.wordpressId]}`);
  }
}
if (Object.keys(wpIds).length !== byId.size)
  fail(`wp-ids.json has ${Object.keys(wpIds).length} ids, expected ${byId.size}`);

// Same format as commentDate() in src/lib/comments.ts.
const MONTHS = 'janvier février mars avril mai juin juillet août septembre octobre novembre décembre'.split(' ');
const commentDate = (local) => {
  const [, y, mo, d, h, mi] = local.match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/);
  return `${Number(d)} ${MONTHS[Number(mo) - 1]} ${y} à ${Number(h)} h ${mi} min`;
};
const text = (html) =>
  decode(html.replace(/<[^>]+>/g, ' '))
    .replace(/\s+/g, ' ')
    .trim();

// Parent of each comment <li> in the rendered list, from the nesting of the tags.
function renderedParents(html) {
  const list = html.slice(html.indexOf('<ol class="commentlist"'));
  const parents = new Map();
  const stack = [];
  for (const [tag, id] of list.matchAll(/<li\b[^>]*?id="li-comment-(\d+)"[^>]*>|<\/li>|<\/ol>/g)) {
    if (tag === '</ol>' && !stack.length) break;
    if (tag.startsWith('<li')) {
      parents.set(Number(id), stack.at(-1) ?? null);
      stack.push(Number(id));
    } else if (tag === '</li>') stack.pop();
  }
  return parents;
}

let commentCount = 0;
const commentPosts = readdirSync(join(root, 'src/data/comments'));
for (const name of commentPosts) {
  const wordpressId = name.replace(/\.json$/, '');
  const comments = JSON.parse(readFileSync(join(root, 'src/data/comments', name), 'utf8'));
  const entry = byId.get(wordpressId);
  const file = entry && resolve(entry.permalink);
  if (!file) {
    fail(`src/data/comments/${name}: no built post with wordpressId ${wordpressId}`);
    continue;
  }
  const html = read(file);
  const parents = renderedParents(html);
  const known = new Set(comments.map((c) => c.id));
  for (const comment of comments) {
    commentCount++;
    const where = `${entry.permalink}#comment-${comment.id}`;
    const start = html.indexOf(`<article id="comment-${comment.id}"`);
    if (start < 0) {
      fail(`${where}: anchor missing`);
      continue;
    }
    const footer = text(html.slice(start, html.indexOf('</footer>', start)));
    const expected = `${comment.author} ${commentDate(comment.localDate)}`;
    if (footer !== expected) fail(`${where}: should show "${expected}", shows "${footer}"`);
    const parent = comment.parent && known.has(comment.parent) ? comment.parent : null;
    if (parents.get(comment.id) !== parent) {
      fail(
        `${where}: should be nested under ${parent ?? 'the post'}, is under ${parents.get(comment.id) ?? 'the post'}`,
      );
    }
  }
  if (parents.size !== comments.length)
    fail(`${entry.permalink}: ${parents.size} comments shown, ${comments.length} expected`);
}

let galleryCount = 0;
let galleryImages = 0;
const figures = (html) =>
  [...html.matchAll(/<div class="tiled-gallery">([\s\S]*?)<\/div>/g)].map(
    (m) => (m[1].match(/<figure class="tiled-gallery-item"/g) ?? []).length,
  );
for (const entry of entries) {
  const expected = figures(entry.body);
  if (!expected.length) continue;
  const file = entry.permalink && resolve(entry.permalink);
  if (!file) continue;
  const html = read(file);
  const shown = figures(html.slice(html.indexOf('<div class="entry-content')));
  galleryCount += expected.length;
  galleryImages += expected.reduce((a, b) => a + b, 0);
  if (shown.join() !== expected.join()) {
    fail(`${entry.permalink}: galleries should have [${expected}] images, have [${shown}]`);
  }
}

const posts = entries.filter((e) => e.collection === 'posts').length;
if (posts !== 354) fail(`${posts} posts in src/content/posts, expected the 354 published ones`);
if (commentCount !== 677) fail(`${commentCount} comments in src/data/comments, expected 677`);

if (errors.length) {
  const shown = errors.slice(0, 200);
  console.error(`${errors.length} problem(s) in the built site:\n- ${shown.join('\n- ')}`);
  if (errors.length > shown.length) console.error(`... and ${errors.length - shown.length} more`);
  process.exit(1);
}
console.log(
  [
    `OK: ${htmlFiles.length} pages, ${linkCount} internal links and assets.`,
    `Legacy: ${legacy.urls.length} WordPress URLs (${variants} with and without the slash), ` +
      `${legacy.fallback.length} sent on by the 404 page, ` +
      `${Object.values(absentCounts).reduce((a, b) => a + b, 0)} absent (${Object.entries(absentCounts)
        .map(([k, v]) => `${v} ${k}`)
        .join(', ')}), ${legacy.notReproduced.length} not reproduced.`,
    `Protected posts: no file and none of ${pointers} paths in ${texts.length} files points to one; ${fingerprintReport}.`,
    `Known defects already on WordPress: ${preExistingSeen.size} missing target(s), see docs/migration/parite.md.`,
    `Content: ${entries.length} entries in wp-ids.json, ${commentCount} comments on ${commentPosts.length} posts, ` +
      `${galleryCount} galleries with ${galleryImages} images.`,
  ].join('\n'),
);
