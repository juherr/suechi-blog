// Fingerprints of text, to check that the password-protected posts are not
// published without writing their text down: a fingerprint is the start of
// the SHA-256 of a run of 8 normalized words. Shared by
// scripts/fingerprint-protected.mjs (run where the private posts are) and
// scripts/check-site.mjs (run on dist/), so both normalize the same way.
import { createHash } from 'node:crypto';
import { parseFragment, type DefaultTreeAdapterMap } from 'parse5';

/** Words in a run. Short enough to catch a copied sentence, long enough to be distinctive. */
export const RUN = 8;
/** Hex characters kept from each hash (64 bits): enough to avoid chance matches. */
const HEX = 16;

type Node = DefaultTreeAdapterMap['node'];

/**
 * Visible text of an HTML or Markdown fragment, parsed as a browser would
 * (parse5): text nodes only, outside <script>, <style> and <template>. This is
 * text extraction for fingerprints, never HTML sanitizing.
 */
export function htmlToText(html: string): string {
  const parts: string[] = [];
  const walk = (node: Node) => {
    if (node.nodeName === '#text' && 'value' in node) parts.push(node.value);
    if ('tagName' in node && ['script', 'style', 'template'].includes(node.tagName)) return;
    if ('childNodes' in node) node.childNodes.forEach(walk);
  };
  walk(parseFragment(html));
  return parts.join(' ');
}

/** Lower-case words, accents kept, punctuation dropped. */
export function words(text: string): string[] {
  return (
    text
      .normalize('NFKC')
      .toLowerCase()
      .match(/[\p{L}\p{N}]+/gu) ?? []
  );
}

const hash = (run: string[]) => createHash('sha256').update(run.join(' ')).digest('hex').slice(0, HEX);

/**
 * Fingerprints of every run of RUN words of `text`, or of one run in `every`
 * (any copied passage of RUN + every - 1 words still contains one of those).
 */
export function shingleHashes(text: string, every = 1): string[] {
  const list = words(text);
  const out: string[] = [];
  for (let i = 0; i + RUN <= list.length; i += every) out.push(hash(list.slice(i, i + RUN)));
  return out;
}
