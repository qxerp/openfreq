import { completeSetup, expect, test } from './fixtures/electron';

test.describe('FreqClaw skills', () => {
  test('shows skills page with source filters', async ({ page }) => {
    await completeSetup(page);

    await page.getByTestId('sidebar-nav-skills').click();
    await expect(page.getByTestId('skills-source-filters')).toBeVisible();
    await expect(page.getByTestId('skills-open-install-sheet')).toBeVisible();
  });
});

