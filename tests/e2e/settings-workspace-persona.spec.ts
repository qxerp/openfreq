import { completeSetup, expect, test } from './fixtures/electron';

test.describe('FreqClaw workspace persona settings', () => {
  test('switches to the research persona mode from settings', async ({ page }) => {
    await completeSetup(page);

    await expect(page.getByTestId('sidebar-workspace-persona')).toContainText(/Classic|基础模式|经典模式/);
    await expect(page.getByTestId('sidebar-workspace-persona')).toContainText('*.clawx.md');

    await page.getByTestId('sidebar-nav-settings').click();
    await expect(page.getByTestId('settings-page')).toBeVisible();
    await expect(page.getByTestId('settings-workspace-persona-section')).toBeVisible();
    await expect(page.getByTestId('settings-workspace-persona-active')).toContainText(/Classic|基础模式|经典模式/);

    const freqClawButton = page.getByTestId('settings-workspace-persona-freq-claw');

    await freqClawButton.click();
    await expect(page.getByTestId('settings-workspace-persona-active')).toContainText(/FreqClaw Research|鑫运小龙虾投研/);
    await expect(page.getByTestId('settings-workspace-persona-active')).toContainText('*.lanfeng.md');
    await expect(page.getByTestId('sidebar-workspace-persona')).toContainText(/FreqClaw Research|鑫运小龙虾投研/);
    await expect(page.getByTestId('sidebar-workspace-persona')).toContainText('*.lanfeng.md');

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
    }).toBe('freq-claw');
  });

  test('switching from lanfeng to clawx lands on a valid classic route', async ({ page }) => {
    // Start by completing setup (which lands in classic mode by default)
    await completeSetup(page);

    // Verify we're on the classic chat route (hash-based routing)
    await expect(page).toHaveURL(/#\/$/);

    // Navigate to settings via URL (sidebar doesn't exist in research mode workbench)
    await page.goto(page.url().replace(/\/[^/]*$/, '/settings'));
    await expect(page.getByTestId('settings-page')).toBeVisible();

    // Switch to lanfeng (research mode) - this also navigates to /feature
    const freqClawButton = page.getByTestId('settings-workspace-persona-freq-claw');
    await freqClawButton.click();

    // Wait for navigation to /feature (research route)
    await expect(page).toHaveURL(/#\/feature/);

    // Navigate to settings again to click the clawx button
    await page.goto(page.url().replace(/\/[^/]*$/, '/settings'));
    await expect(page.getByTestId('settings-page')).toBeVisible();

    // Now click the clawx (classic) button to switch back
    const clawxButton = page.getByTestId('settings-workspace-persona-clawx');
    await clawxButton.click();

    // BUG REPRODUCTION: After switching to clawx, we should land on a VALID classic route.
    // The canonical classic route is / (which maps to /chat in classic mode).
    // BUG: Currently no navigation happens when switching to clawx, so we stay on /settings
    // while the state changes to clawx. This leaves the user on an invalid route for the
    // new persona state.
    // This assertion FAILS before the fix, proving the regression.
    await expect(page).toHaveURL(/#\/$/);
  });
});

