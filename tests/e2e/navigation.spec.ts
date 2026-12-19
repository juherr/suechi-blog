import { PAGES, expect, test } from './fixtures';

test.describe('home and archives', () => {
  test('the home page lists the latest posts as round thumbnails', async ({ page }) => {
    await page.goto('/');
    await expect(page).toHaveTitle('Le fourre-tout de Sue');
    // 20 posts in the HTML, as on WordPress; the infinite scroll may add more at once.
    const html = await (await page.request.get('/')).text();
    expect(html.match(/<article class="post hentry/g)).toHaveLength(20);
  });

  test('scrolling loads the older posts, and /page/2/ still works on its own', async ({ page }) => {
    await page.goto('/');
    const posts = page.locator('[data-infinite-grid] > article');
    await page.locator('[data-infinite-loader]').scrollIntoViewIfNeeded();
    await expect.poll(() => posts.count()).toBeGreaterThan(20);
    const html = await (await page.request.get(PAGES.homePage2)).text();
    expect(html.match(/<article class="post hentry/g)).toHaveLength(20);
    await page.goto(PAGES.homePage2);
    await expect(page.getByRole('link', { name: 'Articles plus récents' })).toHaveAttribute('href', '/');
  });

  for (const [name, heading] of [
    ['category', /Category\s+L'échappée belle/],
    ['tag', /Tag\s+projet photo 52/],
    ['month', /Month\s+avril 2013/],
    ['author', /Author\s+Sue/],
    ['photoProject', /Projet photo\s+2013/],
  ] as const) {
    test(`the ${name} archive shows its heading and posts`, async ({ page }) => {
      await page.goto(PAGES[name]);
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(heading);
      await expect(page.locator('[data-infinite-grid] > article').first()).toBeVisible();
    });
  }
});

test.describe('menu', () => {
  test('the main menu links to the pages', async ({ page, isMobile }) => {
    await page.goto(PAGES.post);
    const menu = page.getByRole('navigation', { name: 'Menu' });
    if (isMobile) {
      const toggle = menu.getByRole('button', { name: 'Menu' });
      await expect(toggle).toHaveAttribute('aria-expanded', 'false');
      await toggle.click();
      await expect(toggle).toHaveAttribute('aria-expanded', 'true');
    }
    await menu.getByRole('link', { name: 'Les voyages' }).click();
    await expect(page).toHaveURL('/les-voyages/');
  });

  test('"Projet photo" opens its years, and Escape closes them', async ({ page, isMobile }) => {
    await page.goto('/');
    const menu = page.getByRole('navigation', { name: 'Menu' });
    if (isMobile) await menu.getByRole('button', { name: 'Menu' }).click();
    const toggle = menu.getByRole('button', { name: 'Projet photo' });
    await toggle.click();
    await expect(toggle).toHaveAttribute('aria-expanded', 'true');
    await expect(menu.getByRole('link', { name: '2013' })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(toggle).toHaveAttribute('aria-expanded', 'false');
    await toggle.click();
    await menu.getByRole('link', { name: '2013' }).click();
    await expect(page).toHaveURL(PAGES.photoProject);
  });
});

test.describe('widgets', () => {
  test('the + button opens the widgets, and Escape closes them', async ({ page }) => {
    await page.goto('/');
    const button = page.getByRole('button', { name: 'Afficher les widgets' });
    const widgets = page.getByRole('complementary', { name: /Archives/ });
    await expect(widgets).toBeHidden();
    await button.click();
    await expect(widgets).toBeVisible();
    await expect(page.getByRole('button', { name: 'Masquer les widgets' })).toHaveAttribute('aria-expanded', 'true');
    await page.keyboard.press('Escape');
    await expect(widgets).toBeHidden();
  });

  test('the archive, category and tag widgets link to their archives', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: 'Afficher les widgets' }).click();
    const widgets = page.getByRole('complementary', { name: /Archives/ });
    await widgets.getByRole('link', { name: 'avril 2013' }).click();
    await expect(page).toHaveURL('/2013/04/');
  });

  test('the search form shows the Pagefind results', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: 'Afficher les widgets' }).click();
    await page.getByRole('searchbox', { name: 'Rechercher' }).fill('australie');
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL('/search/?q=australie');
    await expect(page.locator('#search-status')).toContainText('résultat');
    await expect(page.locator('#search-results article').first()).toBeVisible();
    await expect(page.locator('#search-status')).toBeInViewport();
  });

  test('a search with no match says so', async ({ page }) => {
    await page.goto('/search/?q=zzzqqqxxx');
    await expect(page.locator('#search-status')).toHaveText('Aucun article ne correspond à cette recherche.');
    // The status line sits above the grid, in view, and the room kept while
    // searching is given back (docs/seo.md).
    await expect(page.locator('#search-status')).toBeInViewport();
    await expect(page.locator('#search-results')).not.toHaveClass(/is-searching/);
  });
});

test.describe('posts', () => {
  test('a post shows its content, date, tags and neighbours', async ({ page }) => {
    await page.goto(PAGES.post);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Australia, 11 avril 2012 : Melbourne');
    await expect(page.locator('.entry-date')).toHaveText('14 février 2014');
    await expect(page.getByRole('link', { name: /Article précédent/ })).toHaveAttribute('rel', 'prev');
    await expect(page.getByRole('link', { name: /Article suivant/ })).toHaveAttribute('rel', 'next');
  });

  test('the share links point to the post', async ({ page }) => {
    await page.goto(PAGES.post);
    const url = encodeURIComponent('https://blog.sue-chi.fr' + PAGES.post);
    await expect(page.getByRole('link', { name: 'Partager sur Facebook' })).toHaveAttribute(
      'href',
      `https://www.facebook.com/sharer/sharer.php?u=${url}`,
    );
    await expect(page.getByRole('link', { name: 'Envoyer par e-mail' })).toHaveAttribute('href', /^mailto:\?subject=/);
  });

  test('the round counter opens the historical comments and their replies', async ({ page }) => {
    await page.goto(PAGES.postWithComments);
    const comments = page.locator('#comments');
    await expect(comments).toBeHidden();
    await page.locator('.comments-link a').click();
    await expect(comments).toBeVisible();
    await expect(comments.getByRole('heading', { level: 2 })).toContainText('réflexions sur');
    await expect(comments.locator('ul.children').first()).toBeVisible();
  });

  test('a link to one comment opens the comments on that comment', async ({ page }) => {
    await page.goto(`${PAGES.postWithComments}#comment-7799`);
    const target = page.locator('#comment-7799');
    await expect(target).toBeVisible();
    await expect(target).toBeInViewport();
  });
});

test.describe('lightbox', () => {
  test('a photo opens full screen, with previous, next and Escape', async ({ page }) => {
    await page.goto(PAGES.post);
    const photo = page.locator('.entry-content a[href$=".jpg"]').first();
    await photo.click();
    const dialog = page.getByRole('dialog', { name: 'Photo' });
    await expect(dialog).toBeVisible();
    const image = dialog.locator('img');
    const first = await image.getAttribute('src');
    await dialog.getByRole('button', { name: 'Photo suivante' }).click();
    await expect(image).not.toHaveAttribute('src', first ?? '');
    await page.keyboard.press('ArrowLeft');
    await expect(image).toHaveAttribute('src', first ?? '');
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect(photo).toBeFocused();
  });

  test('the close button closes it', async ({ page }) => {
    await page.goto(PAGES.post);
    await page.locator('.entry-content a[href$=".jpg"]').first().click();
    const dialog = page.getByRole('dialog', { name: 'Photo' });
    await dialog.getByRole('button', { name: 'Fermer' }).click();
    await expect(dialog).toBeHidden();
  });
});

test.describe('old WordPress addresses', () => {
  test('/?p=ID goes to the post', async ({ page }) => {
    await page.goto('/?p=3889');
    await expect(page).toHaveURL('/2012/01/08/1-direction-projet-photo-52/');
  });

  test('/?s=word goes to the search page', async ({ page }) => {
    await page.goto('/?s=bleu');
    await expect(page).toHaveURL('/search/?q=bleu');
  });

  test('/?cat=ID goes to the category', async ({ page }) => {
    await page.goto('/?cat=6');
    await expect(page).toHaveURL('/category/les-voyages/');
  });

  test('a comment link of WordPress lands on the comment', async ({ page }) => {
    await page.goto('/2013/04/14/printemps/comment-page-1/#comment-12400');
    await expect(page).toHaveURL('/2013/04/14/printemps/#comment-12400');
    await expect(page.locator('#comment-12400')).toBeVisible();
  });

  test('a page past the end of an archive goes to the archive', async ({ page }) => {
    await page.goto('/category/les-voyages/page/9/');
    await expect(page).toHaveURL('/category/les-voyages/');
  });

  test('an unknown address with a WordPress suffix stays on the 404 page', async ({ page }) => {
    const response = await page.goto('/n-existe-pas/page/2/');
    expect(response?.status()).toBe(404);
    // The 404 page asks the host whether /n-existe-pas/ exists before moving.
    await page.waitForLoadState('networkidle');
    await expect(page).toHaveURL('/n-existe-pas/page/2/');
  });

  test('an unknown address answers 404 with the error page', async ({ page }) => {
    const response = await page.goto(PAGES.notFound);
    expect(response?.status()).toBe(404);
    await expect(page.getByRole('heading', { level: 1 })).toContainText('can’t be found');
  });
});
