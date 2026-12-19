// Checks the live hosting of the site over HTTP: status codes, the
// trailing-slash redirect, the 404 page, HTTPS, content types, canonical
// links and robots directives.
// Usage: node scripts/check-hosting.mjs https://nouveau.sue-chi.fr
// No dependencies (Node's fetch). It only sends GET and HEAD requests.
//
// It cannot run the JavaScript fallbacks (/?p=123, /post/comment-page-1/):
// it checks that they answer 404 over HTTP (they are not 301s), and
// tests/e2e checks where the browser goes.
import { readFileSync } from 'node:fs';

const base = process.argv[2]?.replace(/\/$/, '');
if (!base || !/^https?:\/\//.test(base)) {
  console.error('Usage: node scripts/check-hosting.mjs https://nouveau.sue-chi.fr');
  process.exit(2);
}

const legacy = JSON.parse(readFileSync(new URL('../tests/legacy-urls.json', import.meta.url), 'utf8'));
const results = [];
const record = (level, path, message) => results.push({ level, path, message });

async function get(path, { follow = false } = {}) {
  const response = await fetch(base + path, {
    redirect: follow ? 'follow' : 'manual',
    headers: { 'User-Agent': 'suechi-blog check-hosting' },
  });
  const body = follow || response.status < 300 || response.status >= 400 ? await response.text() : '';
  return {
    status: response.status,
    location: response.headers.get('location'),
    type: response.headers.get('content-type') ?? '',
    body,
  };
}

async function expect(path, status, { type, location } = {}) {
  try {
    const r = await get(path);
    if (r.status !== status) return record('fail', path, `status ${r.status}, expected ${status}`);
    if (type && !type.test(r.type)) return record('fail', path, `Content-Type "${r.type}", expected ${type}`);
    if (location && new URL(r.location ?? '', base + path).href !== new URL(location, base).href) {
      return record('fail', path, `redirects to ${r.location}, expected ${location}`);
    }
    record('ok', path, `${r.status}${r.location ? ` -> ${r.location}` : ''} ${r.type}`.trim());
    return r;
  } catch (error) {
    record('fail', path, `request failed: ${error.cause?.code ?? error.message}`);
  }
}

const html = /^text\/html/;
const xml = /^(application|text)\/(rss\+)?xml/;

// Pages, with and without the trailing slash. GitHub Pages answers /x with a
// 301 to /x/ when x/index.html exists.
const post = '/2013/04/14/printemps/';
await expect('/', 200, { type: html });
await expect(post, 200, { type: html });
await expect(post.slice(0, -1), 301, { location: post });
await expect('/category/les-voyages/', 200, { type: html });
await expect('/tag/macro', 301, { location: '/tag/macro/' });
await expect('/page/2/', 200, { type: html });
await expect('/search/', 200, { type: html });

// Unknown URLs get the site's 404 page with a real 404 status.
const missing = await expect('/n-existe-pas/', 404, { type: html });
if (missing && !/Page non trouvée/.test(missing.body)) record('fail', '/n-existe-pas/', 'not the site 404 page');
await expect('/page/999/', 404, { type: html });

// Feeds, sitemaps and data files.
await expect('/rss.xml', 200, { type: xml });
const feed = await expect('/feed/', 200);
if (feed && !xml.test(feed.type)) {
  record(
    'warn',
    '/feed/',
    `served as "${feed.type}" (GitHub Pages types by extension: feed/index.html is HTML). ` +
      'Feed readers usually accept it; see docs/migration/redirections.md.',
  );
}
await expect('/feed', 301, { location: '/feed/' });
await expect('/sitemap-index.xml', 200, { type: xml });
await expect('/sitemap.xml', 200, { type: xml });
await expect('/wp-sitemap.xml', 200, { type: xml });
await expect('/robots.txt', 200, { type: /^text\/plain/ });
await expect('/wp-ids.json', 200, { type: /^application\/json/ });

// HTTPS: the http:// address must redirect to https://.
if (base.startsWith('https://')) {
  const plain = base.replace(/^https:/, 'http:');
  try {
    const r = await fetch(plain + '/', { redirect: 'manual' });
    const to = r.headers.get('location') ?? '';
    if (r.status === 301 && to.startsWith(base)) record('ok', 'http://', `301 -> ${to}`);
    else record('fail', 'http://', `status ${r.status} -> ${to || 'no redirect'}: enable "Enforce HTTPS"`);
  } catch (error) {
    record('fail', 'http://', `request failed: ${error.cause?.code ?? error.message}`);
  }
}

// Canonical links always name the final domain, whatever host serves the
// page. Robots directives depend on SITE_ENV: reported, and on the final
// domain the home page and posts must be indexable.
const FINAL = 'https://blog.sue-chi.fr';
for (const path of ['/', post, '/category/les-voyages/']) {
  try {
    const { body } = await get(path, { follow: true });
    const canonical = body.match(/<link rel="canonical" href="([^"]+)"/)?.[1];
    if (canonical !== FINAL + path)
      record('fail', path, `canonical ${canonical ?? 'missing'}, expected ${FINAL + path}`);
    else record('ok', path, `canonical ${canonical}`);
    const robots = body.match(/<meta name="robots" content="([^"]+)"/)?.[1];
    record('info', path, `robots ${robots ?? '(none: indexable)'}`);
    if (base === FINAL && path !== '/category/les-voyages/' && robots?.includes('noindex')) {
      record('fail', path, 'the final domain serves noindex: set SITE_ENV=production and deploy');
    }
  } catch (error) {
    record('fail', path, `request failed: ${error.cause?.code ?? error.message}`);
  }
}

// The 404 page asks the host with HEAD whether a fallback target exists.
try {
  const r = await fetch(base + post, { method: 'HEAD', redirect: 'manual' });
  record(r.ok ? 'ok' : 'fail', `HEAD ${post}`, `status ${r.status}`);
} catch (error) {
  record('fail', `HEAD ${post}`, `request failed: ${error.cause?.code ?? error.message}`);
}

// Fallbacks are not redirects: over HTTP they are plain 404s.
for (const { path } of legacy.fallback.filter((_, i) => i % 40 === 0)) await expect(path, 404, { type: html });

// A sample of the old WordPress URLs: every 25th of the inventory.
for (const path of legacy.urls.filter((_, i) => i % 25 === 0)) await expect(path, 200, { type: html });

for (const { level, path, message } of results) console.log(`${level.toUpperCase().padEnd(4)} ${path}  ${message}`);
const failures = results.filter((r) => r.level === 'fail').length;
const warnings = results.filter((r) => r.level === 'warn').length;
const infos = results.filter((r) => r.level === 'info').length;
console.log(
  `\n${results.length - failures - warnings - infos} ok, ${warnings} warning(s), ${failures} failure(s) on ${base}`,
);
process.exit(failures ? 1 : 0);
