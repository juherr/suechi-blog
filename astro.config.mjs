import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';

// site is your WordPress address, so the sitemap, RSS feed and canonical links
// point at your real domain. Change it if the site moves.
export default defineConfig({
  site: 'https://blog.sue-chi.fr',
  build: { format: 'directory' },
  integrations: [sitemap()],
});
