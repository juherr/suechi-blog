// Serves the built site in dist/ and applies the redirects in redirects.json.
// No dependencies: run "npm run build" once, then "node serve.mjs".
import { createServer } from 'node:http';
import { createReadStream, readFileSync } from 'node:fs';
import { stat } from 'node:fs/promises';
import { dirname, extname, join, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = dirname(fileURLToPath(import.meta.url));
const dist = join(root, 'dist');
const port = Number(process.env.PORT) || 3000;
const host = process.env.HOST || '0.0.0.0';

let redirects = {};
try {
  redirects = JSON.parse(readFileSync(join(root, 'redirects.json'), 'utf8'));
} catch {
  redirects = {};
}

const types = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json', '.xml': 'application/xml; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png',
  '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.gif': 'image/gif', '.webp': 'image/webp',
  '.avif': 'image/avif', '.ico': 'image/x-icon', '.bmp': 'image/bmp', '.pdf': 'application/pdf',
  '.woff': 'font/woff', '.woff2': 'font/woff2', '.mp4': 'video/mp4', '.webm': 'video/webm',
  '.mp3': 'audio/mpeg',
};

// WordPress query-string URLs (?p=12, ?page_id=5, ?cat=3, ?feed=rss2) are
// matched one parameter at a time, so tracking parameters don't break them.
const queryKeys = ['p', 'page_id', 'cat', 'tag', 'feed', 'attachment_id'];

function findRedirect(url) {
  const path = url.pathname;
  if (url.search) {
    if (redirects[path + url.search]) return redirects[path + url.search];
    for (const key of queryKeys) {
      const value = url.searchParams.get(key);
      if (value !== null) {
        const hit = redirects[path + '?' + key + '=' + value];
        if (hit) return hit;
      }
    }
  }
  return redirects[path] || redirects[path.endsWith('/') ? path.slice(0, -1) : path + '/'];
}

async function isFile(p) {
  try {
    return (await stat(p)).isFile();
  } catch {
    return false;
  }
}

async function resolveFile(pathname) {
  const full = normalize(join(dist, pathname));
  if (full !== dist && !full.startsWith(dist + sep)) return null;
  if (await isFile(full)) return full;
  if (await isFile(join(full, 'index.html'))) return join(full, 'index.html');
  if (!extname(full) && (await isFile(full + '.html'))) return full + '.html';
  return null;
}

createServer(async (req, res) => {
  try {
    const url = new URL(req.url || '/', 'http://localhost');
    const target = findRedirect(url);
    if (target) {
      res.writeHead(301, { Location: target });
      res.end();
      return;
    }
    let pathname;
    try {
      pathname = decodeURIComponent(url.pathname);
    } catch {
      res.writeHead(400);
      res.end('Bad request');
      return;
    }
    let file = await resolveFile(pathname);
    let status = 200;
    if (!file) {
      status = 404;
      file = (await isFile(join(dist, '404.html'))) ? join(dist, '404.html') : null;
    }
    if (!file) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Not found');
      return;
    }
    const ext = extname(file).toLowerCase();
    res.writeHead(status, {
      'Content-Type': types[ext] || 'application/octet-stream',
      'Cache-Control': pathname.startsWith('/_astro/') ? 'public, max-age=31536000, immutable' : ext === '.html' ? 'no-cache' : 'public, max-age=3600',
    });
    if (req.method === 'HEAD') {
      res.end();
      return;
    }
    createReadStream(file).pipe(res);
  } catch (err) {
    console.error(err);
    res.writeHead(500);
    res.end('Server error');
  }
}).listen(port, host, () => {
  console.log('Serving dist/ on http://' + host + ':' + port);
});
