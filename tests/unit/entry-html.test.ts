import { describe, expect, it } from 'vitest';
import { labelImageLinks, secureEmbeds } from '../../src/lib/entry-html';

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

  // Fragments copied from src/content, the HTML that WordPress exported.
  describe('real post HTML', () => {
    it('names a photo link whose image sits in a <span> (rajasthan-jaipur-10-avril-2010)', () => {
      const html =
        '<p style="text-align: justify;"><span style="color: #c0c0c0;"><a href="/wp-content/uploads/2010/10/IMG_5532_jaipur.jpg" rel="lightbox[jaipurtapis3]"><span style="color: #c0c0c0;"><img class="aligncenter size-medium wp-image-1152" title="Les tapis" alt="" src="/wp-content/uploads/2010/10/IMG_5532_jaipur.jpg" width="300" height="200" /></span></a></span></p>';
      expect(labelImageLinks(html)).toBe(
        html.replace(
          '<a href="/wp-content/uploads/2010/10/IMG_5532',
          '<a aria-label="Agrandir la photo" href="/wp-content/uploads/2010/10/IMG_5532',
        ),
      );
    });

    it('leaves an image link with a real alt text (les-voyages)', () => {
      const html =
        '<a href="/tag/kenya/"><img class="aligncenter size-full wp-image-5227" alt="Kenya" src="/wp-content/uploads/2011/12/kenya2.jpg" width="533" height="300" /></a>';
      expect(labelImageLinks(html)).toBe(html);
    });
  });

  describe('irregular HTML', () => {
    it('reads single-quoted and unquoted attributes', () => {
      expect(labelImageLinks("<a href='/a.jpg'><img src=/t.jpg></a>")).toBe(
        '<a aria-label="Agrandir la photo" href=\'/a.jpg\'><img src=/t.jpg></a>',
      );
      expect(labelImageLinks("<a title='Le &quot;Gros&quot; chat' href=/x/><img src=/t.jpg></a>")).toBe(
        '<a aria-label="Le &quot;Gros&quot; chat" title=\'Le &quot;Gros&quot; chat\' href=/x/><img src=/t.jpg></a>',
      );
    });

    it('is not fooled by ">" inside an attribute or by upper-case tags', () => {
      expect(labelImageLinks('<A HREF="/a.jpg" data-x="a>b"><IMG SRC="/t.jpg"></A>')).toBe(
        '<A aria-label="Agrandir la photo" HREF="/a.jpg" data-x="a>b"><IMG SRC="/t.jpg"></A>',
      );
    });

    it('keeps entities of the title as written', () => {
      expect(
        labelImageLinks('<a title="L&#8217;&eacute;t&eacute; &amp; la mer" href="/x/"><img alt=""></a>'),
      ).toContain('aria-label="L&#8217;&eacute;t&eacute; &amp; la mer"');
    });

    it('leaves links with text, with two images or with other content', () => {
      const html = [
        '<a href="/a.jpg"><img src="/a.jpg"> Voir la photo</a>',
        '<a href="/a.jpg"><img src="/a.jpg"><img src="/b.jpg"></a>',
        '<a href="/a.jpg"><svg aria-hidden="true"></svg><img src="/a.jpg"></a>',
      ];
      for (const h of html) expect(labelImageLinks(h)).toBe(h);
    });

    it('handles several links and unclosed markup around them', () => {
      expect(labelImageLinks('<p><a href="/a.jpg"><img src="/a"></a><p><a href="/b.png">\n<img src="/b"></a>')).toBe(
        '<p><a aria-label="Agrandir la photo" href="/a.jpg"><img src="/a"></a><p><a aria-label="Agrandir la photo" href="/b.png">\n<img src="/b"></a>',
      );
    });
  });
});

describe('secureEmbeds', () => {
  it('loads YouTube and Deezer players over HTTPS, lazily, with a title', () => {
    expect(secureEmbeds('<iframe src="http://www.youtube.com/embed/_OnM2v8fWzo" width="560" height="315">')).toBe(
      '<iframe loading="lazy" title="Vidéo YouTube" src="https://www.youtube-nocookie.com/embed/_OnM2v8fWzo" width="560" height="315">',
    );
    expect(secureEmbeds('<iframe src="http://www.deezer.com/fr/plugins/player?a=1&amp;b=2" height="308">')).toBe(
      '<iframe loading="lazy" title="Lecteur Deezer" src="https://www.deezer.com/fr/plugins/player?a=1&amp;b=2" height="308">',
    );
  });

  it('keeps an existing title and leaves other frames alone', () => {
    expect(secureEmbeds('<iframe title="Ma playlist" src="https://www.deezer.com/x">')).toBe(
      '<iframe loading="lazy" title="Ma playlist" src="https://www.deezer.com/x">',
    );
    const watch = '<iframe title="Vidéo" loading="lazy" src="https://www.youtube.com/watch?v=x">';
    expect(secureEmbeds(watch)).toBe(watch);
    const other = '<iframe src="http://example.com/x">';
    expect(secureEmbeds(other)).toBe(other);
  });
});
