/// <reference types="vitest/config" />
// Unit tests of the site's helpers (src/lib). getViteConfig() gives the tests
// the same Vite setup as Astro, so astro:content and JSON imports resolve.
import { getViteConfig } from 'astro/config';

export default getViteConfig({
  test: {
    include: ['tests/unit/**/*.test.ts'],
  },
});
