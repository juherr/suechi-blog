import { describe, expect, it } from 'vitest';
import { labelImageLinks } from '../../src/lib/entry-html';

describe('labelImageLinks', () => {
  it('names a link to an image file that holds only an image without alt text', () => {
    expect(labelImageLinks('<a href="/wp-content/uploads/a.JPG"><img src="/t.jpg" alt="" /></a>')).toBe(
      '<a aria-label="Agrandir la photo" href="/wp-content/uploads/a.JPG"><img src="/t.jpg" alt="" /></a>',
    );
  });

  it("prefers the link's own title, and treats a blank alt as missing", () => {
    expect(
      labelImageLinks('<a title="Egypte : J6, Louxor" href="/2011/07/29/x/"><img alt="   " src="/t.jpg"></a>'),
    ).toBe(
      '<a aria-label="Egypte : J6, Louxor" title="Egypte : J6, Louxor" href="/2011/07/29/x/"><img alt="   " src="/t.jpg"></a>',
    );
  });

  it('leaves links that already have a name', () => {
    const named = [
      '<a href="/a.jpg"><img src="/a.jpg" alt="Le Rhin" /></a>',
      '<a href="/a.jpg" aria-label="Photo"><img src="/a.jpg" alt="" /></a>',
      '<a href="/a.jpg">Voir <img src="/a.jpg" alt="" /></a>',
    ];
    for (const html of named) expect(labelImageLinks(html)).toBe(html);
  });

  it('does not guess a name for an untitled link to a page', () => {
    const html = '<a href="/2011/07/29/x/"><img src="/t.jpg" alt="" /></a>';
    expect(labelImageLinks(html)).toBe(html);
  });

  it('escapes quotes of the title', () => {
    expect(labelImageLinks('<a title="Le &quot;Gros&quot;" href="/x/"><img alt=""></a>')).toContain(
      'aria-label="Le &quot;Gros&quot;"',
    );
  });
});
