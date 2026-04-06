# Learnings - persona-chat-salutation

## Task 1: Persona Switch Reproduction

### Root Cause Confirmed
- **Asymmetry in `src/pages/Settings/index.tsx`** (lines ~554-573):
  - `lanfeng` button: `setWorkspacePersona('lanfeng')` + `navigate('/feature')` ✓
  - `clawx` button: ONLY `setWorkspacePersona('clawx')` — NO navigation ✗
- When switching to clawx, URL stays on whatever route you're on (e.g. `/feature` or `/settings`)
- Classic layout renders but `/feature` is NOT a valid classic route → blank/invalid content

### Route Maps
**Classic routes** (App.tsx ~219-227): `/`, `/models`, `/agents`, `/channels`, `/skills`, `/cron`, `/settings/*`
**Research routes** (App.tsx ~203-212): `/` → redirects to `/feature`, `/chat`, `/feature`, `/channels`, `/skills`, `/cron`, `/profile`, `/guide`

### Test Evidence
- `tests/e2e/settings-workspace-persona.spec.ts` — new test "switching from lanfeng to clawx lands on a valid classic route" (lines 37-70)
- Evidence files: `.sisyphus/evidence/task-1-persona-switch-failure.txt`, `.sisyphus/evidence/task-1-persona-route.txt`

### Pre-existing Issues Noted
- Original test (line 7) uses `/Classic|基础模式/` but translation is "经典模式" — pre-existing test bug
- Several LSP errors in unrelated files are pre-existing (not caused by our changes)

## Task 2: Fix Applied

### Fix Applied
- **File**: `src/pages/Settings/index.tsx` line 558
- **Change**: Added `navigate('/')` after `setWorkspacePersona('clawx')` in the clawx button onClick handler
- **Before**: `onClick={() => setWorkspacePersona('clawx')}`
- **After**: `onClick={() => { setWorkspacePersona('clawx'); navigate('/'); }}`

### Verification
- Build: `pnpm run build:vite` passes ✓
- Regression test: `pnpm exec playwright test tests/e2e/settings-workspace-persona.spec.ts -g "switching from lanfeng to clawx"` → **PASSES (2.6s)**

### Note on `/` vs `/chat`
- Classic canonical route is `/` (which maps to Chat page in classic mode)
- Using `navigate('/')` not `navigate('/chat')` because the existing test expects `/#/$.`

## Task 3: Research Conversation Click Bug (REPRODUCED, NOT FIXED)

### Root Cause Identified
**Category (a)**: Clicking a conversation updates selection state AND navigates to /chat, but App.tsx useEffect redirects back to /feature.

**Location**: `src/App.tsx` lines 149-156 — useEffect that redirects /chat to /feature when no ?new=1 or ?prefill params.

**Problem**: ResearchWorkbenchLayout.tsx click handler calls `navigate('/chat')` without query params, triggering the redirect.

**Why "+ 新对话" works**: It navigates to `/chat?new=1` which bypasses the redirect.

### Bug Evidence
- New test: `tests/e2e/research-chat-panel.spec.ts`
- Test 1 "clicking a conversation..." **FAILS** (proves bug)
- Test 2 "research mode /chat without params redirects to /feature" **PASSES** (root cause)
- Test 3 "research mode /chat?new=1 preserves route" **PASSES** (why + button works)

### Evidence Files
- `.sisyphus/evidence/task-3-research-chat-failure.txt`
- `.sisyphus/evidence/task-3-research-chat-route.txt`

### Key Insight
This is DIFFERENT from Task 1:
- Task 1: Missing navigate after persona switch
- Task 3: Overzealous redirect in App.tsx useEffect

## Task 3: Fix Applied

### Changes Made

**1. `src/components/layout/ResearchWorkbenchLayout.tsx` (line 205)**
- Changed: `navigate('/chat')` → `navigate('/chat?session=${session.key}')`
- This ensures the conversation click includes a session param that bypasses the redirect

**2. `src/App.tsx` (line 153)**
- Changed: `if (params.has('prefill') || params.has('new')) return;`
- To: `if (params.has('prefill') || params.has('new') || params.has('session')) return;`
- This allows the redirect guard to pass when a session param is present

**3. `tests/e2e/research-chat-panel.spec.ts` (line 4)**
- Updated test title and URL expectations to reflect fixed behavior
- Now tests: clicking conversation navigates to `/chat?session=<key>` and stays on `/chat`

### Verification
- Regression test: `pnpm run test:e2e -- tests/e2e/research-chat-panel.spec.ts` → **ALL 3 PASS** (9.8s)
- All tests in the file pass (the fixed test, the root cause test, and the + button test)

### Key Insight
- The fix is NARROW: we didn't redesign routing architecture
- We just ensured clicking a conversation includes `?session=<key>` which the existing guard allows
- This is consistent with how the + button uses `?new=1` to bypass the same guard
