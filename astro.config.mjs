import { defineConfig, envField } from 'astro/config';
import sitemap from '@astrojs/sitemap';
import { isIndexable } from './src/lib/seo.ts';

// site is your WordPress address, so the sitemap, RSS feed and canonical links
// point at your real domain. Change it if the site moves.
export default defineConfig({
  site: 'https://blog.sue-chi.fr',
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
  // The sitemap lists exactly the pages that production lets search engines
  // index (src/lib/seo.ts), checked by npm run test:seo.
  integrations: [sitemap({ filter: (page) => isIndexable(new URL(page).pathname) })],
});
