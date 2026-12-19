import { defineConfig, envField, fontProviders } from 'astro/config';
import { readFileSync } from 'node:fs';
import sitemap from '@astrojs/sitemap';
import sitemapAliases from './src/integrations/sitemap-aliases.ts';
import { isIndexable, SITE_ORIGIN } from './src/lib/seo.ts';

/** A font family of a @fontsource package, latin subset, as Astro font variants. */
function fontsource(name, cssVariable, fallback, faces) {
  const pkg = name.toLowerCase().replace(/ /g, '-');
  const unicode = JSON.parse(readFileSync(`node_modules/@fontsource/${pkg}/unicode.json`, 'utf8'));
  return {
    provider: fontProviders.local(),
    name,
    cssVariable,
    fallbacks: fallback ? [fallback] : [],
    options: {
      variants: faces.map(([weight, style]) => ({
        weight,
        style,
        src: [`@fontsource/${pkg}/files/${pkg}-latin-${weight}-${style}.woff2`],
        unicodeRange: [unicode.latin],
        display: 'swap',
      })),
    },
  };
}

// site is your WordPress address, so the sitemap, RSS feed and canonical links
// point at your real domain. Change it if the site moves.
export default defineConfig({
  site: SITE_ORIGIN,
  build: { format: 'directory' },
  env: {
    schema: {
      // Only a build made with SITE_ENV=production may be indexed by search
      // engines; every other build (preview site, CI, local) is "noindex".
      // See docs/seo.md for the switch at the DNS cutover.
      SITE_ENV: envField.enum({
        context: 'server',
        access: 'public',
        values: ['production', 'preproduction'],
        default: 'preproduction',
      }),
    },
  },
  // The theme's Google Fonts, served by the site itself from the @fontsource
  // packages (SIL Open Font License 1.1, see their LICENSE files), pinned by
  // package-lock.json: no request to Google, nothing fetched at build time.
  // Only the faces and the subset that the pages really use (docs/seo.md):
  // the "latin" subset covers every character of the posts and comments.
  // Used in src/styles/spun.css through the CSS variables.
  fonts: [
    fontsource('Overlock', '--font-overlock', 'sans-serif', [
      [400, 'normal'],
      [400, 'italic'],
    ]),
    fontsource('Quicksand', '--font-quicksand', 'sans-serif', [[300, 'normal']]),
    // No fallback here: since Astro 7.4.14 an italic face gets no adjusted
    // fallback, and Playfair Display only has one. src/styles/spun.css
    // declares it by hand, after this family, in --font-title.
    fontsource('Playfair Display', '--font-playfair', null, [[400, 'italic']]),
  ],
  // The sitemap lists exactly the pages that production lets search engines
  // index (src/lib/seo.ts), checked by npm run test:seo.
  integrations: [
    sitemap({ filter: (page) => isIndexable(new URL(page).pathname) }),
    // After sitemap(): copies its index to the old WordPress addresses.
    sitemapAliases(),
  ],
});
