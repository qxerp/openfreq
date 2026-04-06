import { completeSetup, expect, test } from './fixtures/electron';

test.describe('FreqClaw branding', () => {
  test('shows the FreqClaw brand across setup, sidebar, and settings', async ({ page }) => {
    await expect(page.getByTestId('setup-page')).toBeVisible();
    await expect(page.getByTestId('setup-welcome-step')).toContainText(/FreqClaw|鑫运小龙虾/);

    await completeSetup(page);

    await expect(page.getByTestId('sidebar')).toContainText('FreqClaw');

    await page.getByTestId('sidebar-nav-settings').click();
    await expect(page.getByTestId('settings-page')).toBeVisible();
    await expect(page.getByTestId('settings-page')).toContainText(/FreqClaw|鑫运小龙虾/);
  });
});
