import { expect, test } from './fixtures/electron';

test.describe('Enterprise Access', () => {
  test('shows connector query results and updates connector status', async ({ page }) => {
    await expect(page.getByTestId('setup-page')).toBeVisible();

    await page.getByTestId('setup-workspace-persona-lanfeng').click();
    await page.getByTestId('setup-skip-button').click();
    await expect(page.getByTestId('main-layout')).toBeVisible();

    await page.getByTestId('research-nav-enterprise-access').click();
    await expect(page.getByTestId('research-enterprise-access-page')).toBeVisible();
    await expect(page.getByText('Data Gateway', { exact: true })).toBeVisible();

    await page.getByPlaceholder('企业域 / Organization').fill('Org A');
    await page.getByPlaceholder('账号 / Account').fill('alice');
    await page.getByRole('button', { name: '登录' }).click();

    await page.getByRole('button', { name: '应用并测试' }).first().click();
    await expect(page.getByText('Data Gateway 模板：/gateway/query')).toBeVisible();
    await expect(page.getByTestId('enterprise-connector-preset-note-data-gateway')).toContainText('tenant/workspace');
    await expect(page.getByPlaceholder('Request path override, e.g. /gateway/query').first()).toHaveValue('/gateway/query');

    await page.getByRole('button', { name: 'Mock' }).first().click();
    await page.getByRole('button', { name: '测试连接' }).first().click();
    await expect(page.getByText('data-gateway 连接测试')).toBeVisible();
    await expect(page.getByText('Reachable')).toBeVisible();
    await expect(page.getByText('Mock transport', { exact: true })).toBeVisible();
    await expect(page.getByTestId('enterprise-test-stage')).toHaveCount(3);
    await expect(page.getByTestId('enterprise-test-suggestion')).toHaveCount(1);

    await page.getByRole('button', { name: '连接' }).first().click();
    await page.getByRole('button', { name: '预览返回数据' }).first().click();

    const dataGatewayCard = page.locator('div').filter({ hasText: 'Data Gateway' }).nth(1);
    await expect(page.getByText('Mock market dataset manifest for enterprise data gateway.')).toBeVisible();
    await expect(page.getByTestId('enterprise-query-highlight')).toHaveCount(3);
    await expect(page.getByText('数据集数量')).toBeVisible();
    await expect(page.getByText('T+0 / Weekly')).toBeVisible();
    await expect(dataGatewayCard.getByText('最近检查')).toBeVisible();
  });
});
