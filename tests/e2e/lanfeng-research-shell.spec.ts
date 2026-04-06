import { expect, test } from './fixtures/electron';

test.describe('FreqClaw research shell', () => {
  test('shows the dedicated research workbench and keeps settings available from 我的', async ({ page }) => {
    await expect(page.getByTestId('setup-page')).toBeVisible();

    await page.getByTestId('setup-workspace-persona-lanfeng').click();
    await page.getByTestId('setup-skip-button').click();
    await expect(page.getByTestId('main-layout')).toBeVisible();

    const sidebar = page.getByRole('complementary');
    await expect(sidebar.getByText('myclaw')).toBeVisible();
    await expect(sidebar.getByRole('link', { name: '特性' })).toBeVisible();
    await expect(sidebar.getByRole('link', { name: '技能' })).toBeVisible();
    await expect(sidebar.getByRole('link', { name: '任务' })).toBeVisible();
    await expect(sidebar.getByRole('link', { name: '连接' })).toBeVisible();

    await sidebar.getByRole('link', { name: '我的' }).click();
    await expect(page.getByTestId('research-profile-page')).toBeVisible();
    await expect(page.getByTestId('settings-page')).toBeVisible();
    await expect(page.getByTestId('settings-workspace-persona-section')).toBeVisible();

    await sidebar.getByRole('link', { name: '养虾指南' }).click();
    await expect(page.getByTestId('research-guide-page')).toBeVisible();
    await expect(page.getByText('参考 WinClaw 本地帮助中心整理的使用、接入与排障入口。')).toBeVisible();

    await page.evaluate(() => {
      window.location.hash = '#/models';
    });

    await expect.poll(async () => await page.evaluate(() => window.location.hash)).toBe('#/feature');
  });
});
