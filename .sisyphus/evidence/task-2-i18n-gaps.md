# Task 2: i18n Gaps Evidence

## src/pages/Settings/index.tsx

- Line 129: `"(Failed to load logs)"` → needs `t('settings:gateway.failedToLoadLogs')` (toast fallback text)
- Line 207: `"Failed to copy doctor output: ${String(error)}"` → needs `t('settings:developer.copyDoctorOutputFailed')` (toast error)
- Line 233: `"Failed to copy token: ${String(error)}"` → needs `t('settings:developer.copyTokenFailed')` (toast error)
- Line 254: `"OpenClaw CLI unavailable"` → needs `t('settings:developer.cliUnavailable')` (error message in CLI command fallback)
- Line 272: `"Failed to copy command: ${String(error)}"` → needs `t('settings:developer.copyCommandFailed')` (toast error)
- Line 281: `` `openclaw CLI installed at ${installedPath}` `` → needs `t('settings:developer.cliInstalled')` (toast success)
- Line 608: `"主人"` → needs `t('settings:appearance.salutationDefault')` (default salutation value)
- Line 610: `placeholder="主人"` → needs `t('settings:appearance.salutationPlaceholder')` (input placeholder)
- Line 755: `"Gateway Proxy"` → needs `t('settings:gateway.proxyLabel')` (section label)
- Line 792: `placeholder="http://127.0.0.1:7890"` → needs `t('settings:gateway.proxyServerPlaceholder')` (input placeholder)
- Line 806: `placeholder={proxyServerDraft || 'http://127.0.0.1:7890'}` → needs `t('settings:gateway.proxyHttpServerPlaceholder')` (input placeholder)
- Line 820: `placeholder={proxyServerDraft || 'http://127.0.0.1:7890'}` → needs `t('settings:gateway.proxyHttpsServerPlaceholder')` (input placeholder)
- Line 834: `placeholder={proxyServerDraft || 'socks5://127.0.0.1:7891'}` → needs `t('settings:gateway.proxyAllServerPlaceholder')` (input placeholder)
- Line 849: `placeholder="<local>;localhost;127.0.0.1;::1"` → needs `t('settings:gateway.proxyBypassPlaceholder')` (input placeholder)

## src/pages/Setup/index.tsx

- Line 507: `"WeChat"` → needs `t('setup:welcome.wechatChannelName')` (Badge label)
- Line 946: `"Gateway needs manual confirmation"` → needs `t('setup:runtime.gatewayNeedsManualConfirmation')` (alert title)
- Line 947: `"Start the Gateway directly from setup..."` → needs `t('setup:runtime.gatewayManualHint')` (alert description)
- Line 1006: `"OK"` / `"Issue"` → needs `t('setup:runtime.doctorOk')` / `t('setup:runtime.doctorIssue')` (Badge variants - but these are already in Settings developer section, may need shared key)
- Line 1821: `"This provider requires signing in via your browser."` → needs `t('setup:provider.oauthBrowserRequired')` (OAuth explanation)
- Line 1829: `"Waiting..."` → needs `t('setup:provider.oauthWaiting')` (button text during OAuth)
- Line 1831: `"Login with Browser"` → needs `t('setup:provider.loginWithBrowser')` (button text)
- Line 1846: `"Authentication Failed"` → needs `t('setup:provider.authFailed')` (error heading)
- Line 1849: `"Try Again"` → needs `t('setup:provider.tryAgain')` (button text)
- Line 1855: `"Requesting secure login code..."` → needs `t('setup:provider.requestingCode')` (loading text)
- Line 1860: `"Complete OpenAI Login"` → needs `t('setup:provider.completeOpenAILogin')` (section heading)
- Line 1862: `"Open the authorization page, complete login, then paste the callback URL or code below."` → needs `t('setup:provider.oauthManualInstructions')` (instruction text)
- Line 1872: `"Open Authorization Page"` → needs `t('setup:provider.openAuthPage')` (button text)
- Line 1876: `"Paste callback URL or code"` → needs `t('setup:provider.callbackPlaceholder')` (input placeholder)
- Line 1886: `"Submit Code"` → needs `t('setup:provider.submitCode')` (button text)
- Line 1890: `"Cancel"` → needs `t('setup:provider.cancel')` (button text)
- Line 1896: `"Approve Login"` → needs `t('setup:provider.approveLogin')` (section heading)
- Line 1898: `"1. Copy the authorization code below."` → needs `t('setup:provider.step1CopyCode')` (instruction)
- Line 1899: `"2. Open the login page in your browser."` → needs `t('setup:provider.step2OpenLogin')` (instruction)
- Line 1900: `"3. Paste the code to approve access."` → needs `t('setup:provider.step3PasteCode')` (instruction)
- Line 1913: `"Code copied to clipboard"` → needs `t('setup:provider.codeCopied')` (toast message)
- Line 1926: `"Open Login Page"` → needs `t('setup:provider.openLoginPage')` (button text)
- Line 1931: `"Waiting for approval in browser..."` → needs `t('setup:provider.waitingForApproval')` (status text)
- Line 1935: `"Cancel"` → needs `t('setup:provider.cancel')` (button text)
- Line 2024: `"Unknown error during installation"` → needs `t('setup:installing.unknownError')` (error message)
- Line 2025: `"Environment setup failed"` → needs `t('setup:installing.envSetupFailed')` (toast error)
- Line 2030: `"Installation error"` → needs `t('setup:installing.installationError')` (toast error)
- Line 2066: `"⚙️"` (emoji as text content) → needs `t('setup:installing.icon')` or remove from UI
- Line 2141: `"Please wait while we set up your environment..."` → needs `t('setup:installing.waitMessage')` (waiting text)

## src/components/layout/ResearchWorkbenchLayout.tsx

- Line 40-41: `{ to: '/feature', label: '特性', icon: Sparkles }` → needs `t('chat:nav.feature')`
- Line 41-42: `{ to: '/skills', label: '技能', icon: Puzzle }` → needs `t('chat:nav.skills')`
- Line 42-43: `{ to: '/cron', label: '任务', icon: Zap }` → needs `t('chat:nav.cron')`
- Line 43-44: `{ to: '/channels', label: '渠道', icon: MessageCircleMore }` → needs `t('chat:nav.channels')`
- Line 47-48: `{ to: '/profile', label: '我的', icon: UserRound }` → needs `t('chat:nav.profile')`
- Line 48-49: `{ to: '/guide', label: '指南', icon: Bot }` → needs `t('chat:nav.guide')`
- Line 127: `"FreqClaw 投研工作台"` → needs `t('chat:researchWorkbench.brandTitle')` (brand heading)
- Line 141: `"鑫运小龙虾投研助手"` → needs `t('chat:researchWorkbench.assistantSubtitle')` (assistant description)
- Line 153: `"+ 新对话"` → needs `t('chat:researchWorkbench.newChat')` (button text)
- Line 185: `"最近对话"` → needs `t('chat:researchWorkbench.recentChats')` (section heading)
- Line 186: `"继续你和 Agent 的最近会话"` → needs `t('chat:researchWorkbench.recentChatsDesc')` (section description)
- Line 225: `"点击继续这段对话"` → needs `t('chat:researchWorkbench.clickToContinue')` (chat item subtitle)
- Line 236: `"还没有历史对话，先开始一段新的交流吧。"` → needs `t('chat:researchWorkbench.noHistory')` (empty state text)
- Line 246: `"当前模式"` → needs `t('chat:researchWorkbench.currentMode')` (mode label)
- Line 260: `"Loaded:"` → needs `t('chat:researchWorkbench.loaded')` (loaded context prefix)
