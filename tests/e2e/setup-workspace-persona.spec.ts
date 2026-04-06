import { expect, test } from './fixtures/electron';

test.describe('FreqClaw setup workspace persona', () => {
  test('switches to the research persona from setup welcome step', async ({ page }) => {
    await expect(page.getByTestId('setup-page')).toBeVisible();
    await expect(page.getByTestId('setup-workspace-persona-section')).toBeVisible();
    await expect(page.getByTestId('setup-workspace-persona-active')).toContainText(/Classic|经典模式|基础模式/);

    await page.getByTestId('setup-workspace-persona-lanfeng').click();
    await expect(page.getByTestId('setup-workspace-persona-active')).toContainText(/FreqClaw Research|鑫运小龙虾投研/);
    await expect(page.getByTestId('setup-workspace-persona-active')).toContainText('*.lanfeng.md');

    await expect.poll(async () => {
      return await page.evaluate(async () => {
        const response = await window.electron.ipcRenderer.invoke('hostapi:fetch', {
          path: '/api/settings/workspacePersona',
          method: 'GET',
        }) as {
          ok: boolean;
          data?: { json?: { value?: string } };
        };
        return response.data?.json?.value;
      });
    }).toBe('lanfeng');

    await page.getByTestId('setup-skip-button').click();
    await expect(page).toHaveURL(/\/feature$/);
  });
});
