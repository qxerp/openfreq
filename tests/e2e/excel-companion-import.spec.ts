import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { expect, test } from './fixtures/electron';

test.describe('Excel Companion import flow', () => {
  test('imports a local csv file and surfaces the preview in the workbench shell', async ({ page }) => {
    const fixtureDir = await mkdtemp(join(tmpdir(), 'clawx-excel-fixture-'));
    const fixturePath = join(fixtureDir, 'quotes.csv');

    try {
      await writeFile(
        fixturePath,
        'Symbol,Price,Volume\nCU,71230,120\nAL,19870,88\nZN,23310,41\n',
        'utf8',
      );

      await expect(page.getByTestId('setup-page')).toBeVisible();
      await page.getByTestId('setup-workspace-persona-lanfeng').click();
      await page.getByTestId('setup-skip-button').click();
      await expect(page.getByTestId('main-layout')).toBeVisible();

      await page.getByTestId('research-nav-excel-companion').click();
      await expect(page.getByTestId('research-excel-companion-page')).toBeVisible();

      await page.getByTestId('research-excel-file-input').setInputFiles(fixturePath);
      await expect(page.getByText('quotes.csv')).toBeVisible();
      await expect(page.getByTestId('research-excel-preview-table')).toBeVisible();
      await expect(page.getByText('Symbol')).toBeVisible();
      await expect(page.getByText('71230')).toBeVisible();

      await page.getByTestId('research-excel-open-workbench').click();
      await page.getByTestId('research-nav-workbench').click();
      await expect(page.getByTestId('research-workbench-page')).toBeVisible();
      await expect(page.getByText('quotes.csv / Sheet1')).toBeVisible();
      await expect(page.getByText('Symbol')).toBeVisible();
      await expect(page.getByText('来源：Desktop 文件导入 · 选择类型：worksheet')).toBeVisible();
      await expect(page.getByText('Excel Add-in Bridge')).toBeVisible();
      await expect(page.locator('p', { hasText: /http:\/\/(127\.0\.0\.1|localhost):\d+/ }).first()).toBeVisible();

      await page.getByTestId('research-nav-excel-companion').click();
      await page.getByTestId('research-excel-open-chat').click();
      await expect(page).toHaveURL(/\/chat\?new=1&excel=1$/);
      await expect(page.getByTestId('chat-excel-context-banner')).toBeVisible();
      await expect(page.getByText('quotes.csv / Sheet1 / 3 行 / 3 列')).toBeVisible();
      await expect(page.getByText('来源：Desktop 文件导入 · 选择类型：worksheet')).toBeVisible();
    } finally {
      await rm(fixtureDir, { recursive: true, force: true });
    }
  });
});
