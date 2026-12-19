// Old WordPress addresses that GitHub Pages cannot redirect on the server.
// The home page and the 404 page run these in the browser and send the
// visitor on with location.replace(). They are fallbacks, not HTTP 301s:
// see docs/migration/redirections.md.

// WordPress category ids, read from /wp-json/wp/v2/categories on the old site.
const CATEGORY_IDS: Record<string, string> = {
  '3': '/category/creativite/',
  '5': '/category/citations-recits/',
  '6': '/category/les-voyages/',
  '8': '/category/1/',
};

/**
 * Target of an old query-string link on the home page (/?p=123, /?s=word...),
 * or null. `ids` maps WordPress ids to permalinks (/wp-ids.json); it is only
 * needed for ?p= and ?page_id=, so it may be loaded lazily.
 */
export function queryTarget(search: string, ids?: Record<string, string>): string | null {
  const params = new URLSearchParams(search);
  const s = params.get('s');
  if (s !== null) return `/search/?q=${encodeURIComponent(s)}`;
  const id = params.get('p') ?? params.get('page_id');
  if (id) return ids?.[id] ?? null;
  if (params.has('feed')) return '/feed/';
  const cat = params.get('cat');
  if (cat) return CATEGORY_IDS[cat] ?? null;
  const tag = params.get('tag');
  if (tag && /^[\w-]+$/.test(tag)) return `/tag/${tag}/`;
  const m = params.get('m')?.match(/^(\d{4})(\d{2})?(\d{2})?$/);
  if (m) return `/${[m[1], m[2], m[3]].filter(Boolean).join('/')}/`;
  return null;
}

/** True when queryTarget() needs the WordPress id map. */
export const needsIds = (search: string) => {
  const params = new URLSearchParams(search);
  return !params.has('s') && Boolean(params.get('p') ?? params.get('page_id'));
};

// Suffixes WordPress added to a post or an archive: comment pages
// (/post/comment-page-1/#comment-12), pages past the end of an archive
// (the 51 password-protected posts are gone, so archives are shorter),
// trackbacks, AMP and embed views.
const SUFFIX = /^(\/(?:[^?#]*\/)?)(?:page\/\d+|comment-page-\d+|trackback|amp|embed)\/?$/;

/**
 * The page an old WordPress URL with one of those suffixes belonged to, or
 * null. Only a candidate: notFoundRedirect() checks that it exists.
 * The target is always shorter than the path, so a missing target cannot loop.
 */
export function notFoundTarget(pathname: string): string | null {
  const m = pathname.match(SUFFIX);
  if (!m || m[1] === pathname) return null;
  // "//host/" or "/\host/" would be read as another site: never a target.
  return /^\/[/\\]/.test(m[1]) ? null : m[1];
}

/**
 * Where the 404 page sends the visitor, query string and #anchor kept, or
 * null to stay on the 404 page. `exists` tells whether the site serves a
 * path: the 404 page asks the host, scripts/check-site.mjs looks in dist/.
 * An unknown path such as /whatever/page/2/ stays a 404, because /whatever/
 * does not exist.
 */
export async function notFoundRedirect(
  location: { pathname: string; search: string; hash: string },
  exists: (path: string) => boolean | Promise<boolean>,
): Promise<string | null> {
  const target = notFoundTarget(location.pathname);
  if (!target || !(await exists(target))) return null;
  return target + location.search + location.hash;
}
