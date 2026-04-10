import { describe, expect, it } from 'vitest';
import {
  getWorkbenchModeContextFiles,
  getWorkbenchModeContextSummary,
  normalizeWorkbenchMode,
} from '@/lib/workspace-persona';

describe('workbench mode helper', () => {
  it('returns the personal context set', () => {
    expect(getWorkbenchModeContextFiles('personal')).toEqual(['*.clawx.md']);
    expect(getWorkbenchModeContextSummary('personal')).toBe('*.clawx.md');
  });

  it('returns the layered mixed context set and migrates legacy values', () => {
    expect(getWorkbenchModeContextFiles('mixed')).toEqual(['*.clawx.md', '*.lanfeng.md']);
    expect(getWorkbenchModeContextSummary('lanfeng')).toBe('*.clawx.md + *.lanfeng.md');
    expect(normalizeWorkbenchMode('freq-claw')).toBe('mixed');
    expect(normalizeWorkbenchMode('clawx')).toBe('personal');
  });
});
