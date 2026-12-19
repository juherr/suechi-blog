import { join, sep } from 'node:path';
import { describe, expect, it } from 'vitest';
import { distPath } from '../../scripts/lib/dist-path';

const dist = join(sep, 'site', 'dist');

describe('distPath', () => {
  it('maps URL paths into dist/, keeping the trailing slash', () => {
    expect(distPath(dist, '/')).toBe(join(dist, sep));
    expect(distPath(dist, '/2013/04/14/printemps/')).toBe(join(dist, '2013/04/14/printemps', sep));
    expect(distPath(dist, '/rss.xml?x=1#top')).toBe(join(dist, 'rss.xml'));
    expect(distPath(dist, '/caf%C3%A9/')).toBe(join(dist, 'café', sep));
  });

  it('keeps ../ inside dist/ when it stays inside', () => {
    expect(distPath(dist, '/a/../b/')).toBe(join(dist, 'b', sep));
  });

  it('rejects paths that leave dist/', () => {
    expect(distPath(dist, '/../etc/passwd')).toBeUndefined();
    expect(distPath(dist, '/%2e%2e/etc/passwd')).toBeUndefined();
    expect(distPath(dist, '/%2E%2E%2Fetc%2Fpasswd')).toBeUndefined();
    expect(distPath(dist, '/..%2f..%2fetc/passwd')).toBeUndefined();
    expect(distPath(dist, '/../dist-evil/index.html')).toBeUndefined();
    expect(distPath(dist, '/%2e%2e%2fdist-evil/')).toBeUndefined();
  });

  it('rejects malformed and unusual paths', () => {
    expect(distPath(dist, '/%E0%A4%A/')).toBeUndefined();
    expect(distPath(dist, 'relative/path')).toBeUndefined();
    expect(distPath(dist, '/a%00b')).toBeUndefined();
    expect(distPath(dist, '/..%5c..%5cwindows')).toBeUndefined();
  });
});
