import { expect, test } from './fixtures/electron';

test.describe('FreqClaw setup WeChat quick connect', () => {
  test('shows the WeChat QR binding entry in research persona', async ({ page }) => {
    await expect(page.getByTestId('setup-page')).toBeVisible();
    await page.getByTestId('setup-workspace-persona-lanfeng').click();

    await expect(page.getByTestId('setup-wechat-quick-connect-section')).toBeVisible();
    await page.getByTestId('setup-wechat-quick-connect-button').click();

    await expect(page.getByText(/Configure WeChat|配置 WeChat/)).toBeVisible();
    await expect(page.getByRole('button', { name: /Generate QR Code|生成二维�? })).toBeVisible();
  });
});

