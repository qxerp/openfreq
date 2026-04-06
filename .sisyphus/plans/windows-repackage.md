# Fresh Windows Installer Repackage

## TL;DR
> **Summary**: Rebuild a fresh Windows installer from the current workspace using the repo’s canonical `package:win` flow, with bounded recovery for slow bundled-binary downloads and strict freshness verification.
> **Deliverables**:
> - Fresh `release/FreqClaw-win-x64.exe` generated from today’s workspace state
> - Evidence files proving pre/post artifact metadata and build logs
> - Failure evidence if packaging cannot complete
> **Effort**: Short
> **Parallel**: NO
> **Critical Path**: Preflight baseline -> Windows binary prep -> `pnpm run package:win` -> artifact freshness verification

## Context
### Original Request
- User wants the installer rebuilt because the existing Windows installer is from much earlier today and does not reflect today’s changes.

### Interview Summary
- No source-code edits are requested.
- Goal is operational: produce a fresh Windows installer from the current workspace.
- Existing stale installer in `release/` must not be mistaken for success.
- Repo-standard packaging entrypoint is `pnpm run package:win`.

### Metis Review (gaps addressed)
- Defined “fresh installer” as **new timestamp plus changed SHA256 hash** relative to any preexisting target installer.
- Added a dedicated preflight task to record baseline artifact state before packaging.
- Added explicit bounded retry policy for stalled bundled-binary downloads.
- Added failure-path verification for “package command succeeded but no fresh installer exists”.

## Work Objectives
### Core Objective
Produce a newly built Windows x64 installer from the current workspace state and prove it is fresher than any preexisting `release/FreqClaw-win-x64.exe`.

### Deliverables
- `release/FreqClaw-win-x64.exe`
- `.sisyphus/evidence/task-1-preflight.txt`
- `.sisyphus/evidence/task-2-binaries.txt`
- `.sisyphus/evidence/task-3-package-win.txt`
- `.sisyphus/evidence/task-4-installer-metadata.txt`

### Definition of Done (verifiable conditions with commands)
- `pnpm run package:win` exits successfully.
- `release/FreqClaw-win-x64.exe` exists after the run.
- The installer's last-write time is newer than the preflight baseline (or file did not exist at baseline).
- The installer's SHA256 differs from the preflight hash when a baseline installer existed.
- Evidence files capture the preflight state, binary-prep outcome, packaging log, and final installer metadata.

### Must Have
- Use the existing `package:win` script from `package.json`.
- Preserve and record preexisting artifact metadata before the build.
- Use only bounded recovery for stalled download prep.
- Fail closed if the installer is missing or stale after packaging.

### Must NOT Have (guardrails, AI slop patterns, scope boundaries)
- Do not edit source files, build scripts, or config.
- Do not bump version numbers.
- Do not publish releases or alter signing behavior.
- Do not treat a successful intermediate `pnpm run package` as full success.
- Do not delete the entire `release/` directory just to fake freshness.

## Verification Strategy
> ZERO HUMAN INTERVENTION — all verification is agent-executed.
- Test decision: none for source code; operational verification only
- QA policy: Every task includes concrete shell-verifiable checks and evidence capture
- Evidence: `.sisyphus/evidence/task-{N}-{slug}.txt`

## Execution Strategy
### Parallel Execution Waves
> Target: sequential because each step depends on prior outputs.

Wave 1: preflight baseline, bundled-binary readiness
Wave 2: Windows packaging
Wave 3: artifact freshness verification

### Dependency Matrix (full, all tasks)
- Task 1 -> blocks 2, 3, 4
- Task 2 -> blocks 3, 4
- Task 3 -> blocks 4
- Task 4 -> final implementation verification task

### Agent Dispatch Summary (wave -> task count -> categories)
- Wave 1 -> 2 tasks -> unspecified-low
- Wave 2 -> 1 task -> unspecified-low
- Wave 3 -> 1 task -> unspecified-low

## TODOs
> Implementation + Test = ONE task. Never separate.
> EVERY task MUST have: Agent Profile + Parallelization + QA Scenarios.

- [ ] 1. Capture packaging baseline and stale-artifact proof

  **What to do**: Record the current workspace branch/state, inspect `release/`, and capture whether `release/FreqClaw-win-x64.exe` exists before the run. If it exists, capture last-write time, size, and SHA256 into `.sisyphus/evidence/task-1-preflight.txt`. If it does not exist, record that explicitly.
  **Must NOT do**: Do not delete or rename any release artifacts. Do not infer freshness from memory.

  **Recommended Agent Profile**:
  - Category: `unspecified-low` — Reason: pure operational inspection and evidence capture
  - Skills: [`superpowers/verification-before-completion`] — ensure evidence exists before any success claim
  - Omitted: [`superpowers/systematic-debugging`] — no bug diagnosis yet

  **Parallelization**: Can Parallel: NO | Wave 1 | Blocks: 2, 3, 4 | Blocked By: none

  **References**:
  - Pattern: `package.json:62` — canonical Windows packaging entrypoint is `pnpm run package:win`
  - Pattern: `package.json:57` — prereq binary prep is `pnpm run prep:win-binaries`
  - Pattern: `release/FreqClaw-win-x64.exe` — target installer path already observed in repo output

  **Acceptance Criteria** (agent-executable only):
  - [ ] `if (Test-Path "release/FreqClaw-win-x64.exe") { Get-Item "release/FreqClaw-win-x64.exe" | Format-List FullName,Length,LastWriteTimeUtc; Get-FileHash "release/FreqClaw-win-x64.exe" -Algorithm SHA256 } else { Write-Output "MISSING: release/FreqClaw-win-x64.exe" } | Tee-Object ".sisyphus/evidence/task-1-preflight.txt"` runs and writes baseline evidence.
  - [ ] `.sisyphus/evidence/task-1-preflight.txt` contains either a SHA256 hash or an explicit missing-artifact marker.

  **QA Scenarios** (MANDATORY — task incomplete without these):
  ```
  Scenario: Existing installer baseline recorded
    Tool: Bash
    Steps: Run the preflight metadata/hash command against `release/FreqClaw-win-x64.exe`.
    Expected: Evidence file contains path, size, LastWriteTimeUtc, and SHA256 when file exists.
    Evidence: .sisyphus/evidence/task-1-preflight.txt

  Scenario: Missing installer baseline handled cleanly
    Tool: Bash
    Steps: If the file is absent, run the same command without creating a placeholder file.
    Expected: Evidence file contains `MISSING: release/FreqClaw-win-x64.exe` and task still passes.
    Evidence: .sisyphus/evidence/task-1-preflight.txt
  ```

  **Commit**: NO | Message: `n/a` | Files: `.sisyphus/evidence/task-1-preflight.txt`

- [ ] 2. Prepare Windows bundled binaries with bounded retry

  **What to do**: Verify whether `resources/bin/win32-x64/uv.exe` and `resources/bin/win32-x64/node.exe` exist. If either is missing, run the repo-defined prep steps. If `pnpm run prep:win-binaries` stalls or fails due to download issues, allow one bounded recovery pass: rerun only the missing/broken download step (`pnpm run uv:download:win` and/or `pnpm run node:download:win`) once, then re-check the target x64 binaries. Capture all output in `.sisyphus/evidence/task-2-binaries.txt`.
  **Must NOT do**: Do not edit download scripts. Do not loop retries indefinitely. Do not require arm64 binaries for final success unless the canonical script refuses to proceed.

  **Recommended Agent Profile**:
  - Category: `unspecified-low` — Reason: operational command execution with bounded recovery
  - Skills: [`superpowers/verification-before-completion`] — validate actual binary presence after prep
  - Omitted: [`superpowers/test-driven-development`] — no code change workflow

  **Parallelization**: Can Parallel: NO | Wave 1 | Blocks: 3, 4 | Blocked By: 1

  **References**:
  - Pattern: `package.json:57` — `prep:win-binaries`
  - Pattern: `package.json:53` — `uv:download:win`
  - Pattern: `package.json:56` — `node:download:win`
  - Pattern: `scripts/download-bundled-uv.mjs:20-27` — Windows uv targets include `win32-x64` and `win32-arm64`
  - Pattern: `scripts/download-bundled-node.mjs:10-18` — Windows node targets include `win32-x64` and `win32-arm64`

  **Acceptance Criteria** (agent-executable only):
  - [ ] `resources/bin/win32-x64/uv.exe` exists after the task.
  - [ ] `resources/bin/win32-x64/node.exe` exists after the task.
  - [ ] `.sisyphus/evidence/task-2-binaries.txt` records whether canonical prep succeeded directly or after the single allowed retry.
  - [ ] If prep still fails, evidence clearly states failure cause and the overall plan stops before packaging.

  **QA Scenarios** (MANDATORY — task incomplete without these):
  ```
  Scenario: Binary prep succeeds
    Tool: Bash
    Steps: Check x64 binary presence; if missing, run `pnpm run prep:win-binaries`; then verify `resources/bin/win32-x64/uv.exe` and `resources/bin/win32-x64/node.exe` exist.
    Expected: Both x64 binaries exist and evidence file records success path.
    Evidence: .sisyphus/evidence/task-2-binaries.txt

  Scenario: Download stall/failure handled with bounded retry
    Tool: Bash
    Steps: If `prep:win-binaries` fails or stalls, rerun only the missing download step once, then re-check x64 binaries.
    Expected: Either binaries appear after one retry, or evidence file records terminal failure and packaging is not attempted.
    Evidence: .sisyphus/evidence/task-2-binaries.txt
  ```

  **Commit**: NO | Message: `n/a` | Files: `.sisyphus/evidence/task-2-binaries.txt`

- [ ] 3. Run canonical Windows packaging flow

  **What to do**: Execute `pnpm run package:win` from the repo root after Task 2 passes. Capture full command output to `.sisyphus/evidence/task-3-package-win.txt`. The task succeeds only if the full command exits successfully.
  **Must NOT do**: Do not substitute ad hoc command sequences for the final packaging path. Do not skip the electron-builder step. Do not claim success if only `pnpm run package` succeeds.

  **Recommended Agent Profile**:
  - Category: `unspecified-low` — Reason: single authoritative packaging command
  - Skills: [`superpowers/verification-before-completion`] — require fresh command output before any completion claim
  - Omitted: [`superpowers/dispatching-parallel-agents`] — command is inherently sequential

  **Parallelization**: Can Parallel: NO | Wave 2 | Blocks: 4 | Blocked By: 1, 2

  **References**:
  - Pattern: `package.json:62` — `pnpm run package:win`
  - Pattern: `package.json:59` — `pnpm run package` bundles app assets before electron-builder
  - Pattern: `release/` — installer output directory observed in workspace

  **Acceptance Criteria** (agent-executable only):
  - [ ] `pnpm run package:win` exits with code 0.
  - [ ] `.sisyphus/evidence/task-3-package-win.txt` contains the full packaging log including electron-builder invocation.
  - [ ] If the command fails, the task records the failure and the plan stops before freshness verification.

  **QA Scenarios** (MANDATORY — task incomplete without these):
  ```
  Scenario: Full packaging completes
    Tool: Bash
    Steps: Run `pnpm run package:win` and capture stdout/stderr.
    Expected: Exit code 0 and log contains the final Windows packaging stage.
    Evidence: .sisyphus/evidence/task-3-package-win.txt

  Scenario: Packaging fails before installer generation
    Tool: Bash
    Steps: If command exits non-zero, capture the failing output and stop.
    Expected: Evidence file preserves the error and Task 4 is not marked complete.
    Evidence: .sisyphus/evidence/task-3-package-win.txt
  ```

  **Commit**: NO | Message: `n/a` | Files: `.sisyphus/evidence/task-3-package-win.txt`

- [ ] 4. Verify fresh installer generation and record final metadata

  **What to do**: Inspect `release/FreqClaw-win-x64.exe` after Task 3. Capture full path, size, last-write time, and SHA256 to `.sisyphus/evidence/task-4-installer-metadata.txt`. Compare against Task 1 baseline: if a baseline installer existed, the new file must have a newer timestamp and different hash. If no baseline existed, existence plus metadata capture is sufficient.
  **Must NOT do**: Do not mark success based only on file existence. Do not manually launch the installer; that is out of scope.

  **Recommended Agent Profile**:
  - Category: `unspecified-low` — Reason: deterministic artifact verification
  - Skills: [`superpowers/verification-before-completion`] — exact evidence-based final assertion
  - Omitted: [`superpowers/systematic-debugging`] — only needed if comparison fails

  **Parallelization**: Can Parallel: NO | Wave 3 | Blocks: none | Blocked By: 1, 2, 3

  **References**:
  - Pattern: `release/FreqClaw-win-x64.exe` — target artifact path
  - Pattern: `.sisyphus/evidence/task-1-preflight.txt` — baseline metadata/hash for comparison

  **Acceptance Criteria** (agent-executable only):
  - [ ] `release/FreqClaw-win-x64.exe` exists.
  - [ ] `.sisyphus/evidence/task-4-installer-metadata.txt` contains path, size, LastWriteTimeUtc, and SHA256.
  - [ ] If baseline existed, the post-build timestamp is newer than the preflight timestamp.
  - [ ] If baseline existed, the post-build SHA256 differs from the baseline SHA256.

  **QA Scenarios** (MANDATORY — task incomplete without these):
  ```
  Scenario: Fresh installer verified against stale baseline
    Tool: Bash
    Steps: Read baseline evidence, inspect `release/FreqClaw-win-x64.exe`, and compare post-build timestamp/hash against preflight values.
    Expected: Newer timestamp and different SHA256 than baseline.
    Evidence: .sisyphus/evidence/task-4-installer-metadata.txt

  Scenario: Packaging succeeded but fresh installer proof is missing
    Tool: Bash
    Steps: If installer exists but metadata comparison fails or hash is unchanged, record the mismatch.
    Expected: Task fails closed and evidence file shows why freshness was not proven.
    Evidence: .sisyphus/evidence/task-4-installer-metadata.txt
  ```

  **Commit**: NO | Message: `n/a` | Files: `.sisyphus/evidence/task-4-installer-metadata.txt`

## Final Verification Wave (MANDATORY — after ALL implementation tasks)
> 4 review agents run in PARALLEL. ALL must APPROVE. Present consolidated results to user and get explicit "okay" before completing.
> **Do NOT auto-proceed after verification. Wait for user's explicit approval before marking work complete.**
> **Never mark F1-F4 as checked before getting user's okay.** Rejection or user feedback -> fix -> re-run -> present again -> wait for okay.
- [ ] F1. Plan Compliance Audit — oracle
- [ ] F2. Code Quality Review — unspecified-high
- [ ] F3. Real Manual QA — unspecified-high (+ playwright if UI)
- [ ] F4. Scope Fidelity Check — deep

## Commit Strategy
- Default: no commit, because this workflow is operational packaging and evidence capture only.
- If a documentation commit is later requested, keep it separate from packaging artifacts.

## Success Criteria
- Fresh Windows installer is generated from the current workspace.
- Freshness is proven by evidence, not assumed from file existence.
- Binary-prep failures are either recovered within the allowed retry policy or reported with evidence.
- No source files, package scripts, version metadata, or release/publish settings are changed.
