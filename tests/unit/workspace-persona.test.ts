import { describe, expect, it } from 'vitest';
import {
  getWorkspacePersonaContextFiles,
  getWorkspacePersonaContextSummary,
} from '@/lib/workspace-persona';

describe('workspace persona helper', () => {
  it('returns the ClawX-only context set', () => {
    expect(getWorkspacePersonaContextFiles('clawx')).toEqual(['*.clawx.md']);
    expect(getWorkspacePersonaContextSummary('clawx')).toBe('*.clawx.md');
  });

  it('returns the layered FreqClaw research context set', () => {
    expect(getWorkspacePersonaContextFiles('lanfeng')).toEqual(['*.clawx.md', '*.lanfeng.md']);
    expect(getWorkspacePersonaContextSummary('lanfeng')).toBe('*.clawx.md + *.lanfeng.md');
  });
});

