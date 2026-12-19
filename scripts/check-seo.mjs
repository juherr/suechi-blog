// SEO check of the built site (npm run build first): every page follows the
// indexing policy of src/lib/seo.ts for the SITE_ENV it was built with, has
// a unique title and description, a canonical link to itself, Open Graph
// data and valid JSON-LD; the sitemap lists exactly the indexable pages; the
// RSS feed and robots.txt are consistent. Run: npm run test:seo
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { isIndexable, robotsMeta, robotsTxt, SITE_ORIGIN, siteEnv } from '../src/lib/seo.ts';

const DIST = 'dist';
const SITE = SITE_ORIGIN;
// Written again here on purpose, independently of src/lib/seo.ts: a typo in
// the shared origin must not go unnoticed.
const EXPECTED_PRODUCTION_HOST = 'blog.sue-chi.fr';
const env = siteEnv(process.env.SITE_ENV);
const errors = [];
const fail = (where, message) => errors.push(`${where}: ${message}`);
if (new URL(SITE).host !== EXPECTED_PRODUCTION_HOST || new URL(SITE).protocol !== 'https:')
  fail('src/lib/seo.ts', `SITE_ORIGIN is ${SITE}, expected https://${EXPECTED_PRODUCTION_HOST}`);
const isIsoDate = (value) =>
  typeof value === 'string' &&
  /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/.test(value) &&
  !Number.isNaN(Date.parse(value));

/** URL path of a built file: dist/tag/kenya/index.html -> /tag/kenya/ */
const pathOf = (file) => {
  const rel = relative(DIST, file).split(sep).join('/');
  return rel === 'index.html'
    ? '/'
    : rel.endsWith('/index.html')
      ? `/${rel.slice(0, -'index.html'.length)}`
      : `/${rel}`;
};
/** Built file of a site URL, or undefined if the site has no such file. */
const fileOf = (url) => {
  const path = join(DIST, decodeURIComponent(new URL(url, SITE).pathname));
  return [path, join(path, 'index.html')].find((candidate) => existsSync(candidate) && statSync(candidate).isFile());
};

function* htmlFiles(dir) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) {
      if (path !== join(DIST, 'pagefind')) yield* htmlFiles(path);
    } else if (entry.name.endsWith('.html')) yield path;
  }
}

const decode = (text) =>
  text
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&#x27;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&');
const metaContent = (head, attr, name) => {
  const values = [...head.matchAll(/<meta\s[^>]*>/gi)]
    .map(([tag]) => tag)
    .filter((tag) => new RegExp(`\\s${attr}="${name}"`, 'i').test(tag))
    .map((tag) => decode(tag.match(/\scontent="([^"]*)"/i)?.[1] ?? ''));
  return values;
};

const pages = [];
for (const file of htmlFiles(DIST)) {
  const html = readFileSync(file, 'utf8');
  // /feed/index.html is a copy of the RSS feed (old WordPress address), not a page.
  if (html.startsWith('<?xml')) continue;
  const path = pathOf(file);
  const head = html.slice(0, html.indexOf('</head>'));
  const titles = [...head.matchAll(/<title>([^<]*)<\/title>/g)].map((m) => decode(m[1]).trim());
  const descriptions = metaContent(head, 'name', 'description');
  const robots = metaContent(head, 'name', 'robots');
  const canonicals = [...head.matchAll(/<link\s[^>]*rel="canonical"[^>]*>/g)].map(
    ([tag]) => tag.match(/href="([^"]*)"/)?.[1] ?? '',
  );
  const page = { path, file, title: titles[0], description: descriptions[0], canonical: canonicals[0] };
  pages.push(page);

  if (titles.length !== 1 || !titles[0]) fail(path, `needs exactly one non-empty <title> (found ${titles.length})`);
  const expectedRobots = robotsMeta(path, env);
  if ((robots[0] ?? undefined) !== expectedRobots || robots.length > 1) {
    fail(path, `robots meta is ${JSON.stringify(robots)}, expected ${JSON.stringify(expectedRobots ?? 'none')}`);
  }
  const isErrorPage = path === '/404.html';
  if (isErrorPage) continue;
  if (descriptions.length !== 1 || !descriptions[0]) fail(path, 'needs exactly one non-empty meta description');
  if (descriptions[0] && descriptions[0].length > 200)
    fail(path, `description of ${descriptions[0].length} characters`);
  if (canonicals.length !== 1) fail(path, `needs exactly one canonical link (found ${canonicals.length})`);
  else if (canonicals[0] !== new URL(path, SITE).href) fail(path, `canonical ${canonicals[0]} is not the page itself`);

  // Open Graph: a type, the canonical URL, and an image that exists.
  const ogUrl = metaContent(head, 'property', 'og:url')[0];
  if (ogUrl !== canonicals[0]) fail(path, `og:url ${ogUrl} differs from the canonical link`);
  if (!metaContent(head, 'property', 'og:type')[0]) fail(path, 'no og:type');
  if (!metaContent(head, 'property', 'og:title')[0]) fail(path, 'no og:title');
  if (!metaContent(head, 'name', 'twitter:card')[0]) fail(path, 'no twitter:card');
  for (const image of metaContent(head, 'property', 'og:image')) {
    if (!image.startsWith(`${SITE}/`)) fail(path, `og:image ${image} is not an absolute URL of the site`);
    else if (!fileOf(image)) fail(path, `og:image ${image} does not exist in the build`);
  }

  // og:description repeats the meta description.
  const ogDescription = metaContent(head, 'property', 'og:description');
  if (ogDescription.length !== 1 || ogDescription[0] !== descriptions[0])
    fail(path, `og:description ${JSON.stringify(ogDescription)} differs from the meta description`);

  // JSON-LD: valid JSON, schema.org, a Blog on the home page and a complete
  // BlogPosting on every post, whose URLs are the canonical link.
  const blocks = [...head.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)];
  const data = [];
  for (const [, json] of blocks) {
    try {
      data.push(JSON.parse(json));
    } catch (error) {
      fail(path, `invalid JSON-LD (${error.message})`);
    }
  }
  for (const item of data) {
    if (item['@context'] !== 'https://schema.org') fail(path, 'JSON-LD without the schema.org context');
    if (item.url && item.url !== canonicals[0]) fail(path, `JSON-LD url ${item.url} differs from the canonical`);
  }
  const isPost = /class="single single-post"/.test(html);
  const postings = data.filter((item) => item['@type'] === 'BlogPosting');
  if (isPost) {
    if (postings.length !== 1) fail(path, `post needs exactly one BlogPosting (found ${postings.length})`);
    for (const posting of postings) {
      if (typeof posting.headline !== 'string' || !posting.headline.trim()) fail(path, 'BlogPosting without headline');
      if (!isIsoDate(posting.datePublished))
        fail(path, `BlogPosting datePublished ${posting.datePublished} is not ISO 8601`);
      if (!isIsoDate(posting.dateModified))
        fail(path, `BlogPosting dateModified ${posting.dateModified} is not ISO 8601`);
      else if (Date.parse(posting.dateModified) < Date.parse(posting.datePublished))
        fail(path, 'BlogPosting dateModified is before datePublished');
      if (posting.url !== canonicals[0] || posting.mainEntityOfPage !== canonicals[0])
        fail(path, 'BlogPosting url and mainEntityOfPage must be the canonical link');
      if (posting.author?.['@type'] !== 'Person' || !posting.author?.name)
        fail(path, 'BlogPosting without a Person author');
      if (posting.isPartOf?.['@type'] !== 'Blog' || posting.isPartOf?.url !== `${SITE}/`)
        fail(path, 'BlogPosting is not part of the Blog');
    }
  } else if (postings.length > 0) fail(path, 'BlogPosting on a page that is not a post');
  if (path === '/') {
    const blog = data.filter((item) => item['@type'] === 'Blog');
    if (blog.length !== 1) fail(path, `home page needs exactly one Blog (found ${blog.length})`);
    else if (!blog[0].name || blog[0].url !== `${SITE}/` || blog[0].author?.['@type'] !== 'Person')
      fail(path, 'Blog needs a name, the home URL and a Person author');
  }
}

// Unique titles and descriptions, among all pages.
for (const key of ['title', 'description']) {
  const seen = new Map();
  for (const page of pages) {
    if (!page[key] || page.path === '/404.html') continue;
    const other = seen.get(page[key]);
    if (other) fail(page.path, `same ${key} as ${other}: ${JSON.stringify(page[key])}`);
    else seen.set(page[key], page.path);
  }
}

// The sitemap lists exactly the pages that production lets search engines
// index, each by its canonical URL.
const index = readFileSync(join(DIST, 'sitemap-index.xml'), 'utf8');
const sitemapUrls = new Set();
for (const [, loc] of index.matchAll(/<loc>([^<]*)<\/loc>/g)) {
  const file = fileOf(loc);
  if (!file) {
    fail('sitemap-index.xml', `${loc} is missing`);
    continue;
  }
  for (const [, url] of readFileSync(file, 'utf8').matchAll(/<loc>([^<]*)<\/loc>/g)) {
    const decoded = decode(url);
    if (sitemapUrls.has(decoded)) fail('sitemap', `${decoded} is listed twice`);
    sitemapUrls.add(decoded);
  }
}
const indexable = new Set(pages.filter((p) => p.canonical && isIndexable(p.path)).map((p) => p.canonical));
for (const url of sitemapUrls) {
  if (!indexable.has(url)) fail('sitemap', `${url} is listed but is not an indexable page`);
}
for (const url of indexable) {
  if (!sitemapUrls.has(url)) fail('sitemap', `${url} is indexable but missing from the sitemap`);
}

// The sitemap is announced only by production: robots.txt and <link rel="sitemap">.
for (const page of pages) {
  const announces = /<link\s[^>]*rel="sitemap"/.test(readFileSync(page.file, 'utf8'));
  if (announces !== (env === 'production'))
    fail(page.path, announces ? 'announces the sitemap in a preview build' : 'does not announce the sitemap');
}

// robots.txt matches the environment: no sitemap announced on a preview.
const robots = readFileSync(join(DIST, 'robots.txt'), 'utf8');
if (robots !== robotsTxt(env, `${SITE}/sitemap-index.xml`)) fail('robots.txt', `unexpected content for ${env}`);

// RSS: every item links to an indexable page of the site; /feed/ is the same feed.
const rss = readFileSync(join(DIST, 'rss.xml'), 'utf8');
const items = [...rss.matchAll(/<item>[\s\S]*?<link>([^<]*)<\/link>[\s\S]*?<\/item>/g)].map((m) => m[1]);
if (items.length === 0) fail('rss.xml', 'no items');
for (const link of items) {
  if (!indexable.has(link)) fail('rss.xml', `item ${link} is not an indexable page`);
}
if (readFileSync(join(DIST, 'feed', 'index.html'), 'utf8') !== rss) fail('feed/index.html', 'differs from rss.xml');

console.log(
  `SEO check (${env}): ${pages.length} pages, ${indexable.size} indexable, ${sitemapUrls.size} in the sitemap, ${items.length} RSS items.`,
);
if (errors.length > 0) {
  console.error(errors.slice(0, 50).join('\n'));
  if (errors.length > 50) console.error(`... and ${errors.length - 50} more`);
  console.error(`${errors.length} SEO problem(s).`);
  process.exit(1);
}
