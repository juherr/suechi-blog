import { describe, expect, it } from 'vitest';
import {
  entryDescription,
  isIndexable,
  plainText,
  robotsMeta,
  robotsTxt,
  shorten,
  siteEnv,
  uniqueTitles,
} from '../../src/lib/seo';

describe('siteEnv', () => {
  it('is preproduction unless production is asked for', () => {
    expect(siteEnv(undefined)).toBe('preproduction');
    expect(siteEnv('')).toBe('preproduction');
    expect(siteEnv('preproduction')).toBe('preproduction');
    expect(siteEnv('production')).toBe('production');
  });

  it('rejects a misspelt value instead of guessing', () => {
    expect(() => siteEnv('prod')).toThrow(/SITE_ENV/);
  });
});

describe('indexing policy', () => {
  it('indexes posts, pages, home pages, categories, tags and the photo projects', () => {
    for (const path of [
      '/',
      '/page/3/',
      '/2013/04/05/australia-2012/',
      '/les-voyages/',
      '/category/derriere-lobjectif/',
      '/category/derriere-lobjectif/page/2/',
      '/tag/kenya/',
      '/projet-photo/2013/',
    ]) {
      expect(isIndexable(path), path).toBe(true);
    }
  });

  it('keeps date archives, the author archive and every tag indexed, as on WordPress', () => {
    for (const path of [
      '/2013/',
      '/2013/04/',
      '/2013/04/05/',
      '/2013/page/2/',
      '/author/sue/',
      '/author/sue/page/4/',
    ]) {
      expect(isIndexable(path), path).toBe(true);
    }
  });

  it('keeps the search page, the 404 page and the feed copy out', () => {
    for (const path of ['/search/', '/404.html', '/feed/']) {
      expect(isIndexable(path), path).toBe(false);
    }
  });

  it('asks for noindex on every page of a preview build', () => {
    expect(robotsMeta('/', 'preproduction')).toBe('noindex');
    expect(robotsMeta('/', 'production')).toBeUndefined();
    expect(robotsMeta('/2013/', 'production')).toBeUndefined();
    expect(robotsMeta('/search/', 'production')).toBe('noindex, follow');
  });

  it('announces the sitemap in robots.txt in production only', () => {
    const sitemap = 'https://blog.sue-chi.fr/sitemap-index.xml';
    expect(robotsTxt('production', sitemap)).toBe(`User-agent: *\nAllow: /\n\nSitemap: ${sitemap}\n`);
    expect(robotsTxt('preproduction', sitemap)).toBe('User-agent: *\nAllow: /\n');
  });
});

describe('descriptions', () => {
  it('reads the text of WordPress HTML', () => {
    expect(plainText('<p>L&rsquo;apr&egrave;s-midi,&nbsp;jour&#160;1 &#8230;</p>\n<p>Fin</p>')).toBe(
      'L’après-midi, jour 1 … Fin',
    );
  });

  it('decodes French named entities, case-sensitively', () => {
    expect(plainText('&Eacute;t&eacute; &agrave; l&rsquo;&icirc;le, c&oelig;ur, No&euml;l, 20&deg;, 5&euro;')).toBe(
      'Été à l’île, cœur, Noël, 20°, 5€',
    );
    expect(plainText('&Agrave; &Ccedil;a &OElig;uvre &AMP; &Nbsp;')).toBe('À Ça Œuvre & &Nbsp;');
    expect(plainText('co&shy;pain &unknown;')).toBe('copain &unknown;');
  });

  it('keeps malformed numeric references instead of crashing', () => {
    expect(plainText('a&#x110000;b')).toBe('a&#x110000;b');
    expect(plainText('a&#1114112;b')).toBe('a&#1114112;b');
    expect(plainText('a&#xD800;b &#55357;')).toBe('a&#xD800;b &#55357;');
    expect(plainText('a&#0;b &#x0;')).toBe('a&#0;b &#x0;');
    expect(plainText('&#99999999999999999999;')).toBe('&#99999999999999999999;');
    expect(plainText('&#x1F600; &#128512;')).toBe('😀 😀');
  });

  it('cuts long texts at a word', () => {
    const text = 'mot '.repeat(60).trim();
    const short = shorten(text, 30);
    expect(short).toBe('mot mot mot mot mot mot mot…');
    expect(short.length).toBeLessThanOrEqual(30);
  });

  it('uses the excerpt, then the text, then a factual sentence', () => {
    expect(entryDescription({ excerpt: 'Résumé', html: '<p>Texte</p>', fallback: 'x' })).toBe('Résumé');
    expect(entryDescription({ html: '<p>Texte</p>', fallback: 'x' })).toBe('Texte');
    expect(entryDescription({ html: '<p><img src="/a.jpg" alt=""></p>', fallback: 'x' })).toBe('x');
  });
});

describe('uniqueTitles', () => {
  it('lets a post keep its title and qualifies the archive of the same name', () => {
    const items = [
      { title: 'Douceur', qualifier: '12 mars 2012', rank: 0 },
      { title: 'Douceur', qualifier: 'étiquette', rank: 1 },
      { title: 'Miam !', qualifier: '1 mai 2010', rank: 0 },
      { title: 'Miam !', qualifier: '2 juin 2011', rank: 0 },
      { title: 'Seul', qualifier: 'x', rank: 0 },
    ];
    expect(
      uniqueTitles(
        items,
        (i) => i.title,
        (i) => i.qualifier,
        (i) => i.rank,
      ),
    ).toEqual(['Douceur', 'Douceur (étiquette)', 'Miam ! (1 mai 2010)', 'Miam ! (2 juin 2011)', 'Seul']);
  });
});

describe('uniqueTitles collisions', () => {
  const run = (items: { title: string; qualifier: string; rank: number; id: string }[]) =>
    uniqueTitles(
      items,
      (i) => i.title,
      (i) => i.qualifier,
      (i) => i.rank,
      (i) => i.id,
    );

  it('adds the slug to two posts of the same title on the same day', () => {
    expect(
      run([
        { title: 'Bleu', qualifier: '1 mai 2010', rank: 0, id: '/2010/05/01/bleu/' },
        { title: 'Bleu', qualifier: '1 mai 2010', rank: 0, id: '/2010/05/01/bleu-2/' },
      ]),
    ).toEqual(['Bleu (1 mai 2010, /2010/05/01/bleu/)', 'Bleu (1 mai 2010, /2010/05/01/bleu-2/)']);
  });

  it('never gives a generated title that another page already has', () => {
    expect(
      run([
        { title: 'Kenya', qualifier: '2 juin 2011', rank: 0, id: '/2011/06/02/kenya/' },
        { title: 'Kenya', qualifier: 'étiquette', rank: 1, id: '/tag/kenya/' },
        { title: 'Kenya (étiquette)', qualifier: '3 juin 2011', rank: 0, id: '/2011/06/03/kenya-etiquette/' },
      ]),
    ).toEqual(['Kenya', 'Kenya (étiquette, /tag/kenya/)', 'Kenya (étiquette)']);
  });

  it('fails rather than return duplicates when the ids are not unique', () => {
    expect(() =>
      run([
        { title: 'A', qualifier: 'q', rank: 0, id: 'same' },
        { title: 'A', qualifier: 'q', rank: 0, id: 'same' },
      ]),
    ).toThrow(/still shared/);
  });
});
