import { expect, test } from './fixtures/electron';

test.describe('FreqClaw research guide', () => {
  test('switches between in-app guide tabs', async ({ page }) => {
    await expect(page.getByTestId('setup-page')).toBeVisible();
    await page.getByTestId('setup-workspace-persona-lanfeng').click();
    await page.getByTestId('setup-skip-button').click();

    await page.getByRole('complementary').getByRole('link', { name: '养虾指南' }).click();

    const guidePage = page.getByTestId('research-guide-page');
    await expect(guidePage).toBeVisible();
    await expect(guidePage.getByText('开始使用的最短路径')).toBeVisible();

    await guidePage.getByRole('button', { name: '常见问题' }).click();
    await expect(guidePage.getByRole('heading', { name: '常见问题' })).toBeVisible();

    await guidePage.getByRole('button', { name: '故障排除' }).click();
    await expect(guidePage.getByText('openclaw status', { exact: true })).toBeVisible();

    await guidePage.getByRole('button', { name: '渠道接入' }).click();
    await expect(guidePage.getByRole('button', { name: '打开飞书接入指南' })).toBeVisible();
    await expect(guidePage.getByRole('button', { name: '打开钉钉接入指南' })).toBeVisible();
  });
});
