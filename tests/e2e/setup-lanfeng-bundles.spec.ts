import { expect, test } from './fixtures/electron';

test.describe('FreqClaw setup bundles', () => {
  test('shows recommended FreqClaw bundles after selecting research persona', async ({ page }) => {
    await expect(page.getByTestId('setup-page')).toBeVisible();

    await page.getByTestId('setup-workspace-persona-lanfeng').click();

    await expect(page.getByTestId('setup-lanfeng-bundles-section')).toBeVisible();
    await expect(page.getByTestId('setup-lanfeng-bundle-lanfeng-market-overview')).toBeVisible();
    await expect(page.getByTestId('setup-lanfeng-bundle-lanfeng-stock-research')).toBeVisible();
  });
});

