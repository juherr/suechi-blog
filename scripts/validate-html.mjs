#!/usr/bin/env node
// Validates every HTML page of dist/ with html-validate (.htmlvalidate.mjs).
//
// The pages of the site itself must be valid. The bodies of the historical
// WordPress posts contain HTML errors that predate the migration (unclosed
// tags, <center>, images with a title but no alt text...). Rewriting them
// would change the archive, so they are listed, page by page and rule by
// rule, in tests/html-validate-known.json, and the check fails on anything
// new: an error on another page, another rule, or more errors than listed.
//
//   node scripts/validate-html.mjs            check
//   node scripts/validate-html.mjs --update   rewrite the list after fixing
//                                             errors; it refuses to add any
// The list was created once from the build of 2026-12-19, after the theme's
// own errors were fixed; it is meant to shrink, never to grow.
import { readFile, readdir, writeFile } from 'node:fs/promises';
import { join, relative } from 'node:path';
import { FileSystemConfigLoader, HtmlValidate } from 'html-validate';

const root = new URL('..', import.meta.url).pathname;
const dist = join(root, 'dist');
const knownFile = join(root, 'tests/html-validate-known.json');
// /feed/ holds the RSS feed (XML) under an .html name, for the old WordPress feed URL.
const NOT_HTML = new Set(['feed/index.html']);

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

const validator = new HtmlValidate(new FileSystemConfigLoader());
const found = {};
let pages = 0;
for (const file of (await htmlFiles(dist)).sort()) {
  const page = '/' + relative(dist, file);
  if (NOT_HTML.has(relative(dist, file))) continue;
  pages += 1;
  const report = await validator.validateString(await readFile(file, 'utf8'), file);
  for (const message of report.results.flatMap((r) => r.messages)) {
    const rules = (found[page] ??= {});
    rules[message.ruleId] = (rules[message.ruleId] ?? 0) + 1;
  }
}

const known = JSON.parse(await readFile(knownFile, 'utf8').catch(() => '{}'));
const problems = [];
const fixed = [];
for (const [page, rules] of Object.entries(found)) {
  for (const [rule, count] of Object.entries(rules)) {
    const allowed = known[page]?.[rule] ?? 0;
    if (count > allowed) problems.push(`${page}: ${rule} (${count} error(s), ${allowed} known)`);
  }
}
for (const [page, rules] of Object.entries(known)) {
  for (const [rule, count] of Object.entries(rules)) {
    if ((found[page]?.[rule] ?? 0) < count) fixed.push(`${page}: ${rule}`);
  }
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

const knownTotal = Object.values(known).reduce((n, rules) => n + Object.values(rules).reduce((a, b) => a + b, 0), 0);
if (problems.length) {
  console.error(
    `${problems.length} new HTML error(s) (run npx html-validate on the page for details):\n- ${problems.join('\n- ')}`,
  );
  process.exit(1);
}
if (fixed.length) {
  console.log(`Fewer errors than listed on ${fixed.length} page/rule(s): run with --update to shrink the list.`);
}
console.log(
  `OK: ${pages} pages valid, apart from ${knownTotal} known error(s) in the WordPress HTML of ${Object.keys(known).length} post(s) and page(s).`,
);
