import { test, expect } from '@playwright/test';

/**
 * Design public — toggle sombre / clair.
 * Vérifie via le design system que le thème bascule réellement (class `dark`
 * sur <html>) et que le rendu public suit la palette éditoriale en clair/sombre.
 */
test.describe('Design public — toggle sombre / clair', () => {
  test('bascule le theme entre sombre et clair via le menu du toggle', async ({ page }) => {
    await page.goto('/');

    const html = page.locator('html');
    await expect(html).not.toHaveClass(/dark/);

    const toggle = page.getByRole('button', { name: 'Basculer le thème clair / sombre' });
    await expect(toggle).toBeVisible();
    await toggle.click();
    await page.getByRole('menuitem', { name: 'Sombre' }).click();

    await expect(html).toHaveClass(/dark/);

    await toggle.click();
    await page.getByRole('menuitem', { name: 'Clair' }).click();

    await expect(html).not.toHaveClass(/dark/);
  });
});
