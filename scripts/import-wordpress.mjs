#!/usr/bin/env node
// Rebuilds the body of every post and page from the WordPress XML export,
// the way WordPress itself displayed it, keeping the front matter written by
// the first conversion.
//
//   node scripts/import-wordpress.mjs path/to/export.xml
//
// Why: the first conversion turned the HTML into Markdown and lost image
// sizes, alignment (aligncenter, alignleft...) and paragraph styles. Here the
// original HTML is kept and run through the same filters as WordPress:
// - wpautop (paragraphs and line breaks), with WordPress's own JS port,
// - a light wptexturize (typographic apostrophes, dashes, ellipsis),
// - convert_smilies,
// - [gallery] shortcodes, rendered as justified rows like Jetpack's tiled
//   galleries, from the attachments of the export.
// Links to https://blog.sue-chi.fr become site-relative, and an image whose
// resized copy (photo-300x200.jpg) was not downloaded uses the original file
// with the same displayed size.
import { readdir, readFile, writeFile, access } from 'node:fs/promises';
import { join } from 'node:path';
import { XMLParser } from 'fast-xml-parser';
import { autop } from '@wordpress/autop';

// --protected: import only the password-protected posts instead, for the
// separate private archive project (they are never part of the public site).
const protectedOnly = process.argv.includes('--protected');
const input = process.argv.slice(2).find((a) => !a.startsWith('--'));
if (!input) {
  console.error('Usage: node scripts/import-wordpress.mjs <export.xml> [--protected]');
  process.exit(1);
}

const root = new URL('..', import.meta.url).pathname;
const exists = (p) =>
  access(p).then(
    () => true,
    () => false,
  );
const toArray = (v) => (v == null ? [] : Array.isArray(v) ? v : [v]);
const text = (v) => (v == null ? '' : typeof v === 'object' ? String(v['#text'] ?? '') : String(v));
const escapeAttr = (s) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

const parser = new XMLParser({
  ignoreAttributes: true,
  parseTagValue: false,
  trimValues: false,
  isArray: (name) => ['item', 'wp:postmeta', 'wp:comment', 'category'].includes(name),
});
const items = parser.parse(await readFile(input, 'utf8')).rss.channel.item;

const meta = (item, key) =>
  text(toArray(item['wp:postmeta']).find((m) => text(m['wp:meta_key']) === key)?.['wp:meta_value']);
const local = (url) => url.replace(/^https?:\/\/(?:www\.)?blog\.sue-chi\.fr/, '');

// Attachments: file, size, caption and alt text, by id and by parent post.
const attachments = new Map();
const childrenOf = new Map();
for (const item of items) {
  if (text(item['wp:post_type']) !== 'attachment') continue;
  const id = Number(text(item['wp:post_id']));
  const metadata = meta(item, '_wp_attachment_metadata');
  const width = Number(metadata.match(/s:5:"width";(?:i:|s:\d+:")(\d+)/)?.[1]) || 0;
  const height = Number(metadata.match(/s:6:"height";(?:i:|s:\d+:")(\d+)/)?.[1]) || 0;
  const attachment = {
    id,
    url: local(text(item['wp:attachment_url'])),
    width,
    height,
    caption: text(item['excerpt:encoded']).trim(),
    alt: meta(item, '_wp_attachment_image_alt').trim(),
    title: text(item.title).trim(),
    order: Number(text(item['wp:menu_order'])) || 0,
  };
  attachments.set(id, attachment);
  const parent = Number(text(item['wp:post_parent']));
  if (!childrenOf.has(parent)) childrenOf.set(parent, []);
  childrenOf.get(parent).push(attachment);
}

const shortcodeAttrs = (s) => Object.fromEntries([...s.matchAll(/(\w+)="([^"]*)"/g)].map((m) => [m[1], m[2]]));

function gallery(attrs, postId) {
  let images = attrs.ids
    ? attrs.ids
        .split(',')
        .map((id) => attachments.get(Number(id.trim())))
        .filter(Boolean)
    : [...(childrenOf.get(postId) ?? [])].sort((a, b) => a.order - b.order || a.id - b.id);
  images = images.filter((a) => /\.(jpe?g|png|gif|webp)$/i.test(a.url));
  if (images.length === 0) return '';
  const tiles = images.map((a) => {
    const ratio = a.width && a.height ? a.width / a.height : 1.5;
    const caption = a.caption ? `<figcaption class="tiled-gallery-caption">${a.caption}</figcaption>` : '';
    return (
      `<figure class="tiled-gallery-item" style="flex-grow: ${ratio.toFixed(3)}; flex-basis: ${(ratio * 200).toFixed(0)}px">` +
      `<a href="${a.url}"><img src="${a.url}" alt="${escapeAttr(a.alt || a.caption.replace(/<[^>]+>/g, ''))}" ` +
      `width="${a.width || ''}" height="${a.height || ''}" loading="lazy" decoding="async" /></a>${caption}</figure>`
    );
  });
  return `<div class="tiled-gallery">${tiles.join('')}</div>`;
}

const SMILIES = {
  ':)': '🙂',
  ':-)': '🙂',
  ';)': '😉',
  ';-)': '😉',
  ':D': '😀',
  ':-D': '😀',
  ':(': '🙁',
  ':-(': '🙁',
  ':P': '😛',
  ':-P': '😛',
  ':o': '😮',
  ':-o': '😮',
  ':lol:': '😆',
  ':oops:': '😳',
  ':cry:': '😥',
  '8)': '😎',
  '8-)': '😎',
  ':?': '😕',
  ':|': '😐',
  ':x': '😡',
  ':mrgreen:': '😀',
  ':twisted:': '😈',
};
const smileyRe = new RegExp(
  `(^|\\s)(${Object.keys(SMILIES)
    .map((k) => k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
    .join('|')})(?=\\s|$)`,
  'g',
);

// A small subset of wptexturize, applied to text only, never inside tags.
function texturize(html) {
  let skip = 0;
  return html
    .split(/(<[^>]+>)/)
    .map((part) => {
      if (part.startsWith('<')) {
        if (/^<(pre|code|script|style)\b/i.test(part)) skip += 1;
        if (/^<\/(pre|code|script|style)>/i.test(part)) skip = Math.max(0, skip - 1);
        return part;
      }
      if (skip) return part;
      return part
        .replace(/([\p{L}\d])'(?=[\p{L}\d])/gu, '$1’')
        .replace(/\.\.\./g, '…')
        .replace(/ -- /g, ' — ')
        .replace(/ - /g, ' – ')
        .replace(smileyRe, (_m, before, code) => before + SMILIES[code]);
    })
    .join('');
}

const fileCache = new Map();
async function fileExists(path) {
  if (!fileCache.has(path)) fileCache.set(path, await exists(join(root, 'public', decodeURI(path))));
  return fileCache.get(path);
}

// Points images at a file that exists locally.
async function fixImages(html) {
  const paths = [...html.matchAll(/(?:src|href)="(\/wp-content\/uploads\/[^"]+)"/g)].map((m) => m[1]);
  const replacements = new Map();
  for (const path of new Set(paths)) {
    if (await fileExists(path)) continue;
    const original = path.replace(/-\d+x\d+(?=\.[a-z]+$)/i, '');
    if (original !== path && (await fileExists(original))) replacements.set(path, original);
  }
  return html.replace(/((?:src|href)=")(\/wp-content\/uploads\/[^"]+)"/g, (m, attr, path) =>
    replacements.has(path) ? `${attr}${replacements.get(path)}"` : m,
  );
}

// Post slug -> permalink, to repair internal links written with a wrong date.
const permalinkBySlug = new Map();
for (const item of items) {
  if (['post', 'page'].includes(text(item['wp:post_type'])) && text(item['wp:status']) === 'publish') {
    permalinkBySlug.set(text(item['wp:post_name']), local(text(item.link)));
  }
}

async function render(item) {
  const postId = Number(text(item['wp:post_id']));
  let body = text(item['content:encoded']).replace(/\r\n/g, '\n');
  body = body.replace(/https?:\/\/(?:www\.)?blog\.sue-chi\.fr(?=[/"'\s)])/g, (m, offset, all) =>
    all[offset + m.length] === '/' ? '' : '/',
  );
  body = body.replace(/<!--more(.*?)?-->/g, '').replace(/<!--nextpage-->/g, '');

  // Galleries become placeholders so that wpautop does not touch their markup.
  const blocks = [];
  body = body.replace(/\[gallery([^\]]*)\]/g, (_m, attrs) => {
    blocks.push(gallery(shortcodeAttrs(attrs), postId));
    return `\n\nGALLERYBLOCK${blocks.length - 1}\n\n`;
  });

  let html = texturize(autop(body.trim()));
  html = html.replace(/(?:<p>)?GALLERYBLOCK(\d+)(?:<\/p>)?/g, (_m, i) => blocks[Number(i)]);
  // Links to WordPress attachment pages (/2012/12/16/post/photo/) that wrap
  // a photo now open the photo itself: those pages do not exist any more.
  html = html.replace(
    /<a ([^>]*?)href="(\/\d{4}\/\d{2}\/\d{2}\/[^/"]+\/[^/"]+\/)"([^>]*)>(\s*<img[^>]*?src="([^"]+)")/g,
    (_m, before, _href, after, img, src) => `<a ${before}href="${src}"${after}>${img}`,
  );
  // Typos in old links that WordPress or the browser forgave.
  html = html.replace(/((?:src|href)="\/wp-content\/uploads\/[^"]*?)(?:%20)+(?:title=)?"/g, '$1"');
  html = html.replace(/\.JP%20G"/g, '.JPG"');
  html = html.replace(/href="(\/\d{4}\/\d{2}\/\d{2}\/[^/"#?]+)"/g, 'href="$1/"');
  html = html.replace(/href="\/\d{4}\/\d{2}\/\d{2}\/([^/"#?]+)\/"/g, (m, slug) =>
    permalinkBySlug.has(slug) ? `href="${permalinkBySlug.get(slug)}"` : m,
  );
  // WordPress matched tag URLs whatever their case.
  html = html.replace(/href="\/tag\/([^"]+)"/g, (_m, slug) => `href="/tag/${slug.toLowerCase()}"`);
  html = await fixImages(html);
  // Blank lines would end the HTML block for the Markdown parser.
  return html.replace(/\n{2,}/g, '\n');
}

let written = 0;
const missing = [];
for (const folder of ['posts', 'pages']) {
  const dir = join(root, 'src/content', folder);
  const files = new Map();
  for (const name of await readdir(dir)) {
    if (!name.endsWith('.md')) continue;
    const content = await readFile(join(dir, name), 'utf8');
    const id = Number(content.match(/^wordpressId:\s*(\d+)/m)?.[1]);
    if (id) files.set(id, { name, content });
  }
  for (const item of items) {
    const type = text(item['wp:post_type']);
    if (`${type}s` !== folder || text(item['wp:status']) !== 'publish') continue;
    if (Boolean(text(item['wp:post_password']).trim()) !== protectedOnly) continue;
    const id = Number(text(item['wp:post_id']));
    const file = files.get(id);
    if (!file) {
      missing.push(`${type} ${id} ${text(item.title)}`);
      continue;
    }
    const end = file.content.indexOf('\n---', 4);
    const frontMatter = file.content.slice(0, end + 4);
    await writeFile(join(dir, file.name), `${frontMatter}\n\n${await render(item)}\n`);
    written += 1;
  }
}
console.log(`Rebuilt ${written} posts and pages from the export`);
if (missing.length) console.log(`No content file for:\n  ${missing.join('\n  ')}`);
