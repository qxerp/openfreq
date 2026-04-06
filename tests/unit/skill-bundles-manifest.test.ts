import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

type SkillManifestEntry = {
  slug: string;
};

type SkillBundle = {
  id: string;
  skills: string[];
};

const repoRoot = resolve(__dirname, '..', '..');
const manifestPath = join(repoRoot, 'resources', 'skills', 'preinstalled-manifest.json');
const bundlesPath = join(repoRoot, 'resources', 'skills', 'bundles.json');

describe('skill bundles manifest', () => {
  it('references only preinstalled skills', () => {
    const manifest = JSON.parse(readFileSync(manifestPath, 'utf8')) as { skills?: SkillManifestEntry[] };
    const bundles = JSON.parse(readFileSync(bundlesPath, 'utf8')) as { bundles?: SkillBundle[] };

    const knownSkills = new Set((manifest.skills || []).map((skill) => skill.slug));
    const bundleList = bundles.bundles || [];

    expect(bundleList.length).toBeGreaterThan(0);

    for (const bundle of bundleList) {
      expect(bundle.skills.length, `bundle ${bundle.id} has no skills`).toBeGreaterThan(0);
      for (const slug of bundle.skills) {
        expect(knownSkills.has(slug), `bundle ${bundle.id} references missing skill ${slug}`).toBe(true);
      }
    }
  });
});
