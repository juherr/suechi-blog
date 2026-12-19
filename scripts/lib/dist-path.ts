// Maps a URL path to a file path under dist/, the way GitHub Pages would,
// without ever leaving dist/. Used by scripts/check-site.mjs; plain
// TypeScript that Node runs without a build step (type stripping).
import { isAbsolute, join, relative, resolve, sep } from 'node:path';

/**
 * The absolute path under `dist` that `urlPath` points to, or undefined when
 * it is not a valid path or escapes `dist` (../, encoded %2e%2e or %2f, a
 * sibling folder such as dist-evil). Query string and #anchor are ignored.
 */
export function distPath(dist: string, urlPath: string): string | undefined {
  let clean: string;
  try {
    clean = decodeURIComponent(urlPath.split(/[?#]/)[0] ?? '');
  } catch {
    return undefined;
  }
  if (!clean.startsWith('/') || clean.includes('\0') || clean.includes('\\')) return undefined;
  const root = resolve(dist);
  const target = resolve(root, `.${clean}`);
  const rel = relative(root, target);
  if (rel === '..' || rel.startsWith(`..${sep}`) || isAbsolute(rel)) return undefined;
  // resolve() drops a trailing slash, which says "serve index.html".
  if (rel === '' || clean.endsWith('/')) return join(target, sep);
  return target;
}
