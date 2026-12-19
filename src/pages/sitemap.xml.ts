// WordPress (Jetpack) served its sitemap index at /sitemap.xml and
// /wp-sitemap.xml, and search engines may still have those addresses.
// GitHub Pages cannot redirect them, so both answer with the same index as
// /sitemap-index.xml, written by @astrojs/sitemap. scripts/check-site.mjs
// checks that the copies stay identical.
import type { APIRoute } from 'astro';

export const GET: APIRoute = ({ site }) => {
  // @astrojs/sitemap writes one sitemap-0.xml until 45,000 URLs; the site has about 1,200.
  const loc = new URL('/sitemap-0.xml', site).href;
  const xml = `<?xml version="1.0" encoding="UTF-8"?><sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><sitemap><loc>${loc}</loc></sitemap></sitemapindex>`;
  return new Response(xml, { headers: { 'Content-Type': 'application/xml' } });
};
