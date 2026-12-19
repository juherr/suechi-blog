import { describe, expect, it } from 'vitest';
import { needsIds, notFoundTarget, queryTarget } from '../../src/lib/legacy';

describe('queryTarget', () => {
  const ids = { '4676': '/2013/04/11/australia-9-avril-2012-blue-mountains/', '2': '/les-voyages/' };

  it('sends ?s= to the search page, encoded', () => {
    expect(queryTarget('?s=chat noir')).toBe('/search/?q=chat%20noir');
    expect(queryTarget('?s=')).toBe('/search/?q=');
  });

  it('sends ?p= and ?page_id= to the permalink of that WordPress id', () => {
    expect(needsIds('?p=4676')).toBe(true);
    expect(queryTarget('?p=4676', ids)).toBe(ids['4676']);
    expect(queryTarget('?page_id=2', ids)).toBe('/les-voyages/');
    expect(queryTarget('?p=999999', ids)).toBeNull();
  });

  it('handles the other WordPress query links', () => {
    expect(needsIds('?feed=rss2')).toBe(false);
    expect(queryTarget('?feed=rss2')).toBe('/feed/');
    expect(queryTarget('?cat=6')).toBe('/category/les-voyages/');
    expect(queryTarget('?cat=42')).toBeNull();
    expect(queryTarget('?tag=macro')).toBe('/tag/macro/');
    expect(queryTarget('?tag=<script>')).toBeNull();
    expect(queryTarget('?m=2012')).toBe('/2012/');
    expect(queryTarget('?m=201205')).toBe('/2012/05/');
    expect(queryTarget('?m=20120513')).toBe('/2012/05/13/');
  });

  it('ignores unknown parameters', () => {
    expect(queryTarget('?utm_source=x')).toBeNull();
    expect(queryTarget('')).toBeNull();
  });
});

describe('notFoundTarget', () => {
  it('sends comment pages to the post', () => {
    expect(notFoundTarget('/2013/04/14/printemps/comment-page-1/')).toBe('/2013/04/14/printemps/');
    expect(notFoundTarget('/2013/04/14/printemps/comment-page-2')).toBe('/2013/04/14/printemps/');
  });

  it('sends pages past the end of an archive to the archive', () => {
    expect(notFoundTarget('/page/21/')).toBe('/');
    expect(notFoundTarget('/author/sue/page/22/')).toBe('/author/sue/');
    expect(notFoundTarget('/category/citations-recits/page/8/')).toBe('/category/citations-recits/');
  });

  it('drops trackback, AMP and embed suffixes', () => {
    expect(notFoundTarget('/2013/04/14/printemps/trackback/')).toBe('/2013/04/14/printemps/');
    expect(notFoundTarget('/2013/04/14/printemps/amp/')).toBe('/2013/04/14/printemps/');
    expect(notFoundTarget('/2013/04/14/printemps/embed/')).toBe('/2013/04/14/printemps/');
  });

  it('leaves other missing pages on the 404 page', () => {
    expect(notFoundTarget('/n-existe-pas/')).toBeNull();
    expect(notFoundTarget('/2013/04/14/printemps/feed/')).toBeNull();
    expect(notFoundTarget('/')).toBeNull();
    expect(notFoundTarget('/currylotte/')).toBeNull();
  });
});
