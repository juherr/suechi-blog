// Fingerprints of text, to check that the password-protected posts are not
// published without writing their text down: a fingerprint is the start of
// the SHA-256 of a run of 8 normalized words. Shared by
// scripts/fingerprint-protected.mjs (run where the private posts are) and
// scripts/check-site.mjs (run on dist/), so both normalize the same way.
import { createHash } from 'node:crypto';

/** Words in a run. Short enough to catch a copied sentence, long enough to be distinctive. */
export const RUN = 8;
/** Hex characters kept from each hash (64 bits): enough to avoid chance matches. */
const HEX = 16;

const NAMED: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };

const codePoint = (n: number, raw: string) =>
  Number.isInteger(n) && n > 0 && n <= 0x10ffff && (n < 0xd800 || n > 0xdfff) ? String.fromCodePoint(n) : raw;

/** Visible text of an HTML or Markdown fragment. Unknown or invalid entities are kept as they are. */
export function htmlToText(html: string): string {
  return html
    .replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]*>/g, ' ')
    .replace(/&#(\d+);/g, (raw, n: string) => codePoint(Number(n), raw))
    .replace(/&#x([\da-f]+);/gi, (raw, n: string) => codePoint(parseInt(n, 16), raw))
    .replace(/&([a-z]+);/gi, (raw, name: string) => NAMED[name.toLowerCase()] ?? raw);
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
