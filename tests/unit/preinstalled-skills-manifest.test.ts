import { describe, expect, it } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

type PreinstalledSkillSpec = {
  slug: string;
  localPath?: string;
};

type PreinstalledManifest = {
  skills?: PreinstalledSkillSpec[];
};

const repoRoot = resolve(__dirname, '..', '..');
const manifestPath = join(repoRoot, 'resources', 'skills', 'preinstalled-manifest.json');

describe('preinstalled skills manifest', () => {
  it('includes the full WinClaw local skill set with valid manifests', () => {
    const raw = readFileSync(manifestPath, 'utf8');
    const manifest = JSON.parse(raw) as PreinstalledManifest;
    const localSkills = (manifest.skills || []).filter((skill) => Boolean(skill.localPath));

    expect(localSkills).toHaveLength(72);

    for (const skill of localSkills) {
      const skillDir = join(repoRoot, skill.localPath!);
      const skillManifestPath = join(skillDir, 'SKILL.md');

      expect(existsSync(skillDir), `missing skill dir for ${skill.slug}`).toBe(true);
      expect(existsSync(skillManifestPath), `missing SKILL.md for ${skill.slug}`).toBe(true);
    }
  });
});
