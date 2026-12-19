import { describe, expect, it } from 'vitest';
import {
  dateParts,
  longDate,
  monthYear,
  paginate,
  postDay,
  routeParam,
  wpTime,
  type Post,
} from '../../src/lib/content';

// Only the fields the helpers read.
const post = (permalink: string, date = '2013-04-14T10:00:00Z') =>
  ({ id: permalink, data: { permalink, date: new Date(date) } }) as unknown as Post;

describe('routeParam', () => {
  it('turns a permalink into the catch-all route parameter', () => {
    expect(routeParam('/2013/04/14/printemps/')).toBe('2013/04/14/printemps');
    expect(routeParam('/tag/projet-photo-52/')).toBe('tag/projet-photo-52');
    expect(routeParam('/')).toBe('');
  });
});

describe('dateParts', () => {
  it('reads the date from the permalink, not from the post date', () => {
    // A post published just before midnight UTC: its WordPress URL keeps the day it had then.
    expect(dateParts(post('/2010/04/30/slug/', '2010-04-30T23:30:00Z'))).toEqual({
      year: '2010',
      month: '04',
      day: '30',
    });
  });

  it('falls back to the post date in the blog time zone (UTC+1)', () => {
    expect(dateParts(post('/les-voyages/', '2010-04-30T23:30:00Z'))).toEqual({ year: '2010', month: '05', day: '01' });
  });

  it('gives the day shown on the post at noon UTC', () => {
    expect(postDay(post('/2013/04/14/printemps/')).toISOString()).toBe('2013-04-14T12:00:00.000Z');
  });
});

describe('French date formats', () => {
  it('formats like the WordPress blog', () => {
    const date = new Date('2013-04-14T15:47:00Z');
    expect(longDate(date)).toBe('14 avril 2013');
    expect(monthYear(date)).toBe('avril 2013');
    expect(wpTime(date)).toBe('16 h 47 min');
  });
});

describe('paginate', () => {
  const posts = Array.from({ length: 45 }, (_, i) => post(`/2013/04/14/p${i}/`));

  it('makes pages of 20 posts at base, then base/page/N/', () => {
    const pages = paginate(posts, '/tag/ppr/');
    expect(pages.map((p) => [p.n, p.path, p.posts.length])).toEqual([
      [1, '/tag/ppr/', 20],
      [2, '/tag/ppr/page/2/', 20],
      [3, '/tag/ppr/page/3/', 5],
    ]);
  });

  it('links older and newer pages like WordPress', () => {
    const [first, second, last] = paginate(posts, '/');
    expect(first).toMatchObject({ newer: undefined, older: '/page/2/' });
    expect(second).toMatchObject({ newer: '/', older: '/page/3/' });
    expect(last).toMatchObject({ newer: '/page/2/', older: undefined });
  });

  it('always returns at least one page', () => {
    expect(paginate([], '/2013/')).toEqual([{ n: 1, path: '/2013/', posts: [], older: undefined, newer: undefined }]);
  });
});
