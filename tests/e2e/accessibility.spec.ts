import AxeBuilder from '@axe-core/playwright';
import { PAGES, expect, test } from './fixtures';

// One page of each kind. axe covers WCAG 2.0, 2.1 and 2.2 A/AA rules.
// Keyboard, focus and reflow are in keyboard-responsive.spec.ts; the rest is
// checked by hand (CONTRIBUTING.md).
for (const [name, path] of Object.entries(PAGES)) {
  test(`${name} (${path}) has no automatically detectable WCAG 2.2 AA violation`, async ({ page }) => {
    await page.goto(path);
    if (name === 'search') await expect(page.locator('#search-status')).toContainText('résultat');
    const { violations } = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
      .analyze();
    expect(violations.map(({ id, nodes }) => `${id}: ${nodes.length} × ${nodes[0]?.target.join(' ')}`)).toEqual([]);
  });
}
