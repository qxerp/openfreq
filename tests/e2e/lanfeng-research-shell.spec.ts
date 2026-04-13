import { expect, test } from './fixtures/electron';

test.describe('Research workbench shell', () => {
  test('shows the new four-entry shell and keeps settings available separately', async ({ page }) => {
    await expect(page.getByTestId('setup-page')).toBeVisible();

    await page.getByTestId('setup-workspace-persona-lanfeng').click();
    await page.getByTestId('setup-skip-button').click();
    await expect(page.getByTestId('main-layout')).toBeVisible();

    const sidebar = page.getByRole('complementary');
    await expect(sidebar.getByText('研究工作台')).toBeVisible();
    await expect(page.getByTestId('research-nav-workbench')).toBeVisible();
    await expect(page.getByTestId('research-nav-excel-companion')).toBeVisible();
    await expect(page.getByTestId('research-nav-enterprise-access')).toBeVisible();
    await expect(page.getByTestId('research-nav-guide')).toBeVisible();

    await page.getByTestId('sidebar-nav-settings').click();
    await expect(page.getByTestId('settings-page')).toBeVisible();
    await expect(page.getByTestId('settings-workspace-persona-section')).toBeVisible();

    await page.goto(page.url().replace(/\/[^/]*$/, '/guide'));
    await expect(page.getByTestId('research-guide-page')).toBeVisible();
    await expect(page.getByText('研究工作台壳的当前范围说明与排障入口。')).toBeVisible();

    await page.evaluate(() => {
      window.location.hash = '#/models';
    });

    await expect.poll(async () => await page.evaluate(() => window.location.hash)).toBe('#/workbench');
  });

  test('navigates to the matching route when switching workbench mode in the shell', async ({ page }) => {
    await expect(page.getByTestId('setup-page')).toBeVisible();

    await page.getByTestId('setup-workspace-persona-lanfeng').click();
    await page.getByTestId('setup-skip-button').click();
    await expect(page.getByTestId('main-layout')).toBeVisible();

    await page.getByRole('button', { name: 'Enterprise', exact: true }).click();
    await expect(page).toHaveURL(/#\/enterprise-access/);
    await expect(page.getByTestId('research-enterprise-access-page')).toBeVisible();

    await page.getByRole('button', { name: 'Personal', exact: true }).click();
    await expect(page).toHaveURL(/#\/workbench/);
    await expect(page.getByTestId('research-workbench-page')).toBeVisible();
  });
});
