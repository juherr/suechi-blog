// Fingerprints of text and paths, to check that the password-protected posts
// are not published without writing them down: a fingerprint is the start of
// the HMAC-SHA256 of a run of 8 normalized words, or the whole HMAC of a path.
// The key is secret (PROTECTED_FINGERPRINT_KEY, on Julien's computer and in
// the repository secrets): without it, nobody can test a guessed sentence or
// title against the public file. Shared by scripts/fingerprint-protected.mjs
// (run where the private posts are) and scripts/check-site.mjs (run on dist/),
// so both normalize and hash the same way.
import { createHmac } from 'node:crypto';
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

/** Name of the environment variable that holds the key. */
export const KEY_VARIABLE = 'PROTECTED_FINGERPRINT_KEY';

/**
 * The secret key from the environment, or undefined when it is not set
 * (local runs without it, Dependabot pull requests). At least 32 characters.
 */
export function fingerprintKey(env: Record<string, string | undefined> = process.env): string | undefined {
  const key = env[KEY_VARIABLE]?.trim();
  if (!key) return undefined;
  if (key.length < 32) throw new Error(`${KEY_VARIABLE} must be at least 32 characters long`);
  return key;
}

/** HMAC-SHA256 of `text` with the secret key, in hex. */
export const keyedHash = (key: string, text: string) => createHmac('sha256', key).update(text).digest('hex');

/** Fixed text whose HMAC, stored in the file, proves that the key is the one that made it. */
const KEY_CHECK_TEXT = 'suechi-blog protected fingerprints key check';

/** Key check value: the HMAC of a fixed text, safe to publish. */
export const keyWitness = (key: string) => keyedHash(key, KEY_CHECK_TEXT);

/**
 * Fingerprints of every run of RUN words of `text`, or of one run in `every`
 * (any copied passage of RUN + every - 1 words still contains one of those).
 */
export function shingleHashes(text: string, key: string, every = 1): string[] {
  const list = words(text);
  const out: string[] = [];
  for (let i = 0; i + RUN <= list.length; i += every)
    out.push(keyedHash(key, list.slice(i, i + RUN).join(' ')).slice(0, HEX));
  return out;
}
