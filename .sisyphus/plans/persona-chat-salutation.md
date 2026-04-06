# Persona Switch, Research Chat Panel, and Salutation Fixes

## TL;DR
> **Summary**: Fix three linked UX issues in the workspace shell: make switching from lanfeng/research mode back to clawx/classic mode route-safe, ensure clicking a research conversation opens the chat panel instead of leaving the feature/home page visible, and add a persisted UI-only salutation field under 我的 with default value `主人`.
> **Deliverables**:
> - Stable persona switch from research to classic without hang/blank screen
> - Deterministic research conversation click behavior that renders the right-side chat panel
> - Editable salutation setting persisted through the existing settings flow
> - Unit + E2E regression coverage for all three issues
> **Effort**: Medium
> **Parallel**: YES - 2 waves
> **Critical Path**: Reproduce regressions -> persona switch fix -> research chat click fix -> salutation persistence/UI -> final verification

## Context
### Original Request
- Fix three issues:
  1. Switching workspace mode from 鑫运小龙虾 / lanfeng back to classic hangs and page fails to render normally.
  2. In 鑫运小龙虾 research mode, clicking a conversation does not show the chat panel on the right and instead still shows the home/feature page.
  3. Under 我的, add a salutation feature, defaulting to `主人`, editable by the user.

### Interview Summary
- Salutation scope is **UI-only**.
- Do **not** propagate salutation into AI context, prompts, or identity files.
- Use the existing settings persistence path rather than inventing a new profile system.

### Metis Review (gaps addressed)
- Canonical safe route is required when leaving research mode; default this plan to **classic `/chat`** after switching from lanfeng to clawx.
- Persona-switch bug and research-conversation-click bug must be reproduced and fixed independently first; do not assume one root cause.
- Salutation persistence must explicitly handle existing users whose persisted settings do not yet contain a `salutation` field.

## Work Objectives
### Core Objective
Repair persona/routing behavior so mode switches and conversation selection always land on a valid, rendered screen, and add a small persisted salutation preference in the existing profile/settings UI.

### Deliverables
- Updated persona-switch flow using a canonical classic-mode destination when exiting research mode
- Updated research conversation selection flow that opens the chat panel deterministically
- New `salutation` field in settings store and settings UI with default `主人`
- Updated unit tests and Playwright regression specs

### Definition of Done (verifiable conditions with commands)
- `pnpm test -- tests/unit/stores.test.ts -t "salutation"` passes.
- `pnpm run test:e2e -- tests/e2e/settings-workspace-persona.spec.ts -g "switching from lanfeng to clawx lands on a valid classic route"` passes.
- `pnpm run test:e2e -- tests/e2e/<new-or-updated-research-chat-spec>.spec.ts -g "clicking a research conversation opens the chat panel"` passes.
- `pnpm lint` passes.
- `pnpm typecheck` passes.

### Must Have
- Root-cause-first regression reproduction before implementation.
- Symmetric persona switch behavior: switching to lanfeng and switching back to clawx must both end on valid routes.
- A single source of truth for research conversation click behavior: if the chat panel is route-driven, clicking a conversation must navigate to that route; if it is state-driven, the route must still resolve to the panel rendering path. This plan defaults to **coordinated URL + selection-state update**.
- Salutation stored in `useSettingsStore` and persisted via the existing `/api/settings` path.
- Missing persisted salutation must hydrate as `主人` for existing users.

### Must NOT Have (guardrails, AI slop patterns, scope boundaries)
- Do not redesign the overall workspace architecture.
- Do not broaden this into a generic profile system.
- Do not inject salutation into `resources/context/*.md`, prompts, or backend agent identity.
- Do not perform broad navigation refactors beyond the routes directly needed to make persona switching and conversation selection deterministic.
- Do not change unrelated branding copy.

## Verification Strategy
> ZERO HUMAN INTERVENTION — all verification is agent-executed.
- Test decision: tests-after for route/render regressions, plus unit coverage for settings persistence/defaulting
- QA policy: every task has agent-executed scenarios with exact selectors/routes/assertions
- Evidence: `.sisyphus/evidence/task-{N}-{slug}.{ext}`

## Execution Strategy
### Parallel Execution Waves
> Wave 1 isolates reproductions and data-flow confirmation; Wave 2 implements/fixes in dependency order.

Wave 1: regression reproduction + route/state ownership confirmation
Wave 2: persona switch fix, research chat click fix, salutation store/UI/test changes

### Dependency Matrix (full, all tasks)
- Task 1 -> blocks 2, 3
- Task 2 -> blocks 4
- Task 3 -> blocks 5
- Task 4 -> blocks 6
- Task 5 -> blocks 6
- Task 6 -> final verification

### Agent Dispatch Summary (wave -> task count -> categories)
- Wave 1 -> 3 tasks -> unspecified-high / visual-engineering
- Wave 2 -> 3 tasks -> unspecified-high / visual-engineering / quick

## TODOs
> Implementation + Test = ONE task. Never separate.
> EVERY task MUST have: Agent Profile + Parallelization + QA Scenarios.

- [x] 1. Reproduce and pin down the research-to-classic persona switch failure

  **What to do**: Trace the full flow from `setWorkspacePersona('clawx')` in settings/profile to route/layout selection in `src/App.tsx` and backend persona refresh in `electron/api/routes/settings.ts` and `electron/utils/openclaw-workspace.ts`. Confirm whether the failure is caused by staying on a research-only route, by delayed workspace-context refresh, or by both. Add/adjust a Playwright regression spec that starts in lanfeng mode, switches to clawx from settings, and proves the current broken behavior before the fix.
  **Must NOT do**: Do not apply fixes before reproducing the failure. Do not bundle research-conversation fixes into this task.

  **Recommended Agent Profile**:
  - Category: `unspecified-high` — Reason: debugging route/layout/state interaction across renderer + Electron settings refresh
  - Skills: [`superpowers/systematic-debugging`] — root cause first; [`superpowers/verification-before-completion`] — prove failure and later prove fix
  - Omitted: [`superpowers/test-driven-development`] — Playwright regression is required, but the broader debugging discipline matters more here

  **Parallelization**: Can Parallel: NO | Wave 1 | Blocks: 2, 3 | Blocked By: none

  **References** (executor has NO interview context — be exhaustive):
  - Pattern: `src/App.tsx` — conditional layout/rendering and research-mode route redirects
  - Pattern: `src/pages/Settings/index.tsx` — persona switch controls; lanfeng path navigates, clawx path currently does not
  - Pattern: `src/stores/settings.ts` — persisted workspacePersona state and setter flow
  - Pattern: `electron/api/routes/settings.ts` — workspacePersona persistence + refresh trigger
  - Pattern: `electron/utils/openclaw-workspace.ts` — persona-context merge/retry behavior and likely hang contributor
  - Test: `tests/e2e/settings-workspace-persona.spec.ts` — existing settings-based workspace persona E2E pattern
  - Test: `tests/e2e/setup-workspace-persona.spec.ts` — route expectation after choosing lanfeng during setup

  **Acceptance Criteria** (agent-executable only):
  - [ ] A Playwright spec or test case exists that reproduces the current broken lanfeng -> clawx transition before the fix.
  - [ ] The regression captures exact expected destination URL and exact selectors proving classic mode rendered.
  - [ ] Root-cause notes identify whether invalid route retention, delayed context refresh, or both are responsible.

  **QA Scenarios** (MANDATORY — task incomplete without these):
  ```
  Scenario: Reproduce broken switch from research to classic
    Tool: Playwright
    Steps: Launch app, enter lanfeng mode, navigate to settings/profile, switch to clawx, observe current route and rendered layout.
    Expected: Before the fix, test fails because classic-safe content does not render or route remains invalid.
    Evidence: .sisyphus/evidence/task-1-persona-switch-failure.txt

  Scenario: Isolate invalid-route condition
    Tool: Playwright
    Steps: Repeat the switch while starting from a research-only route (feature/profile-side path), capture final URL after toggle.
    Expected: Evidence clearly shows whether the app stays on a research-only path after state flips to clawx.
    Evidence: .sisyphus/evidence/task-1-persona-route.txt
  ```

  **Commit**: YES | Message: `test(persona): reproduce research-to-classic switch regression` | Files: `tests/e2e/settings-workspace-persona.spec.ts` or new related spec

- [x] 2. Make switching from lanfeng to clawx route-safe and render-safe

  **What to do**: Implement the narrowest fix that guarantees switching to clawx lands on a valid classic route. This plan defaults to redirecting to `/chat` immediately after the state change to `clawx`, while preserving any additional renderer-side guard needed in `src/App.tsx` so research-only URLs cannot survive into classic mode. If investigation proves `openclaw-workspace.ts` retry behavior contributes to perceived hanging, constrain the user-facing route/render path so UI is not blocked by background persona refresh.
  **Must NOT do**: Do not restart the gateway unless investigation proves it is necessary. Do not refactor unrelated routes.

  **Recommended Agent Profile**:
  - Category: `unspecified-high` — Reason: bug fix spans route ownership and renderer/Electron coordination
  - Skills: [`superpowers/systematic-debugging`] — implement only the confirmed root-cause fix
  - Omitted: [`superpowers/dispatching-parallel-agents`] — this is tightly coupled to Task 1 findings

  **Parallelization**: Can Parallel: NO | Wave 2 | Blocks: 6 | Blocked By: 1

  **References**:
  - Pattern: `src/pages/Settings/index.tsx` — current persona toggle handler asymmetry
  - Pattern: `src/App.tsx` — route redirects when `isResearchMode` is true; likely place for symmetric exit guard
  - Pattern: `src/components/layout/MainLayout.tsx` — canonical classic workspace shell
  - Pattern: `tests/e2e/settings-workspace-persona.spec.ts` — expected selector/assertion style

  **Acceptance Criteria** (agent-executable only):
  - [ ] After switching from lanfeng to clawx, the URL resolves to `/chat` (or the exact chosen classic canonical route if implementation proves another route is required).
  - [ ] Classic layout content is visible and research-only content is absent.
  - [ ] The regression spec from Task 1 now passes.

  **QA Scenarios** (MANDATORY — task incomplete without these):
  ```
  Scenario: Switching from research to classic lands on classic chat
    Tool: Playwright
    Steps: Enter lanfeng mode, navigate to settings/profile, click classic/clawx persona option.
    Expected: URL is `/chat` (or chosen canonical classic route), classic workspace visible, no hang/blank state.
    Evidence: .sisyphus/evidence/task-2-persona-switch-success.txt

  Scenario: Reload after switching keeps classic-safe route behavior
    Tool: Playwright
    Steps: Switch to clawx, reload the app/window, verify workspace still renders in classic mode.
    Expected: Persisted persona is clawx and UI does not fall back into research-only route/layout.
    Evidence: .sisyphus/evidence/task-2-persona-reload.txt
  ```

  **Commit**: YES | Message: `fix(persona): make lanfeng-to-clawx switching route-safe` | Files: `src/pages/Settings/index.tsx`, `src/App.tsx`, any tightly related test files

- [x] 3. Reproduce and pin down the research conversation click bug

  **What to do**: Trace conversation click handling from the research workbench/sidebar into chat session selection and route rendering. Confirm whether clicking a conversation only updates selection state without navigating to the route that renders the chat panel, or whether the route changes but the right-side panel rendering condition remains tied to the feature/home page. Add/update a Playwright regression that clicks a seeded conversation in research mode and proves the current bug.
  **Must NOT do**: Do not fix by manually forcing a render in two places. Do not guess ownership between URL and state.

  **Recommended Agent Profile**:
  - Category: `visual-engineering` — Reason: renderer layout/routing/panel behavior in a user-visible workbench shell
  - Skills: [`superpowers/systematic-debugging`] — isolate route-vs-state root cause
  - Omitted: [`frontend-ui-ux`] — issue is behavior/state, not visual design

  **Parallelization**: Can Parallel: YES | Wave 1 | Blocks: 5 | Blocked By: none

  **References**:
  - Pattern: `src/components/layout/ResearchWorkbenchLayout.tsx` — research workbench shell and route container
  - Pattern: `src/App.tsx` — research routes and chat/feature route selection
  - Pattern: `src/pages/Chat/index.tsx` — chat page rendering contract
  - Pattern: relevant chat/session store files under `src/stores/` — current session selection and history loading
  - Test: `tests/e2e/main-navigation.spec.ts` — sidebar navigation assertions with `data-testid`
  - Test: any existing chat/session E2E files under `tests/e2e/` — match session click/assertion patterns if present

  **Acceptance Criteria** (agent-executable only):
  - [ ] A regression test exists that fails before the fix because clicking a research conversation leaves the feature/home placeholder visible.
  - [ ] Root-cause notes identify whether the missing piece is route navigation, selection-state propagation, or render gating.

  **QA Scenarios** (MANDATORY — task incomplete without these):
  ```
  Scenario: Reproduce conversation click showing home instead of chat
    Tool: Playwright
    Steps: Launch in lanfeng mode, open workbench with existing conversations, click one conversation from the list.
    Expected: Before the fix, right-side chat panel does not render and home/feature content remains visible.
    Evidence: .sisyphus/evidence/task-3-research-chat-failure.txt

  Scenario: Capture URL + selection-state mismatch
    Tool: Playwright
    Steps: After clicking a conversation, inspect URL and visible panel markers/test IDs.
    Expected: Evidence identifies whether state changed without route, or route changed without chat panel rendering.
    Evidence: .sisyphus/evidence/task-3-research-chat-route.txt
  ```

  **Commit**: YES | Message: `test(chat): reproduce research conversation panel regression` | Files: new or updated `tests/e2e/*research*chat*.spec.ts`

- [x] 4. Make research conversation clicks open the chat panel deterministically

  **What to do**: Implement a single ownership model for research conversation clicks. Default in this plan: clicking a conversation must both set the active session and navigate to the route that renders the research chat panel, so reload/share/back behavior stays stable. Ensure the feature/home page is not shown after a conversation click when a concrete conversation was selected.
  **Must NOT do**: Do not maintain competing sources of truth where some clicks are state-only and others are route-only.

  **Recommended Agent Profile**:
  - Category: `visual-engineering` — Reason: user-visible route/panel behavior in React shell
  - Skills: [`superpowers/systematic-debugging`]
  - Omitted: [`superpowers/brainstorming`] — design decision is already made in the plan

  **Parallelization**: Can Parallel: NO | Wave 2 | Blocks: 6 | Blocked By: 3

  **References**:
  - Pattern: `src/components/layout/ResearchWorkbenchLayout.tsx`
  - Pattern: `src/App.tsx`
  - Pattern: `src/pages/Chat/index.tsx`
  - Pattern: current chat/session state under `src/stores/`
  - Test: regression spec created in Task 3

  **Acceptance Criteria** (agent-executable only):
  - [ ] Clicking a conversation in research mode results in the chat panel route being active.
  - [ ] The right-side chat panel becomes visible.
  - [ ] Home/feature placeholder content is absent once a concrete conversation is selected.
  - [ ] The Task 3 regression spec now passes.

  **QA Scenarios** (MANDATORY — task incomplete without these):
  ```
  Scenario: Conversation click opens research chat panel
    Tool: Playwright
    Steps: In lanfeng mode, click a known conversation in the workbench session list.
    Expected: Chat panel is visible on the right, selected conversation content/identifier is present, home/feature placeholder is hidden.
    Evidence: .sisyphus/evidence/task-4-research-chat-success.txt

  Scenario: Reload preserves conversation-open route behavior
    Tool: Playwright
    Steps: Open a conversation, reload the page/window, confirm route and panel still represent a valid chat view.
    Expected: No fallback to feature/home page for an already selected valid conversation route.
    Evidence: .sisyphus/evidence/task-4-research-chat-reload.txt
  ```

  **Commit**: YES | Message: `fix(chat): open research conversations in the chat panel` | Files: route/layout/session handler files + regression spec

- [x] 5. Add persisted UI-only salutation to settings/profile

  **What to do**: Add `salutation` to the existing settings state with default `主人`, persisted through the current settings mechanism. Surface it in the Settings UI that is already rendered under `/profile` (我的). Handle hydration for existing persisted settings that do not yet have this field: UI must display `主人` rather than `undefined` or empty. Decide and enforce empty-value behavior: this plan defaults to **trim input and fall back to `主人` when saved empty**.
  **Must NOT do**: Do not create a separate profile store or backend profile domain. Do not push this value into AI context.

  **Recommended Agent Profile**:
  - Category: `quick` — Reason: bounded state + form field enhancement in an existing settings page
  - Skills: [`superpowers/verification-before-completion`] — verify persistence/defaulting
  - Omitted: [`superpowers/systematic-debugging`] — smaller contained enhancement, not an unknown failure

  **Parallelization**: Can Parallel: YES | Wave 2 | Blocks: 6 | Blocked By: none

  **References**:
  - Pattern: `src/stores/settings.ts` — existing persisted settings fields and setter style
  - Pattern: `src/pages/Settings/index.tsx` — current settings UI structure and form control conventions
  - Pattern: `src/pages/ResearchWorkbench/ProfilePage.tsx` — 我的 page wrapper
  - Test: `tests/unit/stores.test.ts` — store persistence/unit style
  - Test: `tests/e2e/settings-workspace-persona.spec.ts` — settings UI + persistence E2E style

  **Acceptance Criteria** (agent-executable only):
  - [ ] New users and existing users without a stored salutation both see `主人`.
  - [ ] Editing salutation to a concrete value persists across reload.
  - [ ] Clearing the field and saving/store-updating falls back to `主人`.
  - [ ] No AI-context or prompt files are changed.

  **QA Scenarios** (MANDATORY — task incomplete without these):
  ```
  Scenario: Salutation defaults to 主人 for existing state
    Tool: Vitest / Playwright
    Steps: Load settings with no persisted salutation, open 我的/profile settings.
    Expected: Field/value shown as `主人`.
    Evidence: .sisyphus/evidence/task-5-salutation-default.txt

  Scenario: Salutation persists and reloads
    Tool: Playwright
    Steps: Enter a salutation like `老板`, save or blur according to existing settings pattern, reload app/page.
    Expected: Field still shows `老板` after reload.
    Evidence: .sisyphus/evidence/task-5-salutation-persist.txt
  ```

  **Commit**: YES | Message: `feat(settings): add persisted salutation field` | Files: `src/stores/settings.ts`, `src/pages/Settings/index.tsx`, related tests

- [x] 6. Run focused regressions, then broad validation

  **What to do**: Run the targeted unit and E2E commands for the three fixes first, then run `pnpm lint` and `pnpm typecheck`. If any failure appears, fix before closing the task.
  **Must NOT do**: Do not stop after only one happy-path test. Do not skip lint/typecheck.

  **Recommended Agent Profile**:
  - Category: `unspecified-high` — Reason: cross-cutting validation over multiple changed areas
  - Skills: [`superpowers/verification-before-completion`] — final proof before claiming completion
  - Omitted: [`superpowers/requesting-code-review`] — formal review comes in final verification wave

  **Parallelization**: Can Parallel: NO | Wave 2 | Blocks: final verification | Blocked By: 2, 4, 5

  **References**:
  - Test: `tests/unit/stores.test.ts`
  - Test: `tests/e2e/settings-workspace-persona.spec.ts`
  - Test: Task 3/4 research chat regression spec
  - Command: `pnpm lint`
  - Command: `pnpm typecheck`

  **Acceptance Criteria** (agent-executable only):
  - [ ] Targeted persona-switch E2E passes.
  - [ ] Targeted research-chat E2E passes.
  - [ ] Targeted salutation unit/E2E coverage passes.
  - [ ] `pnpm lint` exits 0.
  - [ ] `pnpm typecheck` exits 0.

  **QA Scenarios** (MANDATORY — task incomplete without these):
  ```
  Scenario: Focused regression suite passes
    Tool: Bash
    Steps: Run the exact targeted Vitest and Playwright commands added by this work.
    Expected: All targeted regressions pass with 0 failures.
    Evidence: .sisyphus/evidence/task-6-targeted-validation.txt

  Scenario: Broad static validation passes
    Tool: Bash
    Steps: Run `pnpm lint` then `pnpm typecheck`.
    Expected: Both commands exit 0.
    Evidence: .sisyphus/evidence/task-6-static-validation.txt
  ```

  **Commit**: YES | Message: `test: verify persona, chat, and salutation regressions` | Files: test files only if additional assertion adjustments are required

## Final Verification Wave (MANDATORY — after ALL implementation tasks)
> 4 review agents run in PARALLEL. ALL must APPROVE. Present consolidated results to user and get explicit "okay" before completing.
> **Do NOT auto-proceed after verification. Wait for user's explicit approval before marking work complete.**
> **Never mark F1-F4 as checked before getting user's okay.** Rejection or user feedback -> fix -> re-run -> present again -> wait for okay.
- [x] F1. Plan Compliance Audit — oracle
- [x] F2. Code Quality Review — unspecified-high
- [x] F3. Real Manual QA — unspecified-high (+ playwright if UI)
- [x] F4. Scope Fidelity Check — deep

## Commit Strategy
- `test(persona): reproduce research-to-classic switch regression`
- `fix(persona): make lanfeng-to-clawx switching route-safe`
- `test(chat): reproduce research conversation panel regression`
- `fix(chat): open research conversations in the chat panel`
- `feat(settings): add persisted salutation field`
- `test: verify persona, chat, and salutation regressions`

## Success Criteria
- Leaving research mode never strands the user on an invalid or blank route.
- Clicking a research conversation always results in a visible chat panel, not the feature/home placeholder.
- 我的/profile includes an editable salutation field with stable default/hydration behavior.
- All new behavior is covered by targeted automated regressions and broad static validation.
