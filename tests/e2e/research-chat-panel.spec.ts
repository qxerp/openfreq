import { expect, test } from './fixtures/electron';

test.describe('FreqClaw research workbench conversation navigation', () => {
  test('clicking a conversation in sidebar navigates to /chat?session=<key> and stays on /chat', async ({ page }) => {
    // Setup: start in lanfeng (research) mode
    await expect(page.getByTestId('setup-page')).toBeVisible();
    await page.getByTestId('setup-workspace-persona-lanfeng').click();
    await page.getByTestId('setup-skip-button').click();
    await expect(page.getByTestId('main-layout')).toBeVisible();
    await expect(page).toHaveURL(/#\/feature$/);

    // Click the "+ 新对话" button - this works because it navigates to /chat?new=1
    // (which bypasses the redirect)
    const newChatButton = page.getByRole('button', { name: /\+ ?新对话/ });
    await newChatButton.click();

    // Should navigate to /chat?new=1
    await expect(page).toHaveURL(/\/chat\?new=1$/);

    // Navigate back to feature page
    await page.goto(page.url().replace(/\/chat\?.*$/, '/feature'));
    await expect(page).toHaveURL(/#\/feature$/);

    // Now simulate what clicking a conversation in the sidebar does:
    // ResearchWorkbenchLayout.tsx lines 203-206:
    //   onClick={() => { switchSession(session.key); navigate(`/chat?session=${session.key}`); }}
    // It navigates to '/chat?session=<key>' which now bypasses the redirect
    await page.goto(page.url().replace(/\/feature$/, '/chat?session=test-session'));

    // FIXED: The App.tsx useEffect at lines 149-156 now allows ?session param
    // so /chat?session=<key> stays on /chat (no redirect to /feature)
    await expect(page).toHaveURL(/#\/chat\?session=test-session$/);

    // The chat panel should be visible after clicking a conversation
    await expect(page.locator('textarea')).toBeVisible();
  });

  test('research mode /chat route without params redirects to /feature (root cause)', async ({ page }) => {
    // This test documents the existing behavior: /chat without ?new=1 or ?prefill
    // redirects to /feature. This is the ROOT CAUSE of the conversation click bug.
    await expect(page.getByTestId('setup-page')).toBeVisible();
    await page.getByTestId('setup-workspace-persona-lanfeng').click();
    await page.getByTestId('setup-skip-button').click();
    await expect(page.getByTestId('main-layout')).toBeVisible();
    await expect(page).toHaveURL(/#\/feature$/);

    // Navigate directly to /chat (without params)
    await page.goto(page.url().replace(/\/feature$/, '/chat'));

    // Should redirect to /feature due to App.tsx useEffect
    await expect(page).toHaveURL(/#\/feature$/);
  });

  test('research mode /chat?new=1 preserves the chat route (why + button works)', async ({ page }) => {
    // This test shows that ?new=1 PREVENTS the redirect, which is why
    // the "+ 新对话" button works correctly
    await expect(page.getByTestId('setup-page')).toBeVisible();
    await page.getByTestId('setup-workspace-persona-lanfeng').click();
    await page.getByTestId('setup-skip-button').click();
    await expect(page.getByTestId('main-layout')).toBeVisible();
    await expect(page).toHaveURL(/#\/feature$/);

    // Navigate to /chat?new=1 (what the + button does)
    await page.goto(page.url().replace(/\/feature$/, '/chat?new=1'));

    // Should stay on /chat (no redirect)
    await expect(page).toHaveURL(/#\/chat\?new=1$/);
    await expect(page.locator('textarea')).toBeVisible();
  });
});
