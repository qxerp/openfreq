# Chat, I18n, and Learning Materials Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Make chat use editable assistant name and salutation in conversations, fully localize Settings labels in Chinese, and implement local-file upload as learning material for the research assistant.

**Architecture:** Three independent work streams: (1) wire existing `researchAssistantName` and `salutation` settings into the chat prompt context via host-api, (2) replace hardcoded Settings labels with i18n keys and add missing translations, (3) simplify the cultivate section to only local-file upload and copy files into app-managed learning-materials storage.

**Tech Stack:** React 19, Zustand, TypeScript, i18n, Electron IPC, host-api route pattern, Electron dialog API.

---

## TL;DR

> **Summary:** Chat prompt context now includes the user's editable assistant name and salutation; Settings labels are fully localized; uploaded learning files are copied into app-managed storage and available as context for the research assistant.

> **Deliverables:**
> - Chat prompt enriched with `researchAssistantName` + `salutation`
> - All Settings/Setup labels using i18n with Chinese translations
> - "培养我的小龙虾" simplified to file upload only; files copied to managed storage

> **Effort:** Large
> **Parallel:** YES — 2 waves
> **Critical Path:** Wave-1 (chat prompt, i18n gaps) → Wave-2 (upload backend, FeaturePage cleanup)

---

## Work Objectives

### Core Objective

Make the research assistant feel personalized (name + salutation in chat) and fully localized, and allow users to teach the assistant by uploading local documents.

### Must Have

- `researchAssistantName` and `salutation` appear in chat prompt/system context, not just UI labels
- All visible labels in Settings page use `t('...')` i18n calls; Chinese translations exist for every key
- "培养我的小龙虾" section shows only the local-file upload card; selected files are copied to app-managed storage and tracked for later use in research conversations
- Skill-use prefill flow (fixed previously) continues to work: `/chat?prefill=...` → `?new=1` → stays on `/chat`

### Must NOT Have

- Do NOT add remote retrieval / NotebookLM-style cloud search
- Do NOT remove the existing editable name or file picker already added to FeaturePage
- Do NOT change the skill-use navigation behavior (already fixed)
- Do NOT add new stores — extend existing `settings.ts` or use file-system storage only
- Do NOT hardcode any visible strings in Settings, Setup, or ResearchWorkbenchLayout

---

## Verification Strategy

- Test decision: tests-after (unit tests for prompt injection, E2E for i18n and upload flow)
- QA policy: every task has agent-executed scenarios
- Evidence: `.sisyphus/evidence/task-{N}-{slug}.{ext}`

---

## Wave 1 — Foundation (Chat prompt + i18n)

### Task 1: Map and instrument chat prompt context

**Files to read first:**
- `src/lib/api-client.ts` — chat message construction and gateway RPC
- `src/stores/settings.ts` — `researchAssistantName` and `salutation` state
- `src/pages/ResearchWorkbench/FeaturePage.tsx` — current state of name editor
- `src/components/layout/ResearchWorkbenchLayout.tsx` — sidebar name display
- `electron/api/routes/` — any existing chat or context routes

**Goal:** Find where chat messages are sent to the gateway and add `researchAssistantName` + `salutation` as session/user context metadata. Use the existing `hostApiFetch` pattern or extend the chat route.

**Approach:** Add a `GET /api/settings/chat-context` endpoint (or extend existing settings route) that returns `{ researchAssistantName, salutation }`. Then, in the chat send path, include these as metadata in the message payload so the gateway sees them.

**Acceptance criteria:**
- [ ] `GET /api/settings/chat-context` (or equivalent) returns `{ researchAssistantName, salutation }` from the settings store
- [ ] Chat message send path includes these values in the payload sent to the gateway
- [ ] `pnpm typecheck` passes with zero new errors
- [ ] `pnpm test -- tests/unit/` passes

**QA Scenarios:**
```
Scenario: Chat context endpoint returns name and salutation
  Tool: Bash
  Steps: curl -s http://127.0.0.1:18789/api/settings/chat-context
  Expected: JSON with researchAssistantName and salutation fields, values match settings store
  Evidence: .sisyphus/evidence/task-1-chat-context.{json,txt}
```

### Task 2: Settings i18n — find all hardcoded labels

**Files to read:**
- `src/pages/Settings/index.tsx` — scan for hardcoded Chinese or English strings in JSX
- `src/pages/Setup/index.tsx` — scan for hardcoded labels
- `src/components/layout/ResearchWorkbenchLayout.tsx` — scan for hardcoded labels
- `src/i18n/locales/zh/settings.json` — existing translations
- `src/i18n/locales/en/settings.json` — existing English keys
- `src/i18n/locales/zh/setup.json` — existing setup translations

**Goal:** Produce a complete list of hardcoded strings that need i18n. Group by page/component and by namespace.

**Approach:** Read each file, grep for hardcoded visible strings (labels, headings, descriptions, button text, placeholder text) that are NOT already wrapped in `t('...')`. Record the exact string, the file path, and the line number.

**Output:** Write findings to `.sisyphus/evidence/task-2-i18n-gaps.md` in this format:
```
## src/pages/Settings/index.tsx
- Line 45: hardcoded "Salutation" → needs t('settings:general.salutation')
- Line 67: hardcoded "主人" → already localized? check
...
```

### Task 3: Settings i18n — add missing translations

**Files to read:**
- Output from Task 2
- `src/i18n/locales/zh/settings.json`
- `src/i18n/locales/en/settings.json`

**Goal:** For each hardcoded string identified in Task 2, add the translation key to both locale files and replace the hardcoded string in the source file with `t('key')`.

**Approach:** Add keys under appropriate namespaces (e.g., `general.*`, `gateway.*`, `appearance.*`). Match existing naming conventions in the locale files.

**Acceptance criteria:**
- [ ] Every visible hardcoded string in Settings, Setup, and ResearchWorkbenchLayout is replaced with a `t('...')` call
- [ ] Both `zh/settings.json` and `en/settings.json` contain entries for every new key
- [ ] `pnpm typecheck` passes with zero new errors
- [ ] `pnpm run test:e2e -- tests/e2e/settings-workspace-persona.spec.ts` passes (locale-aware labels checked)

**QA Scenarios:**
```
Scenario: Settings page shows Chinese labels when language is zh
  Tool: Playwright
  Steps: Navigate to Settings, switch language to 中文, reload Settings page
  Expected: All section headings, labels, and descriptions display in Chinese
  Evidence: .sisyphus/evidence/task-3-settings-i18n-zh.png

Scenario: Settings page shows English labels when language is en
  Tool: Playwright
  Steps: Navigate to Settings, switch language to English, reload Settings page
  Expected: All section headings, labels, and descriptions display in English
  Evidence: .sisyphus/evidence/task-3-settings-i18n-en.png
```

---

## Wave 2 — Upload Backend + FeaturePage Cleanup

### Task 4: Add learning-materials storage directory + host-api route

**Files to read:**
- `electron/utils/store.ts` — existing AppSettings pattern
- `electron/api/routes/` — existing route structure (e.g., `settings.ts`, `skills.ts`)
- `electron/main/ipc-handlers.ts` — existing IPC handler registration
- `src/lib/host-api.ts` — existing hostApiFetch pattern

**Goal:** Create `POST /api/learning-materials/upload` endpoint that: (1) receives a file buffer, (2) copies it to an app-managed `learning-materials/` directory under the user data path, (3) returns metadata `{ id, name, size, path }` and persists the list in `electron/utils/store.ts`.

**Approach:**
1. Add `learningMaterials: { id: string; name: string; size: number; localPath: string; addedAt: string }[]` to `AppSettings` interface and defaults
2. Create `electron/api/routes/learning-materials.ts` with `POST /upload` and `GET /list` handlers
3. Register the route in the main API router
4. Add `hostApiFetch`-based client function in `src/lib/host-api.ts`
5. Add `setLearningMaterials` action to `src/stores/settings.ts`

**Acceptance criteria:**
- [ ] `POST /api/learning-materials/upload` accepts multipart file data and returns `{ id, name, size, localPath }`
- [ ] File is copied to `{USER_DATA}/learning-materials/{uuid}/{original_filename}`
- [ ] `GET /api/learning-materials/list` returns the persisted array
- [ ] Settings store has `learningMaterials` array and `setLearningMaterials` action
- [ ] `pnpm typecheck` passes with zero new errors
- [ ] `electron/utils/store.ts` updated without removing existing fields

**QA Scenarios:**
```
Scenario: Upload a text file via API
  Tool: Bash
  Steps: |
    curl -s -X POST http://127.0.0.1:18789/api/learning-materials/upload \
      -F "file=@README.md"
  Expected: 200 with JSON { id, name, size, localPath } — file exists at localPath
  Evidence: .sisyphus/evidence/task-4-upload-success.{json,txt}

Scenario: Upload rejects oversize file
  Tool: Bash
  Steps: |
    curl -s -X POST http://127.0.0.1:18789/api/learning-materials/upload \
      -F "file=@verylargefile.bin"
  Expected: 413 or appropriate error
  Evidence: .sisyphus/evidence/task-4-upload-oversize.{json,txt}

Scenario: List returns previously uploaded files
  Tool: Bash
  Steps: curl -s http://127.0.0.1:18789/api/learning-materials/list
  Expected: JSON array of uploaded file metadata
  Evidence: .sisyphus/evidence/task-4-list.{json,txt}
```

### Task 5: FeaturePage — wire upload + simplify cultivate section

**Files to read:**
- `src/pages/ResearchWorkbench/FeaturePage.tsx` — current state after editable name and file picker additions
- `src/lib/host-api.ts` — existing `hostApiFetch` API client
- `src/stores/settings.ts` — `learningMaterials` and `setLearningMaterials`

**Goal:** Simplify "培养我的小龙虾" to only the file-upload card. Remove hardcoded learning-cards. Wire the existing file picker to call the upload API and update the settings store. Show the list of uploaded files below the card.

**Step 1: Remove hardcoded learning cards**
- Delete the `learningCards` array constant
- Delete the grid rendering of `learningCards.map(...)` cards

**Step 2: Wire file picker to upload**
- In `handleFileChange`, for each selected file:
  1. `hostApiFetch('/api/learning-materials/upload', { method: 'POST', formData: ... })`
  2. On success, collect the returned metadata
  3. Call `setLearningMaterials([...existing, ...newItems])`

**Step 3: Show uploaded files list**
- Read `learningMaterials` from settings store
- Display below the upload card as a simple file-name list with remove button (calls `setLearningMaterials` without the removed item)

**Step 4: Add loading state**
- Show spinner/disabled state on the upload card while files are uploading

**Acceptance criteria:**
- [ ] "培养我的小龙虾" section shows only the file upload card and a list of uploaded files
- [ ] Clicking the card opens the file picker; selected files are uploaded and appear in the list below
- [ ] Uploaded files persist across page reload (via settings store → electron store)
- [ ] Remove button on each file removes it from the list
- [ ] `pnpm typecheck` passes with zero new errors
- [ ] E2E test: file upload and display works end-to-end

**QA Scenarios:**
```
Scenario: Upload a PDF and see it in the list
  Tool: Playwright
  Steps: |
    1. Navigate to /feature
    2. Click 选择本地文件 card
    3. Select a test PDF
    4. Wait for upload to complete
  Expected: File name appears in the uploaded files list below the card
  Evidence: .sisyphus/evidence/task-5-upload-list.{png,txt}

Scenario: Remove a file from the list
  Tool: Playwright
  Steps: |
    1. Navigate to /feature
    2. Click X button next to an uploaded file
  Expected: File removed from list; file deleted from learning-materials storage
  Evidence: .sisyphus/evidence/task-5-remove-file.{png,txt}

Scenario: Page reload preserves uploaded file list
  Tool: Playwright
  Steps: |
    1. Upload a file
    2. Reload the page
    3. Navigate back to /feature
  Expected: Previously uploaded file still listed
  Evidence: .sisyphus/evidence/task-5-persist.{png,txt}
```

### Task 6: Learn button on each uploaded file card

**Files to read:**
- Task 5 output (FeaturePage.tsx after Task 5)

**Goal:** Each uploaded file in the list has a "立即学习" (Learn) button that sends the file content to the chat context so the assistant can learn from it.

**Approach:** For text-based files (`.txt`, `.md`), read the content and inject it as a system prompt addition or chat message when "立即学习" is clicked. This can use the existing chat prefill mechanism: navigate to `/chat?new=1&learn={fileId}` and have the Chat page handle it.

**Note:** This is a Phase 1 implementation for text files. Binary files (PDF, DOCX) can show a " unsupported format" toast for now.

**Acceptance criteria:**
- [ ] "立即学习" button exists on each uploaded file list item
- [ ] Clicking it navigates to `/chat?new=1&learn={fileId}` (or equivalent)
- [ ] Chat page reads the file content and includes it in the conversation context
- [ ] `pnpm typecheck` passes

---

## Final Verification Wave

- [ ] F1: Plan compliance — all tasks done per spec
- [ ] F2: Code quality — no `any`, no `@ts-ignore`, no empty catch
- [ ] F3: E2E — upload flow, i18n, chat context all work
- [ ] F4: Scope fidelity — only intended files changed

---

## Commit Strategy

Commit after each wave:
1. `feat(chat): inject assistant name and salutation into chat context`
2. `feat(i18n): localize all Settings and Setup hardcoded labels`
3. `feat(learning): add learning-materials upload and storage`
4. `feat(feature): wire upload in FeaturePage and add learn action`
