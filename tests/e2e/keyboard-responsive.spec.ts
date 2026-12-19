import { PAGES, expect, test } from './fixtures';

// WCAG 2.2 AA checks that axe cannot do: keyboard access, visible and
// unobscured focus (2.1.1, 2.4.7, 2.4.11) and reflow at 320 px (1.4.10).
const pages = [PAGES.home, PAGES.post, PAGES.postWithComments, PAGES.page, PAGES.tag, PAGES.notFound];

for (const path of pages) {
  test(`${path}: every focusable element gets a visible focus, in view`, async ({ page }) => {
    await page.goto(path);
    const seen = new Set<string>();
    for (let step = 0; step < 400; step++) {
      await page.keyboard.press('Tab');
      await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
      const focus = await page.evaluate(() => {
        const element = document.activeElement as HTMLElement | null;
        if (!element || element === document.body) return null;
        const style = getComputedStyle(element);
        const box = element.getBoundingClientRect();
        return {
          key: `${element.tagName}|${element.getAttribute('href') ?? element.id}|${element.textContent?.trim().slice(0, 30)}`,
          indicator:
            (style.outlineStyle !== 'none' && parseFloat(style.outlineWidth) > 0) || style.boxShadow !== 'none',
          inViewport:
            box.width > 0 &&
            box.height > 0 &&
            box.bottom > 0 &&
            box.top < innerHeight &&
            box.right > 0 &&
            box.left < innerWidth,
        };
      });
      if (!focus || seen.has(focus.key)) break; // focus left the page, or came back to the start
      expect(focus.indicator, `focus indicator on ${focus.key}`).toBe(true);
      expect(focus.inViewport, `focused element in view: ${focus.key}`).toBe(true);
      seen.add(focus.key);
    }
    expect(seen.size).toBeGreaterThan(3);
  });

  test(`${path}: no horizontal scrolling at 320 CSS px`, async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 640 });
    await page.goto(path);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    expect(overflow).toBeLessThanOrEqual(0);
  });
}

test('the skip link moves the focus to the content', async ({ page }) => {
  await page.goto(PAGES.post);
  const skip = page.getByRole('link', { name: 'Aller au contenu' });
  await skip.focus();
  await expect(skip).toBeInViewport();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/#content$/);
});

test('the widgets open and close with the keyboard', async ({ page }) => {
  await page.goto('/');
  const button = page.getByRole('button', { name: 'Afficher les widgets' });
  await button.focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('complementary', { name: /Archives/ })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('complementary', { name: /Archives/ })).toBeHidden();
});
