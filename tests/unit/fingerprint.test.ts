import { describe, expect, it } from 'vitest';
import {
  fingerprintKey,
  htmlToText,
  keyWitness,
  keyedHash,
  RUN,
  shingleHashes,
  words,
} from '../../scripts/lib/fingerprint';

const KEY = 'test-key-that-is-at-least-32-characters';

describe('fingerprint', () => {
  it('reads the visible text of HTML as a browser does, invalid references included', () => {
    const text = htmlToText('<p>Caf&eacute; <b>cr&#232;me</b>&nbsp;&amp; th&#xE9;</p><script>x()</script>');
    expect(text).toContain('crème');
    expect(text).toContain('& thé');
    expect(text).not.toContain('x()');
    // Out-of-range, surrogate and null references become U+FFFD, as in a browser, without throwing.
    expect(htmlToText('&#1114112; &#xD800; &#0;')).toBe('\uFFFD \uFFFD \uFFFD');
    expect(htmlToText('<p>a</p><script>b</script >c')).not.toContain('b');
  });

  it('normalizes words: case and punctuation do not matter', () => {
    expect(words('Le Chat, « noir » !')).toEqual(['le', 'chat', 'noir']);
    const a = shingleHashes('Un deux trois quatre cinq six sept huit', KEY);
    const b = shingleHashes(htmlToText('<p>un, DEUX trois</p> quatre cinq six sept huit.'), KEY);
    expect(a).toHaveLength(1);
    expect(b).toEqual(a);
  });

  it('catches a copied passage even when only one run in four is kept', () => {
    const text = Array.from({ length: 40 }, (_, i) => `mot${i}`).join(' ');
    const kept = new Set(shingleHashes(text, KEY, 4));
    const copy = Array.from({ length: RUN + 3 }, (_, i) => `mot${i + 13}`).join(' ');
    expect(shingleHashes(copy, KEY).some((h) => kept.has(h))).toBe(true);
    expect(shingleHashes('une autre phrase sans aucun rapport avec le texte', KEY).some((h) => kept.has(h))).toBe(
      false,
    );
  });

  it('depends on the secret key: without it, a guessed sentence cannot be tested', () => {
    const sentence = 'un deux trois quatre cinq six sept huit';
    const [withKey] = shingleHashes(sentence, KEY);
    expect(shingleHashes(sentence, `${KEY}-other`)).not.toContain(withKey);
    expect(withKey).toBe(keyedHash(KEY, sentence).slice(0, 16));
    expect(keyedHash(KEY, '/2012/01/01/x/')).toMatch(/^[0-9a-f]{64}$/);
  });

  it('tells the key that made a file from any other key', () => {
    expect(keyWitness(KEY)).toMatch(/^[0-9a-f]{64}$/);
    expect(keyWitness(KEY)).toBe(keyWitness(KEY));
    expect(keyWitness(KEY)).not.toBe(keyWitness(KEY.replace(/.$/, 'x')));
  });

  it('reads the key from the environment, and refuses a short one', () => {
    expect(fingerprintKey({})).toBeUndefined();
    expect(fingerprintKey({ PROTECTED_FINGERPRINT_KEY: ` ${KEY} ` })).toBe(KEY);
    expect(() => fingerprintKey({ PROTECTED_FINGERPRINT_KEY: 'short' })).toThrow(/32 characters/);
  });
});
