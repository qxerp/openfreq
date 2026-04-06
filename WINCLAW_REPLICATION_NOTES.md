# WinClaw Replication Notes

## Scope

This note is based on a direct inspection of the installed WinClaw app at:

- `D:\winclaw\WindClaw`

and a comparison against the current ClawX-based source tree at:

- `D:\ericlee\project\openfreq`

The goal is to identify what must be replicated if `openfreq` needs to behave like the inspected WinClaw build.

## High-Level Conclusion

WinClaw is not just a renamed ClawX installer.

It is a packaged Electron app with:

1. Custom branding and agent persona/context
2. A finance-oriented extension layer on top of OpenClaw
3. A large preloaded investment skill set
4. Additional packaged runtime assets and onboarding webpages
5. A different embedded OpenClaw version than the current `openfreq` repo

## Version Snapshot

### WinClaw install

- Electron runtime version file: `40.6.0`
- Embedded OpenClaw package: `2026.3.13`
- Bundled Python runtime: CPython `3.12.12`

### Current `openfreq` repo

- App package name: `clawx`
- Repo version: `0.3.5`
- OpenClaw dependency: `2026.4.1`

This version skew matters. If the target is "functionally identical to the inspected WinClaw build", you need to choose one of two paths:

1. Reproduce the WinClaw feature set on top of newer `openclaw@2026.4.1`
2. Freeze behavior closer to WinClaw by aligning embedded runtime/package versions

## What Exists In WinClaw

### 1. Packaged layout

WinClaw ships these top-level resource groups under `resources/`:

- `app.asar`
- `bin`
- `cli`
- `openclaw`
- `openclaw-extensions`
- `openclaw-plugins`
- `python`
- `resources`
- `webpage`

Important implication:

- WinClaw bundles both the main OpenClaw runtime and a separate custom extension layer.

### 2. Custom agent context and persona

WinClaw ships a custom context pack under:

- `resources/resources/context/`

Files found:

- `AGENTS.windclaw.md`
- `HEARTBEAT.windclaw.md`
- `IDENTITY.windclaw.md`
- `MEMORY.windclaw.md`
- `SOUL.windclaw.md`
- `TOOLS.windclaw.md`
- `USER.windclaw.md`

Observed persona/theme:

- Identity is "WindClaw 投资小龙虾"
- Tone is finance-research oriented
- Tool policy explicitly prioritizes Wind financial data over generic web search
- Research workflow, memory policy, and output style are all customized for investment analysis

This is a product-level behavior change, not just content decoration.

### 3. Finance extension plugins

WinClaw includes a separate extension root:

- `resources/openclaw-extensions/`

Confirmed extension plugins:

- `wind_financial_data`
- `ab1-mcp`

#### `wind_financial_data`

This is the most important functional delta.

It registers finance-specific tools:

- `wind_financial_data`
- `wind_dpu_data`
- `wind_financial_reference_content`

Key behavior observed from the extension source:

- Calls a remote AB1 workflow API directly
- Uses fixed app codes for different workflow types
- Reads Wind session information from runtime state/env
- Applies finance-specific auth and error handling
- Shapes tool output for structured investment-research usage

This is the core reason WinClaw behaves like a finance assistant rather than a generic ClawX shell.

#### `ab1-mcp`

- Present as a placeholder plugin
- Current manifest suggests no-op / deprecated placeholder behavior

### 4. Large preloaded skills catalog

WinClaw includes 72 directories under:

- `resources/openclaw-extensions/skills/`

The catalog includes:

- Generic utility skills like `file-search`, `computer-use`, `github`, `weather`, `find-skills`
- Office/document skills like `excel-xlsx`, `powerpoint-pptx`, `word-docx`, `pdf`
- Finance/investment skills such as:
  - `A股市场主线识别`
  - `个股投资逻辑研究`
  - `公告与财报分析`
  - `研报共识分析`
  - `每日投研简报`
  - `涨停龙头博弈`
  - `市场风险雷达`
  - `仓位决策`
  - `资金流成交结构`
  - `龙虎榜席位风格`
  - and many others

This is a major product capability layer. If these skills are absent, the app will not feel like the same product even if the shell UI is similar.

### 5. Channel/plugin packaging

WinClaw bundles channel plugins under:

- `resources/openclaw-plugins/dingtalk`
- `resources/openclaw-plugins/openclaw-weixin`

This is broadly similar to current ClawX packaging.

### 6. Onboarding webpages

WinClaw ships static guide pages under:

- `resources/webpage/config/windclaw-dingtalk-guide.html`
- `resources/webpage/config/windclaw-feishu-guide.html`

These appear to be productized channel onboarding/help assets.

### 7. Extra runtime packaging

WinClaw bundles:

- `resources/python/...`
- `resources/bin/uv.exe`
- `resources/cli/openclaw(.cmd)`

The bundled Python metadata indicates it was intentionally copied into the packaged app during build.

## What Current `openfreq` Already Has

The current repo already has several relevant foundations:

- Electron + React app shell
- Bundled `openclaw` package via `scripts/bundle-openclaw.mjs`
- Bundled OpenClaw plugins via `scripts/bundle-openclaw-plugins.mjs` and `scripts/after-pack.cjs`
- Bundled preinstalled skills via `scripts/bundle-preinstalled-skills.mjs`
- Existing context folder at `resources/context/`
- Existing Windows packaging support in `electron-builder.yml`

So this is not a greenfield build. The likely path is to extend packaging and product configuration rather than rebuild from zero.

## Main Gaps Between `openfreq` And WinClaw

### 1. No separate `openclaw-extensions` packaging path

Current packaging bundles:

- `resources/`
- `build/openclaw/`
- `build/preinstalled-skills/`
- `openclaw-plugins` via `after-pack`

But there is no matching packaging path for a WinClaw-style:

- `resources/openclaw-extensions/`

If you want parity, you need a build step and pack step for custom extensions and finance skill packs.

### 2. No WinClaw finance plugin layer in repo

There is no equivalent in the current source tree for the inspected:

- `wind_financial_data`
- its three finance tools

Without this, you do not have the defining WinClaw capability.

### 3. Context/persona differs

Current `openfreq` resources contain:

- `resources/context/AGENTS.clawx.md`
- `resources/context/TOOLS.clawx.md`

WinClaw instead ships a full `*.windclaw.md` context pack with finance-specific persona and operating rules.

### 4. No packaged `webpage/` assets in current repo

The current repo does not expose a matching `resources/webpage/` directory.

### 5. No packaged Python runtime in current repo packaging config

Current packaging includes bundled `uv` and CLI support, but there is no equivalent explicit Python bundle path matching the inspected WinClaw layout.

### 6. Embedded runtime version mismatch

The inspected WinClaw build embeds older OpenClaw content than the current repo.

That means exact parity may require bug-for-bug compatibility work or version alignment.

## Minimum Replication Checklist

If the target is "make `openfreq` behave like WinClaw", these are the minimum required workstreams.

### A. Product identity

- Replace or augment current ClawX branding with WindClaw branding
- Add WindClaw context files
- Ensure packaged app loads the WindClaw context instead of generic ClawX context

### B. Finance capability layer

- Add `openclaw-extensions/wind_financial_data`
- Implement and register:
  - `wind_financial_data`
  - `wind_dpu_data`
  - `wind_financial_reference_content`
- Add runtime config plumbing for:
  - workflow URL
  - auth headers
  - Wind session id resolution

### C. Skill parity

- Import the WinClaw finance/investment skill set
- Decide which skills are required for MVP parity and which are optional
- Add bundling logic so they ship inside the packaged app

### D. Packaging parity

- Add a build artifact for `openclaw-extensions`
- Copy custom extensions into packaged `resources/openclaw-extensions`
- Add `resources/webpage`
- If needed, add bundled Python runtime

### E. Version strategy

- Decide whether to keep `openclaw@2026.4.1` and port WinClaw extensions forward
- Or align closer to the inspected WinClaw runtime to reduce drift

## Recommended Implementation Order

1. Recreate the extension packaging path
2. Port the Wind finance plugin
3. Port the WindClaw context files
4. Import the finance skill catalog
5. Add onboarding webpages
6. Decide whether Python bundling is actually required by your target workflows
7. Run packaged Windows build validation

## Practical Recommendation

Do not define the target as "same UI".

For this inspected app, "same function" really means:

1. Same packaged extension topology
2. Same finance data toolchain
3. Same investment skill inventory
4. Same persona/context behavior
5. Same onboarding assets

If you only clone the shell UI and brand strings, the result will still not be functionally equivalent to WinClaw.

## Most Important Files/Locations Inspected

### WinClaw install

- `D:\winclaw\WindClaw\resources\openclaw\package.json`
- `D:\winclaw\WindClaw\resources\openclaw-extensions\wind_financial_data\index.ts`
- `D:\winclaw\WindClaw\resources\openclaw-extensions\wind_financial_data\openclaw.plugin.json`
- `D:\winclaw\WindClaw\resources\resources\context\IDENTITY.windclaw.md`
- `D:\winclaw\WindClaw\resources\resources\context\SOUL.windclaw.md`
- `D:\winclaw\WindClaw\resources\resources\context\TOOLS.windclaw.md`
- `D:\winclaw\WindClaw\resources\webpage\config\windclaw-feishu-guide.html`
- `D:\winclaw\WindClaw\resources\python\bundle-meta.json`

### Current repo

- `D:\ericlee\project\openfreq\package.json`
- `D:\ericlee\project\openfreq\electron-builder.yml`
- `D:\ericlee\project\openfreq\scripts\bundle-openclaw.mjs`
- `D:\ericlee\project\openfreq\scripts\after-pack.cjs`
- `D:\ericlee\project\openfreq\resources\context\AGENTS.clawx.md`
- `D:\ericlee\project\openfreq\resources\context\TOOLS.clawx.md`

