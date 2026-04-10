import { describe, expect, it } from 'vitest';
import { getContextSuffixesForPersona, mergeClawXSection } from '@electron/utils/openclaw-workspace';

describe('openclaw workspace context helpers', () => {
  it('uses only base snippets for personal mode', () => {
    expect(getContextSuffixesForPersona('personal')).toEqual(['.clawx.md']);
  });

  it('layers research snippets on top of the base snippets for mixed mode', () => {
    expect(getContextSuffixesForPersona('mixed')).toEqual(['.clawx.md', '.lanfeng.md']);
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
