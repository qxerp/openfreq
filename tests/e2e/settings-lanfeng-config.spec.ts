import type { Locator } from '@playwright/test';
import { completeSetup, expect, test } from './fixtures/electron';

async function ensureSwitchState(toggle: Locator, checked: boolean): Promise<void> {
  const currentState = await toggle.getAttribute('data-state');
  const isChecked = currentState === 'checked';
  if (isChecked !== checked) {
    await toggle.click();
  }
}

test.describe('FreqClaw research data settings', () => {
  test('saves the research data extension config from settings', async ({ page }) => {
    await completeSetup(page);

    await page.getByTestId('sidebar-nav-settings').click();
    await expect(page.getByTestId('settings-page')).toBeVisible();

    const devModeToggle = page.getByTestId('settings-dev-mode-switch');
    await expect(devModeToggle).toBeVisible();
    await ensureSwitchState(devModeToggle, true);

    const section = page.getByTestId('settings-wind-section');
    await expect(section).toBeVisible();

    await page.getByTestId('settings-wind-url-input').fill('https://wind.example.test/agentweb/v1/workflows/run');
    await page.getByTestId('settings-wind-timeout-input').fill('45000');
    await page.getByTestId('settings-wind-session-input').fill('session-from-settings');
    await page.getByTestId('settings-wind-headers-input').fill('{\n  "Authorization": "Bearer wind-token"\n}');

    const saveButton = page.getByTestId('settings-wind-save-button');
    await expect(saveButton).toBeEnabled();
    await saveButton.click();

    await expect.poll(async () => {
      return await page.evaluate(async () => {
        const response = await window.electron.ipcRenderer.invoke('hostapi:fetch', {
          path: '/api/app/lanfeng-financial-config',
          method: 'GET',
        }) as {
          ok: boolean;
          data?: {
            json?: {
              success?: boolean;
              config?: {
                url?: string;
                headers?: Record<string, string>;
                requestTimeoutMs?: number;
                defaultSessionId?: string;
              };
            };
          };
        };

        const config = response.data?.json?.config;
        return {
          url: config?.url,
          authorization: config?.headers?.Authorization,
          requestTimeoutMs: config?.requestTimeoutMs,
          defaultSessionId: config?.defaultSessionId,
        };
      });
    }).toEqual({
      url: 'https://wind.example.test/agentweb/v1/workflows/run',
      authorization: 'Bearer wind-token',
      requestTimeoutMs: 45000,
      defaultSessionId: 'session-from-settings',
    });
  });
});

