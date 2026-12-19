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

  it('keeps date and author archives, search, 404 and the feed copy out', () => {
    for (const path of ['/2013/', '/2013/04/', '/2013/04/05/', '/2013/page/2/', '/2013/04/05/page/2/']) {
      expect(isIndexable(path), path).toBe(false);
    }
    for (const path of ['/author/sue/', '/author/sue/page/4/', '/search/', '/404.html', '/feed/']) {
      expect(isIndexable(path), path).toBe(false);
    }
  });

  it('asks for noindex on every page of a preview build', () => {
    expect(robotsMeta('/', 'preproduction')).toBe('noindex');
    expect(robotsMeta('/', 'production')).toBeUndefined();
    expect(robotsMeta('/2013/', 'production')).toBe('noindex, follow');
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
