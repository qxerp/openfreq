import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { expect, test } from './fixtures/electron';

test.describe('Research workbench materials', () => {
  test('uploads a local material, adds it to context, shows it in chat, and removes it', async ({ page }) => {
    const fixtureDir = await mkdtemp(join(tmpdir(), 'clawx-material-fixture-'));
    const fixturePath = join(fixtureDir, 'notes.md');

    try {
      await writeFile(
        fixturePath,
        '# 铜价周记\n\n- 关注库存变化\n- 关注冶炼端扰动\n',
        'utf8',
      );

      await expect(page.getByTestId('setup-page')).toBeVisible();
      await page.getByTestId('setup-workspace-persona-lanfeng').click();
      await page.getByTestId('setup-skip-button').click();
      await expect(page.getByTestId('main-layout')).toBeVisible();

      await page.getByTestId('research-nav-workbench').click();
      await expect(page.getByTestId('research-workbench-page')).toBeVisible();

      const fileChooserPromise = page.waitForEvent('filechooser');
      await page.getByTestId('research-material-upload-button').click();
      const fileChooser = await fileChooserPromise;
      await fileChooser.setFiles(fixturePath);
      await expect(page.getByTestId('research-materials-list')).toBeVisible();
      await expect(page.getByText('notes.md')).toBeVisible();

      const toggleButton = page.getByRole('button', { name: '加入上下文' });
      await toggleButton.click();
      await expect(page.getByRole('button', { name: '移出上下文' })).toBeVisible();

      await page.getByRole('button', { name: '开始新对话' }).click();
      await expect(page).toHaveURL(/\/chat\?new=1$/);
      const materialsBanner = page.getByTestId('chat-material-context-banner');
      await expect(materialsBanner).toBeVisible();
      await expect(materialsBanner).toContainText('notes.md');

      await page.getByTestId('research-nav-workbench').click();
      await expect(page.getByRole('button', { name: '移出上下文' })).toBeVisible();
      await page.getByRole('button', { name: '移出上下文' }).click();
      await expect(page.getByRole('button', { name: '加入上下文' })).toBeVisible();

      await page.getByRole('button', { name: '删除' }).click();
      await expect(page.getByText('notes.md')).toHaveCount(0);
    } finally {
      await rm(fixtureDir, { recursive: true, force: true });
    }
  });
});
