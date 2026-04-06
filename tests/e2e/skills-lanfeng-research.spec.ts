import { expect, test } from './fixtures/electron';

test.describe('FreqClaw research skills page', () => {
  test('shows the original skills management features inside the research workbench shell', async ({ page }) => {
    await expect(page.getByTestId('setup-page')).toBeVisible();
    await page.getByTestId('setup-workspace-persona-lanfeng').click();
    await page.getByTestId('setup-skip-button').click();
    await expect(page.getByTestId('main-layout')).toBeVisible();
    await expect(page).toHaveURL(/\/feature$/);

    await page.goto(page.url().replace(/\/feature$/, '/skills'));

    const researchSkillsPage = page.getByTestId('research-skills-page');
    await expect(researchSkillsPage).toBeVisible();
    await expect(researchSkillsPage.getByTestId('skills-research-workbench')).toBeVisible();
    await expect(researchSkillsPage.getByTestId('skills-bundles-section')).toBeVisible();
  
  test('starts a new chat from the research workbench shell', async ({ page }) => {
    await expect(page.getByTestId('setup-page')).toBeVisible();
    await page.getByTestId('setup-workspace-persona-lanfeng').click();
    await page.getByTestId('setup-skip-button').click();

    await expect(page).toHaveURL(/\/feature$/);
    await page.getByRole('button', { name: /\+ ????/ }).click();

    await expect(page).toHaveURL(/\/chat\?new=1$/);
    await expect(page.locator('textarea')).toBeVisible();
  });
});

  test('uses a research bundle by jumping back to chat with a prefilled skill prompt', async ({ page }) => {
    await expect(page.getByTestId('setup-page')).toBeVisible();
    await page.getByTestId('setup-workspace-persona-lanfeng').click();
    await page.getByTestId('setup-skip-button').click();

    await page.goto(page.url().replace(/\/feature$/, '/skills'));
    await page.getByTestId('skills-bundle-enable-lanfeng-market-overview').click();

    await expect(page).toHaveURL(/\/chat/);
    await expect(page.locator('textarea')).toHaveValue(/??\[??/);
  });
});
