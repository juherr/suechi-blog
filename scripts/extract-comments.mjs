#!/usr/bin/env node
// Extract approved comments from a WordPress WXR export into one JSON file
// per post: src/data/comments/<wordpressId>.json.
//
// Usage: node scripts/extract-comments.mjs path/to/export.xml
//
// Personal data that WordPress stores but never showed publicly (email
// addresses, IP addresses, user agents) is deliberately left out. Only the
// Gravatar hash of the email is kept, which the old site already published
// in every comment's avatar URL.
import { readFile, mkdir, writeFile, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import { XMLParser } from 'fast-xml-parser';

// --protected: comments of the password-protected posts only, for the
// separate private archive project.
const protectedOnly = process.argv.includes('--protected');
const input = process.argv.slice(2).find((a) => !a.startsWith('--'));
if (!input) {
  console.error('Usage: node scripts/extract-comments.mjs <export.xml> [--protected]');
  process.exit(1);
}

const outDir = new URL('../src/data/comments/', import.meta.url).pathname;
const gravatarHash = (email) =>
  email.trim() ? createHash('sha256').update(email.trim().toLowerCase()).digest('hex') : null;
const toArray = (v) => (v == null ? [] : Array.isArray(v) ? v : [v]);
const text = (v) => (v == null ? '' : typeof v === 'object' ? String(v['#text'] ?? '') : String(v));

const parser = new XMLParser({
  ignoreAttributes: true,
  cdataPropName: false,
  parseTagValue: false,
  trimValues: false,
  isArray: (name) => name === 'item' || name === 'wp:comment',
});

const xml = await readFile(input, 'utf8');
const items = parser.parse(xml).rss.channel.item;

// WordPress stores comment dates in the site's local time and in GMT.
const toIso = (gmt) => (gmt && !gmt.startsWith('0000') ? gmt.replace(' ', 'T') + 'Z' : null);

await rm(outDir, { recursive: true, force: true });
await mkdir(outDir, { recursive: true });

let posts = 0;
let total = 0;
for (const item of items) {
  const type = text(item['wp:post_type']);
  if (type !== 'post' && type !== 'page') continue;
  if (text(item['wp:status']) !== 'publish') continue;
  // Password-protected posts are left out of the static site on purpose.
  if (Boolean(text(item['wp:post_password']).trim()) !== protectedOnly) continue;

  const comments = toArray(item['wp:comment'])
    .filter((c) => text(c['wp:comment_approved']) === '1')
    .filter((c) => !['pingback', 'trackback'].includes(text(c['wp:comment_type'])))
    .map((c) => ({
      id: Number(text(c['wp:comment_id'])),
      parent: Number(text(c['wp:comment_parent'])) || null,
      author: text(c['wp:comment_author']).trim() || 'Anonyme',
      authorUrl: text(c['wp:comment_author_url']).trim() || null,
      avatar: gravatarHash(text(c['wp:comment_author_email'])),
      // Flags replies written by the blog's own account.
      isOwner:
        Number(text(c['wp:comment_user_id'])) > 0 || /sue-chi\.fr/i.test(text(c['wp:comment_author_url'])),
      date: toIso(text(c['wp:comment_date_gmt'])) ?? text(c['wp:comment_date']).replace(' ', 'T'),
      // Date and time as the blog displayed them, in its own time zone.
      localDate: text(c['wp:comment_date']).replace(' ', 'T'),
      content: text(c['wp:comment_content']).trim(),
    }))
    .sort((a, b) => a.date.localeCompare(b.date) || a.id - b.id);

  if (comments.length === 0) continue;

  // Reattach replies whose parent was not kept (spam, pingback) to the top level.
  const ids = new Set(comments.map((c) => c.id));
  for (const c of comments) if (c.parent && !ids.has(c.parent)) c.parent = null;

  const postId = Number(text(item['wp:post_id']));
  await writeFile(join(outDir, `${postId}.json`), JSON.stringify(comments, null, 2) + '\n');
  posts += 1;
  total += comments.length;
}

console.log(`Wrote ${total} comments for ${posts} posts to ${outDir}`);
