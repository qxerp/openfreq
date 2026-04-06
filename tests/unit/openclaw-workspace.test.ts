import { describe, expect, it } from 'vitest';
import { getContextSuffixesForPersona, mergeClawXSection } from '@electron/utils/openclaw-workspace';

describe('openclaw workspace context helpers', () => {
  it('uses only ClawX snippets for clawx persona', () => {
    expect(getContextSuffixesForPersona('clawx')).toEqual(['.clawx.md']);
  });

  it('layers FreqClaw research snippets on top of the base snippets for lanfeng persona', () => {
    expect(getContextSuffixesForPersona('lanfeng')).toEqual(['.clawx.md', '.lanfeng.md']);
  });

  it('replaces the existing managed section when merging context', () => {
    const existing = [
      '# Base',
      '',
      '<!-- clawx:begin -->',
      'old persona',
      '<!-- clawx:end -->',
      '',
      'tail',
    ].join('\n');

    const merged = mergeClawXSection(existing, 'new persona');

    expect(merged).toContain('new persona');
    expect(merged).not.toContain('old persona');
    expect(merged).toContain('tail');
  });
});

