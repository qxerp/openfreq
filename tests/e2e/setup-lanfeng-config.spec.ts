import { expect, test } from './fixtures/electron';

test.describe('FreqClaw setup research data config', () => {
  test('exposes and saves the research data config from setup welcome step', async ({ page }) => {
    await expect(page.getByTestId('setup-page')).toBeVisible();
    await expect(page.getByTestId('setup-wind-section')).toBeVisible();

    await page.getByTestId('setup-wind-url-input').fill('https://wind.setup.test/agentweb/v1/workflows/run');
    await page.getByTestId('setup-wind-timeout-input').fill('47000');
    await page.getByTestId('setup-wind-session-input').fill('setup-session-id');
    await page.getByTestId('setup-wind-headers-input').fill('{\n  "Authorization": "Bearer setup-token"\n}');

    const saveButton = page.getByTestId('setup-wind-save-button');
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
      url: 'https://wind.setup.test/agentweb/v1/workflows/run',
      authorization: 'Bearer setup-token',
      requestTimeoutMs: 47000,
      defaultSessionId: 'setup-session-id',
    });
  });
});

