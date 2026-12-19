#!/usr/bin/env node
// Validates every HTML page of dist/ with html-validate (.htmlvalidate.mjs).
//
// The pages of the site itself must be valid: any error in the HTML of the
// theme (everything outside a post body or a comment body) fails the check,
// with no tolerance, unless it is the cascade of a broken post body (below).
//
// The bodies of the historical WordPress posts and comments (the HTML in
// <div class="entry-content"> and <div class="comment-content">) contain
// errors that predate the migration (unclosed tags, <center>, images with a
// title but no alt text...). Rewriting them would change the archive, so
// each finding is listed in tests/html-validate-known.json under its page,
// as a fingerprint:
//
//   rule | message | the start tag the error points at, as written
//
// The fingerprint names the finding itself, not a count or a position: it
// stays the same when other paragraphs of the post change, and a fixed error
// cannot be replaced by a new error of the same rule on the same page
// without failing the check. Identical fingerprints on one page (the same
// tag repeated) are counted.
//
//   node scripts/validate-html.mjs            check
//   node scripts/validate-html.mjs --update   rewrite the list after fixing
//                                             errors; it refuses to add any
// The list was created from the build of 2026-12-19, after the theme's own
// errors were fixed; it is meant to shrink, never to grow.
import { readFile, readdir, writeFile } from 'node:fs/promises';
import { join, relative } from 'node:path';
import { FileSystemConfigLoader, HtmlValidate } from 'html-validate';
import { parse } from 'parse5';

const root = new URL('..', import.meta.url).pathname;
const dist = join(root, 'dist');
const knownFile = join(root, 'tests/html-validate-known.json');
// /feed/ holds the RSS feed (XML) under an .html name, for the old WordPress feed URL.
const NOT_HTML = new Set(['feed/index.html']);
// Containers of HTML imported from WordPress.
const CORPUS = new Set(['entry-content', 'comment-content']);

const walk = async (dir) =>
  (await readdir(dir, { withFileTypes: true })).flatMap((e) =>
    e.isDirectory() ? [] : e.name.endsWith('.html') ? [join(dir, e.name)] : [],
  );
async function htmlFiles(dir) {
  const out = await walk(dir);
  for (const e of await readdir(dir, { withFileTypes: true })) {
    if (e.isDirectory()) out.push(...(await htmlFiles(join(dir, e.name))));
  }
  return out;
}

/** Source ranges [start, end) of the corpus containers of a page. */
function corpusRanges(html) {
  const ranges = [];
  const visit = (node) => {
    const classes = node.attrs?.find((a) => a.name === 'class')?.value.split(/\s+/) ?? [];
    const loc = node.sourceCodeLocation;
    if (node.tagName === 'div' && loc && classes.some((c) => CORPUS.has(c))) {
      ranges.push([loc.startTag?.endOffset ?? loc.startOffset, loc.endTag?.startOffset ?? loc.endOffset]);
      return;
    }
    for (const child of node.childNodes ?? []) visit(child);
  };
  visit(parse(html, { sourceCodeLocationInfo: true }));
  return ranges;
}

/** The start tag that contains the source offset, whitespace collapsed. */
function tagAt(html, offset) {
  const open = html.lastIndexOf('<', offset);
  const close = html.indexOf('>', offset);
  const tag = open === -1 || close === -1 ? html.slice(offset, offset + 80) : html.slice(open, close + 1);
  return tag.replace(/\s+/g, ' ').slice(0, 300);
}

const validator = new HtmlValidate(new FileSystemConfigLoader());
const found = {};
const themeErrors = [];
let pages = 0;
for (const file of (await htmlFiles(dist)).sort()) {
  const page = '/' + relative(dist, file);
  if (NOT_HTML.has(relative(dist, file))) continue;
  pages += 1;
  const html = await readFile(file, 'utf8');
  const report = await validator.validateString(html, file);
  const messages = report.results.flatMap((r) => r.messages);
  if (!messages.length) continue;
  const ranges = corpusRanges(html);
  const inCorpus = (m) => ranges.some(([start, end]) => m.offset >= start && m.offset < end);
  // A post body that leaves an element open (an unclosed <a>...) makes the
  // rest of the page invalid too. Those errors are listed with the post's,
  // marked as a cascade, on pages whose body has errors of its own; on any
  // other page an error outside the bodies belongs to the theme.
  const cascade = messages.some(inCorpus);
  for (const m of messages) {
    const own = inCorpus(m);
    if (!own && !cascade) {
      themeErrors.push(`${page}:${m.line}:${m.column} ${m.ruleId} ${m.message} (${m.selector ?? ''})`);
      continue;
    }
    const key = `${own ? '' : 'cascade | '}${m.ruleId} | ${m.message} | ${tagAt(html, m.offset)}`;
    const entries = (found[page] ??= {});
    entries[key] = (entries[key] ?? 0) + 1;
  }
}

const known = JSON.parse(await readFile(knownFile, 'utf8').catch(() => '{}'));
const problems = [];
const fixed = [];
for (const [page, entries] of Object.entries(found)) {
  for (const [key, count] of Object.entries(entries)) {
    const allowed = known[page]?.[key] ?? 0;
    if (count > allowed) problems.push(`${page}: ${key} (${count} found, ${allowed} known)`);
  }
}
for (const [page, entries] of Object.entries(known)) {
  for (const [key, count] of Object.entries(entries)) {
    if ((found[page]?.[key] ?? 0) < count) fixed.push(`${page}: ${key}`);
  }
}

if (themeErrors.length) {
  console.error(`${themeErrors.length} HTML error(s) in the theme, which allows none:\n- ${themeErrors.join('\n- ')}`);
  process.exit(1);
}

if (process.argv.includes('--update')) {
  if (problems.length) {
    console.error(`Refusing to add new HTML errors to the known list:\n- ${problems.join('\n- ')}`);
    process.exit(1);
  }
  await writeFile(knownFile, JSON.stringify(found, null, 1) + '\n');
  console.log(`Known list updated: ${fixed.length} entr(y/ies) fixed and removed.`);
  process.exit(0);
}

const total = (list) =>
  Object.values(list).reduce((n, entries) => n + Object.values(entries).reduce((a, b) => a + b, 0), 0);
if (problems.length) {
  console.error(`${problems.length} new HTML error(s) in post or comment bodies:\n- ${problems.join('\n- ')}`);
  process.exit(1);
}
if (fixed.length) {
  console.log(`${fixed.length} known error(s) no longer found: run with --update to shrink the list.`);
}
console.log(
  `OK: ${pages} pages, no error in the theme; ${total(found)} known error(s) in the WordPress HTML of ${Object.keys(found).length} post(s) and page(s) (${total(known)} listed).`,
);
