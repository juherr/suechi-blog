import { describe, expect, it } from 'vitest';
import { htmlToText, RUN, shingleHashes, words } from '../../scripts/lib/fingerprint';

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
    const a = shingleHashes('Un deux trois quatre cinq six sept huit');
    const b = shingleHashes(htmlToText('<p>un, DEUX trois</p> quatre cinq six sept huit.'));
    expect(a).toHaveLength(1);
    expect(b).toEqual(a);
  });

  it('catches a copied passage even when only one run in four is kept', () => {
    const text = Array.from({ length: 40 }, (_, i) => `mot${i}`).join(' ');
    const kept = new Set(shingleHashes(text, 4));
    const copy = Array.from({ length: RUN + 3 }, (_, i) => `mot${i + 13}`).join(' ');
    expect(shingleHashes(copy).some((h) => kept.has(h))).toBe(true);
    expect(shingleHashes('une autre phrase sans aucun rapport avec le texte').some((h) => kept.has(h))).toBe(false);
  });
});
