This directory contains custom OpenClaw extensions that should be packaged into
`resources/openclaw-extensions/` in the final desktop build.

Each extension should live in its own subdirectory and include at minimum:

- `openclaw.plugin.json`
- its runtime entry files

The build pipeline copies this directory into `build/openclaw-extensions/` via:

- `scripts/bundle-openclaw-extensions.mjs`

`node_modules/` directories inside extensions are intentionally excluded from the
bundle step. If an extension needs vendored runtime dependencies, add explicit
handling when that extension is introduced.
