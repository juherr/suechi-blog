import { PAGES, expect, test } from './fixtures';

// The content, the menu, the widgets and the comments stay usable without JavaScript.
test.use({ javaScriptEnabled: false });

test('the menu and the widgets are shown in the page', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('navigation', { name: 'Menu' }).getByRole('link', { name: 'Les voyages' })).toBeVisible();
  await expect(page.getByRole('complementary', { name: /Archives/ })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Afficher les widgets' })).toBeHidden();
});

test('older posts are reached through the paging arrows', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('link', { name: 'Articles plus anciens' }).click();
  await expect(page).toHaveURL(PAGES.homePage2);
});

test('the comment counter opens the comments', async ({ page }) => {
  await page.goto(PAGES.postWithComments);
  await page.locator('.comments-link a').click();
  await expect(page.locator('#comments')).toBeVisible();
});

test('a photo link opens the image file', async ({ page }) => {
  await page.goto(PAGES.post);
  const href = await page.locator('.entry-content a[href$=".jpg"]').first().getAttribute('href');
  expect(href).toMatch(/^\/wp-content\/uploads\//);
});
