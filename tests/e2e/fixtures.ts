import { test as base, expect } from '@playwright/test';

/** Representative pages of each kind, used by several specs. */
export const PAGES = {
  home: '/',
  homePage2: '/page/2/',
  post: '/2014/02/14/australia-11-avril-2012-melbourne/',
  postWithComments: '/2012/03/18/projet-photo-52-11-bleu/',
  page: '/les-voyages/',
  category: '/category/les-voyages/',
  tag: '/tag/projet-photo-52/',
  month: '/2013/04/',
  day: '/2013/04/14/',
  year: '/2013/',
  author: '/author/sue/',
  photoProject: '/projet-photo/2013/',
  search: '/search/?q=australie',
  notFound: '/cette-page-nexiste-pas/',
} as const;

// Only the site under test is reached: every other host is blocked.
export const test = base.extend({
  page: async ({ page }, use) => {
    await page.route(/^https?:\/\/(?!localhost[:/])/, (route) => route.abort());
    await use(page);
  },
});

export { expect };
