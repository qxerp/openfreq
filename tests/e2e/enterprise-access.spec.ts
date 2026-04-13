import { expect, test } from './fixtures/electron';

test.describe('Enterprise Access', () => {
  test('tests connector and generates report through standalone backend', async ({ page, launchResearchServer, researchServerUrl }) => {
    await launchResearchServer();
    await expect(page.getByTestId('setup-page')).toBeVisible();

    await page.getByTestId('setup-workspace-persona-lanfeng').click();
    await page.getByTestId('setup-skip-button').click();
    await expect(page.getByTestId('main-layout')).toBeVisible();

    await page.getByTestId('research-nav-enterprise-access').click();
    await expect(page.getByTestId('research-enterprise-access-page')).toBeVisible();
    await expect(page.getByTestId('enterprise-connector-preset-data-gateway')).toBeVisible();
    await expect(page.getByTestId('enterprise-backend-health-card')).toBeVisible();
    await expect(page.getByTestId('enterprise-backend-health-card').getByText(/Reachable|可达|到達可否/)).toBeVisible();
    await page.getByTestId('enterprise-backend-health-refresh').click();
    await expect(page.getByTestId('enterprise-backend-health-card')).toBeVisible();

    await page.locator('input').first().fill(researchServerUrl);
    await page.getByRole('button', { name: /保存配置|Save config|設定を保存/ }).first().click();

    await page.getByPlaceholder(/Organization|企业域|企業ドメイン/).fill('Org A');
    await page.getByPlaceholder(/Account|账号|アカウント/).fill('alice');
    await page.getByRole('button', { name: /登录|Login|ログイン/ }).click();
    await page.getByRole('button', { name: /注册设备|Register device|デバイス登録/ }).click();
    await page.getByTestId('enterprise-generate-report-button').click();
    await expect(page.getByTestId('enterprise-recent-reports')).toBeVisible();
    await expect(page.getByTestId('enterprise-recent-reports').getByText(/Daily Market Brief/)).toBeVisible();
    await expect(page.getByTestId('enterprise-recent-reports').getByText(/enterprise-im → research-desk · queued/)).toBeVisible();

    await page.getByRole('button', { name: /应用并测试|Apply and test|適用してテスト/ }).first().click();
    await expect(page.getByTestId('enterprise-connector-preset-note-data-gateway')).toContainText('tenant/workspace');
    await expect(page.locator('input[value=\"/gateway/query\"]').first()).toBeVisible();

    await page.getByRole('button', { name: 'Mock' }).first().click();
    await page.getByRole('button', { name: /测试连接|Test connection|接続テスト/ }).first().click();
    await expect(page.getByText(/data-gateway .*连接测试|data-gateway .*test|data-gateway .*接続テスト/i)).toBeVisible();
    await expect(page.getByText('Mock transport', { exact: true })).toBeVisible();
    await expect(page.getByTestId('enterprise-test-stage')).toHaveCount(3);
    await expect(page.getByTestId('enterprise-test-suggestion')).toHaveCount(1);

    await page.getByRole('button', { name: /连接|Connect|接続/ }).first().click();
    await page.getByRole('button', { name: /预览返回数据|Preview response|応答をプレビュー/ }).first().click();

    await expect(page.getByText('Copper Futures Daily')).toBeVisible();
    await expect(page.getByText('Steel Inventory Weekly')).toBeVisible();
    await expect(page.getByTestId('enterprise-query-highlight')).toHaveCount(3);
    await expect(page.getByText(/数据集数量|Datasets|データセット数/)).toBeVisible();
    await expect(page.getByText('T+0 / Weekly')).toBeVisible();
  });
});
