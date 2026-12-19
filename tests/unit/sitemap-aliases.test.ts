import { mkdtempSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { describe, expect, it, vi } from 'vitest';
import sitemapAliases, { SITEMAP_ALIASES } from '../../src/integrations/sitemap-aliases';

const run = (dir: string) => {
  const logger = { info: vi.fn(), warn: vi.fn() };
  const hook = sitemapAliases().hooks['astro:build:done'];
  // Only `dir` and `logger` are read by the hook.
  return { logger, done: hook?.({ dir: pathToFileURL(`${dir}/`), logger } as never) };
};

describe('sitemapAliases', () => {
  it('copies an index that lists several sitemaps to the old WordPress addresses', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'sitemap-'));
    const index =
      '<?xml version="1.0" encoding="UTF-8"?><sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' +
      '<sitemap><loc>https://blog.sue-chi.fr/sitemap-0.xml</loc></sitemap>' +
      '<sitemap><loc>https://blog.sue-chi.fr/sitemap-1.xml</loc></sitemap></sitemapindex>';
    writeFileSync(join(dir, 'sitemap-index.xml'), index);
    await run(dir).done;
    for (const alias of SITEMAP_ALIASES) expect(readFileSync(join(dir, alias), 'utf8')).toBe(index);
  });

  it('writes nothing, with a warning, when there is no index', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'sitemap-'));
    const { logger, done } = run(dir);
    await done;
    expect(logger.warn).toHaveBeenCalled();
    for (const alias of SITEMAP_ALIASES) expect(existsSync(join(dir, alias))).toBe(false);
  });
});
