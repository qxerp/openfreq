# AGENTS.md

## Overview

- This repo is an Electron desktop app with a React 19 + Vite + TypeScript renderer and Electron main-process backend.
- Package manager is `pnpm`, pinned via `package.json` `packageManager` to `pnpm@10.31.0`; prefer `corepack enable && corepack prepare` before install.
- App naming is mixed across the repo (`ClawX` and `FreqClaw`). Preserve the branding already used in the area you touch instead of normalizing it opportunistically.
- There is already project-specific guidance here; keep this file current when workflows or architecture change.
- Checked rule files: no `.cursor/rules/`, no `.cursorrules`, and no `.github/copilot-instructions.md` were present at repo root.

## Core Commands

| Task | Command |
|---|---|
| Install deps + bundled uv | `pnpm run init` |
| Start dev server | `pnpm dev` |
| Lint (auto-fix) | `pnpm lint` |
| Type-check | `pnpm typecheck` |
| Run all unit tests | `pnpm test` |
| Run all E2E tests | `pnpm run test:e2e` |
| Run E2E headed | `pnpm run test:e2e:headed` |
| Build renderer only | `pnpm run build:vite` |
| Full production build | `pnpm build` |
| Package current platform | `pnpm run package` |
| Comms replay metrics | `pnpm run comms:replay` |
| Refresh comms baseline | `pnpm run comms:baseline` |
| Compare comms baseline | `pnpm run comms:compare` |

## Single-Test Workflows

### Vitest

- Script is `pnpm test`, which expands to `vitest run`.
- Vitest config lives in `vitest.config.ts`; test files are `tests/unit/**/*.{test,spec}.{ts,tsx}` and run in `jsdom` with `tests/setup.ts`.
- Pass extra args through `pnpm` with `--`.

```bash
# one test file
pnpm test -- tests/unit/api-client.test.ts

# one test by name
pnpm test -- -t "returns user-facing message for permission error"

# one file plus one named test
pnpm test -- tests/unit/api-client.test.ts -t "returns user-facing message for permission error"

# one file at a line number (supported by Vitest)
pnpm test -- tests/unit/api-client.test.ts:66
```

### Playwright

- Script is `pnpm run test:e2e`, which expands to `pnpm run build:vite && playwright test`.
- Playwright config lives in `playwright.config.ts`; specs live in `tests/e2e/`.
- Extra args can be forwarded with `--`; this still runs the renderer build first.

```bash
# one spec file
pnpm run test:e2e -- tests/e2e/app-smoke.spec.ts

# one test by title grep
pnpm run test:e2e -- -g "shows the setup wizard on a fresh profile"

# one spec file plus one named test
pnpm run test:e2e -- tests/e2e/app-smoke.spec.ts -g "can skip setup"

# one spec at a line number
pnpm run test:e2e -- tests/e2e/app-smoke.spec.ts:10
```

- If you already built `dist/` and want to skip the build step during iteration, use Playwright directly: `pnpm exec playwright test tests/e2e/app-smoke.spec.ts -g "..."`.

## Repo Structure

- `src/`: renderer React app.
- `src/lib/api-client.ts` and `src/lib/host-api.ts`: the renderer's transport and host API boundary.
- `src/stores/`: Zustand stores and store action modules.
- `electron/`: Electron main-process code, gateway orchestration, IPC, services.
- `tests/unit/`: Vitest unit and integration-style tests.
- `tests/e2e/`: Playwright Electron smoke and workflow coverage.
- `scripts/`: packaging, bundling, comms replay, and utility scripts.

## Hard Architectural Rules

- Renderer code must go through `src/lib/host-api.ts` and `src/lib/api-client.ts` for backend calls.
- Do not add new direct `window.electron.ipcRenderer.invoke(...)` calls inside renderer pages/components; ESLint explicitly forbids this in `eslint.config.mjs`.
- Do not call local gateway/host HTTP endpoints directly from renderer with `fetch('http://127.0.0.1...')` or `fetch('http://localhost...')`; route through main-process proxies.
- Keep transport ownership in main/api-client. Renderer should not invent protocol switching logic.
- For OpenClaw Doctor actions, call the host route exposed by main; do not spawn CLI processes from the renderer.

## Code Style

### Imports

- Use ES modules, semicolons, and single quotes.
- Typical import order is: external packages, then `@/` aliases, then same-folder relative imports.
- Use path aliases from `tsconfig.json`: `@/*` for `src/*` and `@electron/*` for `electron/*`.
- Use `import type` / inline `type` imports for type-only usage when practical.
- Keep same-folder stylesheet/bootstrap imports relative, e.g. `./i18n`, `./styles/globals.css` in `src/main.tsx`.

### Formatting

- Follow the existing ESLint-driven style: 2-space indentation, trailing semicolons, concise object/property alignment.
- `pnpm lint` runs `eslint . --fix`; do not hand-format against the codebase style.
- Keep comments sparse. Existing code uses comments mainly for boundary explanations, fallback rationale, or test setup notes.

### TypeScript

- TypeScript is strict: `strict`, `noUnusedLocals`, `noUnusedParameters`, and `noFallthroughCasesInSwitch` are enabled.
- Prefer explicit type aliases/interfaces for public shapes and store contracts.
- Avoid `any`; ESLint warns on explicit `any`.
- Do not use `@ts-ignore`, `@ts-expect-error`, or `as any`.
- Use narrow unions for domain values (`'light' | 'dark' | 'system'`, etc.) and typed generics for API helpers.
- Non-null assertions exist in a few places (`document.getElementById('root')!`) but should stay minimal and justified.

### Naming

- React components and exported UI helpers use PascalCase.
- Hooks use `useX` naming.
- Zustand stores follow `useXStore` naming.
- Store state interfaces commonly end with `State`.
- Utility modules and filenames are generally kebab-case or lower-case words; React route/page files often export named components plus `export default` at the bottom.
- Keep domain wording consistent with the touched area (`ClawX`, `FreqClaw`, `lanfeng`, `workspacePersona`, etc.).

## React / Renderer Conventions

- Prefer function components with hooks; no class components were found.
- Tailwind utility classes are the default styling approach, often composed with `cn()` from `src/lib/utils.ts`.
- Shared UI primitives in `src/components/ui/` follow shadcn-style patterns; extend those instead of creating near-duplicates.
- Use `data-testid` for user-visible flows that need E2E coverage.
- If you make a user-visible UI change, add or update a Playwright spec in `tests/e2e/` in the same PR.

## State and API Patterns

- Zustand is the state layer; stores often expose state plus async actions together.
- Persisted stores use `zustand/middleware` `persist` when needed.
- Renderer-side HTTP access should use `hostApiFetch`; IPC-like calls should use `invokeIpc` / `invokeApi`.
- Reuse existing error normalization utilities (`normalizeAppError`, `AppError`, `toUserMessage`) instead of inventing ad hoc error mapping.

## Error Handling

- Prefer explicit normalization and user-facing messages over raw thrown strings.
- Empty `catch {}` is uncommon; when a catch intentionally ignores failures, leave a brief reason comment.
- Fail open only when the surrounding code already follows that pattern (for example transport fallback or local persistence fallback).
- Do not swallow transport, config, or permission errors silently in new code.

## Testing Guidance

- Unit tests use Vitest with `describe`/`it` and Testing Library where appropriate.
- E2E tests use Playwright's Electron fixture in `tests/e2e/fixtures/electron.ts`; reuse it instead of spinning up Electron ad hoc.
- For renderer/store tests, mock `window.electron` the same way `tests/setup.ts` does.
- When changing communication paths (gateway events, runtime send/receive, delivery, fallback), run `pnpm run comms:replay` and `pnpm run comms:compare`.

## Environment and Workflow Caveats

- `pnpm run init` runs `pnpm install` and then `pnpm run uv:download`.
- `pnpm lint` can briefly fail after `uv:download` with a temp-directory `ENOENT`; rerun lint after download completes.
- `pnpm install` may warn about ignored build scripts for optional deps like `@discordjs/opus` and `koffi`; those warnings are expected.
- In headless Linux environments, Electron dbus errors are expected; for E2E use a display server such as `xvfb-run -a pnpm run test:e2e`.
- `pnpm dev` starts the gateway automatically, but UI work can proceed while it is still connecting.

## Documentation Sync

- After functional or architecture changes, review `README.md`, `README.zh-CN.md`, and `README.ja-JP.md`.
- If behavior, workflows, settings, or UI changed, update the relevant docs in the same PR/commit.

## Agent Checklist

- Before editing: inspect nearby files and match local patterns.
- Before claiming completion: run targeted tests/typecheck/lint as appropriate.
- Before adding backend calls from renderer: verify the host-api/api-client path already exists or add it there first.
- Before shipping UI changes: ensure Playwright coverage exists or add it.
- Before touching comms flows: run the comms replay/compare commands.
