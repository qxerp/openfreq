import { completeSetup, expect, test } from './fixtures/electron';

test.describe('Workbench mode settings', () => {
  test('switches to enterprise mode from settings', async ({ page }) => {
    await completeSetup(page);

    await expect(page.getByTestId('main-layout')).toBeVisible();
    await page.getByTestId('sidebar-nav-settings').click();
    await expect(page.getByTestId('settings-page')).toBeVisible();

    await page.getByTestId('settings-workbench-mode-enterprise').click();
    await expect(page).toHaveURL(/#\/enterprise-access/);
    await expect(page.getByTestId('research-enterprise-access-page')).toBeVisible();
  });

  test('switches to mixed mode from settings', async ({ page }) => {
    await completeSetup(page);

    await expect(page.getByTestId('main-layout')).toBeVisible();
    await expect(page.getByTestId('sidebar-nav-settings')).toBeVisible();

    await page.getByTestId('sidebar-nav-settings').click();
    await expect(page.getByTestId('settings-page')).toBeVisible();
    await expect(page.getByTestId('settings-workspace-persona-section')).toBeVisible();
    await expect(page.getByTestId('settings-workspace-persona-active')).toContainText(/Personal/);

    const freqClawButton = page.getByTestId('settings-workspace-persona-freq-claw');

    await freqClawButton.click();
    await expect(page).toHaveURL(/#\/workbench/);
    await expect(page.getByTestId('sidebar-workspace-persona')).toContainText(/Mixed/);
    await expect(page.getByTestId('sidebar-workspace-persona')).toContainText('*.lanfeng.md');

    await expect.poll(async () => {
      return await page.evaluate(async () => {
        const response = await window.electron.ipcRenderer.invoke('hostapi:fetch', {
          path: '/api/settings/workbenchMode',
          method: 'GET',
        }) as {
          ok: boolean;
          data?: { json?: { value?: string } };
        };
        return response.data?.json?.value;
      });
    }).toBe('mixed');
  });

  test('switching from mixed back to personal lands on a valid workbench route', async ({ page }) => {
    await completeSetup(page);
    await expect(page).toHaveURL(/#\/workbench/);

    await page.goto(page.url().replace(/\/[^/]*$/, '/settings'));
    await expect(page.getByTestId('settings-page')).toBeVisible();

    const freqClawButton = page.getByTestId('settings-workspace-persona-freq-claw');
    await freqClawButton.click();
    await expect(page).toHaveURL(/#\/workbench/);

    await page.goto(page.url().replace(/\/[^/]*$/, '/settings'));
    await expect(page.getByTestId('settings-page')).toBeVisible();

    const clawxButton = page.getByTestId('settings-workspace-persona-clawx');
    await clawxButton.click();
    await expect(page).toHaveURL(/#\/workbench/);
  });
});
