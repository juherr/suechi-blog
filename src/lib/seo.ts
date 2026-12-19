// What search engines may index, and the text they show: shared by the
// pages (src/layouts/Base.astro), the sitemap filter (astro.config.mjs) and
// the SEO check (scripts/check-seo.mjs), so the three can never disagree.
// Plain TypeScript only (no enums, no imports): Node runs this file as is.

/**
 * Where the build will be published. Only "production" may be indexed; any
 * other build (preview at nouveau.sue-chi.fr, local, CI) asks search engines
 * not to index it. Set SITE_ENV=production only for the build served at the
 * canonical address (docs/seo.md, "Bascule DNS").
 */
export type SiteEnv = 'production' | 'preproduction';

/** Reads SITE_ENV: unset means preproduction, an unknown value is an error. */
export function siteEnv(value: string | undefined): SiteEnv {
  if (value === undefined || value === '' || value === 'preproduction') return 'preproduction';
  if (value === 'production') return 'production';
  throw new Error(`SITE_ENV must be "production" or "preproduction", not "${value}"`);
}

// Pages that are not indexed even in production (docs/seo.md explains why):
// - date archives /2013/, /2013/04/, /2013/04/14/ and their pages: the same
//   posts as the categories, tags and home pages, sorted by date;
// - the author archive: the only author, so a copy of the home pages;
// - the search page, whose results are built in the browser;
// - the 404 page and the copy of the RSS feed at /feed/.
const NOT_INDEXED = [
  /^\/\d{4}\/(?:\d{2}\/(?:\d{2}\/)?)?(?:page\/\d+\/)?$/,
  /^\/author\//,
  /^\/search\//,
  /^\/404(?:\.html|\/)?$/,
  /^\/feed\//,
];

/** Indexing policy of a production page, from its URL path ("/tag/kenya/"). */
export function isIndexable(pathname: string): boolean {
  return !NOT_INDEXED.some((rule) => rule.test(pathname));
}

/** Content of the robots meta tag of a page, or undefined to let it be indexed. */
export function robotsMeta(pathname: string, env: SiteEnv): string | undefined {
  if (env !== 'production') return 'noindex';
  return isIndexable(pathname) ? undefined : 'noindex, follow';
}

/** robots.txt: crawling stays allowed everywhere, so that robots can read the noindex tags. */
export function robotsTxt(env: SiteEnv, sitemap: string): string {
  const lines = ['User-agent: *', 'Allow: /'];
  if (env === 'production') lines.push('', `Sitemap: ${sitemap}`);
  return `${lines.join('\n')}\n`;
}

const ENTITIES: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
  hellip: '…',
  laquo: '«',
  raquo: '»',
  rsquo: '’',
  lsquo: '‘',
  rdquo: '”',
  ldquo: '“',
  ndash: '–',
  mdash: '—',
  eacute: 'é',
  egrave: 'è',
  agrave: 'à',
  ccedil: 'ç',
};

/** Plain text of a piece of WordPress HTML: no tags, entities decoded, spaces collapsed. */
export function plainText(html: string): string {
  return html
    .replace(/<(script|style)\b[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<[^>]*>/g, ' ')
    .replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (entity, code: string) => {
      if (code[0] === '#') {
        const n = code[1]?.toLowerCase() === 'x' ? parseInt(code.slice(2), 16) : Number(code.slice(1));
        return Number.isFinite(n) && n > 0 ? String.fromCodePoint(n) : entity;
      }
      return ENTITIES[code.toLowerCase()] ?? entity;
    })
    .replace(/\s+/g, ' ')
    .trim();
}

/** Length that search engines show without cutting, roughly. */
export const DESCRIPTION_LENGTH = 160;

/** Shortens a text at a word boundary to fit a meta description. */
export function shorten(text: string, max = DESCRIPTION_LENGTH): string {
  if (text.length <= max) return text;
  const cut = text.slice(0, max - 1);
  const space = cut.lastIndexOf(' ');
  return `${(space > max / 2 ? cut.slice(0, space) : cut).replace(/[\s.,;:!?…-]+$/, '')}…`;
}

/**
 * Meta description of a post or page: its WordPress excerpt, else the start
 * of its text, else (a post with only photos) a factual sentence.
 */
export function entryDescription(entry: { excerpt?: string; html: string; fallback: string }): string {
  const text = plainText(entry.excerpt || '') || plainText(entry.html);
  return text ? shorten(text) : entry.fallback;
}

/**
 * Gives the same <title> to no two pages. When several items share a title,
 * the only one of lowest rank keeps it (a post rather than a tag archive of
 * the same name); the others get a qualifier, such as their date.
 */
export function uniqueTitles<T>(
  items: T[],
  title: (item: T) => string,
  qualifier: (item: T) => string,
  rank: (item: T) => number = () => 0,
): string[] {
  const groups = new Map<string, T[]>();
  for (const item of items) groups.set(title(item), [...(groups.get(title(item)) ?? []), item]);
  return items.map((item) => {
    const group = groups.get(title(item)) ?? [];
    if (group.length < 2) return title(item);
    const lowest = Math.min(...group.map(rank));
    const keeper = group.filter((other) => rank(other) === lowest);
    return keeper.length === 1 && keeper[0] === item ? title(item) : `${title(item)} (${qualifier(item)})`;
  });
}
