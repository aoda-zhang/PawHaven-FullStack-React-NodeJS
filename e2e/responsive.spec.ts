import { expect, test } from '@playwright/test';

// Mobile-only coverage: the desktop specs in this folder assume a pointer-driven
// layout, so the mobile project runs this spec exclusively.
test.describe('mobile layout', () => {
  test('changes the language by touch and keeps it after reload', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 320, height: 640 });
    await page.goto('/');

    const selector = page.getByRole('button', { name: /Select language/ });
    await expect(selector).toBeVisible();
    await selector.tap();
    await page.getByRole('menuitemradio', { name: /German/ }).tap();

    const navigation = page.getByRole('button', { name: /Navigationsmenü/ });
    await expect(navigation).toBeVisible();
    await page.reload();
    await expect(navigation).toBeVisible();

    await page.getByRole('button', { name: /Sprache auswählen/ }).tap();
    await expect(page.getByRole('menu')).toBeInViewport({ ratio: 1 });
  });

  test('renders the portal shell without horizontal overflow', async ({
    page,
  }) => {
    await page.goto('/');

    await expect(page.locator('#root')).not.toBeEmpty();

    const overflow = await page.evaluate(
      () =>
        document.documentElement.scrollWidth -
        document.documentElement.clientWidth,
    );

    expect(overflow).toBeLessThanOrEqual(0);
  });
});
