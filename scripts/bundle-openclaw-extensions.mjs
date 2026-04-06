#!/usr/bin/env zx

import 'zx/globals';
import { cpSync, existsSync, mkdirSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, '..');
const SOURCE_ROOT = join(ROOT, 'openclaw-extensions');
const OUTPUT_ROOT = join(ROOT, 'build', 'openclaw-extensions');
const MANIFEST_PATH = join(OUTPUT_ROOT, '.bundle-manifest.json');

function listExtensionDirs(rootDir) {
  if (!existsSync(rootDir)) return [];

  return readdirSync(rootDir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .filter((name) => !name.startsWith('.'));
}

function shouldCopyExtensionFile(srcPath) {
  const base = basename(srcPath);
  if (base === '.git') return false;
  if (base === 'node_modules') return false;
  return true;
}

function validateExtensionDir(sourceDir) {
  const manifestPath = join(sourceDir, 'openclaw.plugin.json');
  if (!existsSync(manifestPath)) {
    throw new Error(`Extension is missing openclaw.plugin.json: ${sourceDir}`);
  }
}

echo`Bundling openclaw extensions...`;

rmSync(OUTPUT_ROOT, { recursive: true, force: true });
mkdirSync(OUTPUT_ROOT, { recursive: true });

if (!existsSync(SOURCE_ROOT)) {
  echo`No openclaw-extensions/ directory found, creating empty bundle.`;
  writeFileSync(MANIFEST_PATH, `${JSON.stringify({ generatedAt: new Date().toISOString(), extensions: [] }, null, 2)}\n`, 'utf8');
  process.exit(0);
}

const extensionDirs = listExtensionDirs(SOURCE_ROOT);
const bundled = [];

for (const entryName of extensionDirs) {
  const sourceDir = join(SOURCE_ROOT, entryName);
  const outputDir = join(OUTPUT_ROOT, entryName);

  validateExtensionDir(sourceDir);
  cpSync(sourceDir, outputDir, {
    recursive: true,
    dereference: true,
    filter: shouldCopyExtensionFile,
  });

  const stat = statSync(outputDir);
  bundled.push({
    id: entryName,
    path: `openclaw-extensions/${entryName}`,
    copiedAt: new Date().toISOString(),
    mode: stat.mode,
  });

  echo`   OK ${entryName}`;
}

writeFileSync(MANIFEST_PATH, `${JSON.stringify({ generatedAt: new Date().toISOString(), extensions: bundled }, null, 2)}\n`, 'utf8');
echo`OpenClaw extensions ready: ${OUTPUT_ROOT}`;
