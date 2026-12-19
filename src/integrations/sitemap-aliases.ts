// WordPress (Jetpack) served its sitemap index at /sitemap.xml and
// /wp-sitemap.xml, and search engines may still have those addresses.
// GitHub Pages cannot redirect them, so after the build both are copies of
// the /sitemap-index.xml that @astrojs/sitemap has just written, however
// many sitemap-N.xml files it lists. Must come after sitemap() in
// astro.config.mjs; scripts/check-site.mjs checks the copies.
import type { AstroIntegration } from 'astro';
import { copyFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

export const SITEMAP_ALIASES = ['sitemap.xml', 'wp-sitemap.xml'];

export default function sitemapAliases(): AstroIntegration {
  return {
    name: 'sitemap-aliases',
    hooks: {
      'astro:build:done': ({ dir, logger }) => {
        const index = fileURLToPath(new URL('sitemap-index.xml', dir));
        if (!existsSync(index)) {
          logger.warn('no sitemap-index.xml: /sitemap.xml and /wp-sitemap.xml are not written');
          return;
        }
        for (const alias of SITEMAP_ALIASES) copyFileSync(index, fileURLToPath(new URL(alias, dir)));
        logger.info(`${SITEMAP_ALIASES.join(' and ')} copied from sitemap-index.xml`);
      },
    },
  };
}
