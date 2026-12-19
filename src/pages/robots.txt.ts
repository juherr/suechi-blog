// robots.txt follows SITE_ENV: the preview site lets robots crawl (so that
// they see its "noindex" tags) but does not point them to the sitemap.
import type { APIRoute } from 'astro';
import { SITE_ENV } from 'astro:env/server';
import { robotsTxt, siteEnv } from '../lib/seo';

export const GET: APIRoute = ({ site }) =>
  new Response(robotsTxt(siteEnv(SITE_ENV), new URL('/sitemap-index.xml', site).href), {
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  });
