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
// - the search page, whose results are built in the browser (WordPress also
//   sent noindex on its search results);
// - the 404 page and the copy of the RSS feed at /feed/.
// Date archives, the author archive and every tag stay indexed, as they were
// on WordPress: pruning them is an SEO change that needs Search Console
// evidence first, and will be made separately if that evidence supports it.
const NOT_INDEXED = [/^\/search\//, /^\/404(?:\.html|\/)?$/, /^\/feed\//];

/** Canonical origin of the blog, used by astro.config.mjs and the check scripts. */
export const SITE_ORIGIN = 'https://blog.sue-chi.fr';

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

// Named entities found in WordPress text, French letters included. Names are
// case-sensitive (&Eacute; is É, &eacute; is é); an unknown name is kept as is.
const ENTITIES: Record<string, string> = {
  amp: '&',
  AMP: '&',
  LT: '<',
  GT: '>',
  QUOT: '"',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: '\u00a0',
  ensp: '\u2002',
  emsp: '\u2003',
  thinsp: '\u2009',
  shy: '',
  hellip: '…',
  laquo: '«',
  raquo: '»',
  rsquo: '’',
  lsquo: '‘',
  rdquo: '”',
  ldquo: '“',
  bdquo: '„',
  sbquo: '‚',
  ndash: '–',
  mdash: '—',
  middot: '·',
  bull: '•',
  deg: '°',
  euro: '€',
  copy: '©',
  reg: '®',
  trade: '™',
  times: '×',
  iexcl: '¡',
  iquest: '¿',
  agrave: 'à',
  aacute: 'á',
  acirc: 'â',
  auml: 'ä',
  aelig: 'æ',
  ccedil: 'ç',
  egrave: 'è',
  eacute: 'é',
  ecirc: 'ê',
  euml: 'ë',
  icirc: 'î',
  iuml: 'ï',
  ntilde: 'ñ',
  ocirc: 'ô',
  ouml: 'ö',
  oelig: 'œ',
  ugrave: 'ù',
  ucirc: 'û',
  uuml: 'ü',
  yuml: 'ÿ',
  Agrave: 'À',
  Acirc: 'Â',
  AElig: 'Æ',
  Ccedil: 'Ç',
  Egrave: 'È',
  Eacute: 'É',
  Ecirc: 'Ê',
  Euml: 'Ë',
  Icirc: 'Î',
  Iuml: 'Ï',
  Ocirc: 'Ô',
  OElig: 'Œ',
  Ugrave: 'Ù',
  Ucirc: 'Û',
  Uuml: 'Ü',
  Yuml: 'Ÿ',
};

/** A Unicode scalar value: a code point that String.fromCodePoint accepts and that is not a lone surrogate. */
const isScalarValue = (n: number) => Number.isInteger(n) && n > 0 && n <= 0x10ffff && !(n >= 0xd800 && n <= 0xdfff);

/** Plain text of a piece of WordPress HTML: no tags, entities decoded, spaces collapsed. */
export function plainText(html: string): string {
  return html
    .replace(/<(script|style)\b[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<[^>]*>/g, ' ')
    .replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (entity, code: string) => {
      if (code[0] === '#') {
        const n = code[1]?.toLowerCase() === 'x' ? parseInt(code.slice(2), 16) : Number(code.slice(1));
        return isScalarValue(n) ? String.fromCodePoint(n) : entity;
      }
      return ENTITIES[code] ?? entity;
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
 * the same name); the others get a qualifier, such as their date. When a
 * qualified title is still not unique (two posts of the same title on the
 * same day, or a generated title equal to another page's own title), the
 * generated titles also get the item's stable id (its slug), the last resort.
 * Throws if the ids themselves are not unique.
 */
export function uniqueTitles<T>(
  items: T[],
  title: (item: T) => string,
  qualifier: (item: T) => string,
  rank: (item: T) => number = () => 0,
  id: (item: T) => string = (item) => String(items.indexOf(item) + 1),
): string[] {
  const groupBy = (keys: string[]) => {
    const groups = new Map<string, number[]>();
    keys.forEach((key, i) => groups.set(key, [...(groups.get(key) ?? []), i]));
    return groups;
  };
  const raw = items.map(title);
  const sameTitle = groupBy(raw);
  const first = items.map((item, i) => {
    const group = sameTitle.get(raw[i] ?? '') ?? [];
    if (group.length < 2) return raw[i] ?? '';
    const lowest = Math.min(...group.map((j) => rank(items[j] as T)));
    const keeper = group.filter((j) => rank(items[j] as T) === lowest);
    return keeper.length === 1 && keeper[0] === i ? (raw[i] ?? '') : `${raw[i]} (${qualifier(item)})`;
  });
  const generated = (i: number) => first[i] !== raw[i];
  const collisions = new Set(
    [...groupBy(first).values()].filter((group) => group.length > 1).flatMap((group) => group.filter(generated)),
  );
  const titles = items.map((item, i) =>
    collisions.has(i) ? `${raw[i]} (${qualifier(item)}, ${id(item)})` : (first[i] ?? ''),
  );
  const duplicate = [...groupBy(titles).entries()].find(([, group]) => group.length > 1);
  if (duplicate) throw new Error(`uniqueTitles: "${duplicate[0]}" is still shared by ${duplicate[1].length} items`);
  return titles;
}
