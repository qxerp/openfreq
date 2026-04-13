import { expect, test } from './fixtures/electron';

test.describe('Workbench mode setup', () => {
  test('switches to enterprise mode from the setup welcome step', async ({ page }) => {
    await expect(page.getByTestId('setup-page')).toBeVisible();
    await expect(page.getByTestId('setup-workspace-persona-section')).toBeVisible();

    await page.getByTestId('setup-workbench-mode-enterprise').click();
    await expect(page.getByTestId('setup-workspace-persona-active')).toContainText(/Enterprise/);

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
    }).toBe('enterprise');

    await page.getByTestId('setup-skip-button').click();
    await expect(page).toHaveURL(/\/workbench$/);
  });

  test('switches to mixed mode from the setup welcome step', async ({ page }) => {
    await expect(page.getByTestId('setup-page')).toBeVisible();
    await expect(page.getByTestId('setup-workspace-persona-section')).toBeVisible();
    await expect(page.getByTestId('setup-workspace-persona-active')).toContainText(/Personal/);

    await page.getByTestId('setup-workspace-persona-lanfeng').click();
    await expect(page.getByTestId('setup-workspace-persona-active')).toContainText(/Mixed/);
    await expect(page.getByTestId('setup-workspace-persona-active')).toContainText('*.lanfeng.md');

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

    await page.getByTestId('setup-skip-button').click();
    await expect(page).toHaveURL(/\/workbench$/);
  });
});
