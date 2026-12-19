import { describe, expect, it } from 'vitest';
import { authorLink, commentDate, commentHtml, threaded, type WpComment } from '../../src/lib/comments';

const comment = (id: number, parent: number | null = null): WpComment => ({
  id,
  parent,
  author: `Author ${id}`,
  authorUrl: null,
  avatar: null,
  isOwner: false,
  date: '2013-04-14T20:34:00Z',
  localDate: '2013-04-14T21:34:00',
  content: `Comment ${id}`,
});

describe('commentHtml', () => {
  it('escapes markup that WordPress did not allow in comments', () => {
    expect(commentHtml('<script>alert(1)</script> <img src=x onerror=alert(1)>')).toBe(
      '<p>&lt;script&gt;alert(1)&lt;/script&gt; &lt;img src=x onerror=alert(1)&gt;</p>',
    );
  });

  it('keeps the simple tags WordPress allowed', () => {
    expect(commentHtml('<strong>gras</strong> et <em>italique</em>')).toBe(
      '<p><strong>gras</strong> et <em>italique</em></p>',
    );
  });

  it('keeps http(s) links only, marked as user content', () => {
    expect(commentHtml('<a href="https://example.org/">site</a>')).toBe(
      '<p><a href="https://example.org/" rel="nofollow ugc external">site</a></p>',
    );
    expect(commentHtml('<a href="javascript:alert(1)">x</a>')).toBe(
      '<p>&lt;a href=&quot;javascript:alert(1)&quot;&gt;x&lt;/a&gt;</p>',
    );
  });

  it('does not let an attribute break out of the link', () => {
    const html = commentHtml('<a href="https://example.org/" onclick="alert(1)">x</a>');
    expect(html).not.toContain('onclick=');
    expect(html).toContain('href="https://example.org/"');
  });

  it('keeps existing entities and escapes bare ampersands', () => {
    expect(commentHtml('Tom &amp; Jerry & co &eacute;')).toBe('<p>Tom &amp; Jerry &amp; co &eacute;</p>');
  });

  it('makes paragraphs and line breaks like wpautop', () => {
    expect(commentHtml('ligne 1\nligne 2\n\nparagraphe 2')).toBe('<p>ligne 1<br>\nligne 2</p>\n<p>paragraphe 2</p>');
    expect(commentHtml('a\r\n\r\nb')).toBe('<p>a</p>\n<p>b</p>');
  });

  it('converts WordPress smilies only when they stand alone', () => {
    expect(commentHtml('Merci :) à bientôt ;-)')).toBe('<p>Merci 🙂 à bientôt 😉</p>');
    expect(commentHtml('http://exemple:)')).toBe('<p>http://exemple:)</p>');
  });
});

describe('threaded', () => {
  it('nests replies under their parent and keeps the order', () => {
    const tree = threaded([comment(1), comment(2, 1), comment(3), comment(4, 2)]);
    expect(tree.map((c) => c.id)).toEqual([1, 3]);
    expect(tree[0]?.children.map((c) => c.id)).toEqual([2]);
    expect(tree[0]?.children[0]?.children.map((c) => c.id)).toEqual([4]);
  });

  it('shows a reply whose parent is missing at the top level', () => {
    expect(threaded([comment(5, 99)]).map((c) => c.id)).toEqual([5]);
  });
});

describe('commentDate', () => {
  it('formats the blog local time like WordPress in French', () => {
    expect(commentDate('2013-04-14T21:34:00')).toBe('14 avril 2013 à 21 h 34 min');
    expect(commentDate('2009-01-03T08:05:00')).toBe('3 janvier 2009 à 8 h 05 min');
  });

  it('returns unexpected values as they are', () => {
    expect(commentDate('hier')).toBe('hier');
  });
});

describe('authorLink', () => {
  it('drops the bare http:// that WordPress did not link', () => {
    expect(authorLink('http://')).toBeNull();
    expect(authorLink('https://')).toBeNull();
    expect(authorLink(null)).toBeNull();
    expect(authorLink('http://www.sue-chi.fr')).toBe('http://www.sue-chi.fr');
  });
});
