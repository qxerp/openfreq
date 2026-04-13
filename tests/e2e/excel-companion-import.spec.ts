import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import * as XLSX from 'xlsx';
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

  test('switches between multiple workbook sheets before handing off to workbench and chat', async ({ page }) => {
    const fixtureDir = await mkdtemp(join(tmpdir(), 'clawx-excel-multi-fixture-'));
    const fixturePath = join(fixtureDir, 'multi-sheet.xlsx');

    try {
      const workbook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(workbook, XLSX.utils.aoa_to_sheet([
        ['Symbol', 'Price'],
        ['CU', 71230],
      ]), 'Quotes');
      XLSX.utils.book_append_sheet(workbook, XLSX.utils.aoa_to_sheet([
        ['Date', 'Close'],
        ['2026-04-10', 8123],
      ]), 'Daily');
      await writeFile(
        fixturePath,
        XLSX.write(workbook, { type: 'buffer', bookType: 'xlsx' }) as Buffer,
      );

      await expect(page.getByTestId('setup-page')).toBeVisible();
      await page.getByTestId('setup-workspace-persona-lanfeng').click();
      await page.getByTestId('setup-skip-button').click();
      await expect(page.getByTestId('main-layout')).toBeVisible();

      await page.getByTestId('research-nav-excel-companion').click();
      await expect(page.getByTestId('research-excel-companion-page')).toBeVisible();

      await page.getByTestId('research-excel-file-input').setInputFiles(fixturePath);
      await expect(page.getByTestId('research-excel-sheet-list')).toBeVisible();
      await expect(page.getByTestId('research-excel-sheet-list').getByText('Quotes')).toBeVisible();
      await expect(page.getByTestId('research-excel-sheet-list').getByText('Daily')).toBeVisible();
      await expect(page.getByText('71230')).toBeVisible();

      await page.getByTestId('research-excel-sheet-select-Daily').click();
      await expect(page.getByText('Date')).toBeVisible();
      await expect(page.getByText('8123')).toBeVisible();
      await page.getByRole('button', { name: '预览区间' }).click();
      await page.getByTestId('research-excel-range-start').fill('1');
      await page.getByTestId('research-excel-range-end').fill('1');
      await expect(page.getByText('第 1 到 1 行')).toBeVisible();

      await page.getByTestId('research-excel-open-workbench').click();
      await page.getByTestId('research-nav-workbench').click();
      await expect(page.getByTestId('research-workbench-page')).toBeVisible();
      await expect(page.getByText('multi-sheet.xlsx / Daily')).toBeVisible();
      await expect(page.getByText('Date')).toBeVisible();
      await expect(page.getByText('来源：Desktop 文件导入 · 选择类型：range')).toBeVisible();

      await page.getByTestId('research-nav-excel-companion').click();
      await page.getByTestId('research-excel-open-chat').click();
      await expect(page).toHaveURL(/\/chat\?new=1&excel=1$/);
      const chatBanner = page.getByTestId('chat-excel-context-banner');
      await expect(chatBanner).toBeVisible();
      await expect(page.getByText('multi-sheet.xlsx / Daily / 1 行 / 2 列')).toBeVisible();
      await expect(chatBanner).toContainText('选择类型：range');
    } finally {
      await rm(fixtureDir, { recursive: true, force: true });
    }
  });
});
