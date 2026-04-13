export type WorkbenchMode = 'personal' | 'enterprise' | 'mixed';
export type LegacyWorkbenchMode = WorkbenchMode | 'clawx' | 'freq-claw' | 'lanfeng';

const WORKBENCH_MODE_CONTEXT_FILES: Record<WorkbenchMode, string[]> = {
  personal: ['*.clawx.md'],
  enterprise: ['*.clawx.md'],
  mixed: ['*.clawx.md', '*.lanfeng.md'],
};

export function normalizeWorkbenchMode(mode: string | null | undefined): WorkbenchMode {
  if (mode === 'enterprise' || mode === 'mixed' || mode === 'personal') {
    return mode;
  }

  if (mode === 'freq-claw' || mode === 'lanfeng') {
    return 'mixed';
  }

  return 'personal';
}

export function getWorkbenchModeContextFiles(mode: LegacyWorkbenchMode): string[] {
  return WORKBENCH_MODE_CONTEXT_FILES[normalizeWorkbenchMode(mode)];
}

export function getWorkbenchModeContextSummary(mode: LegacyWorkbenchMode): string {
  return getWorkbenchModeContextFiles(mode).join(' + ');
}

export function getWorkbenchModeLabelKey(mode: LegacyWorkbenchMode): string {
  return `appearance.workbenchMode${capitalizeWorkbenchMode(normalizeWorkbenchMode(mode))}`;
}

export function isWorkbenchShellMode(mode: LegacyWorkbenchMode): boolean {
  return normalizeWorkbenchMode(mode) === 'personal'
    || normalizeWorkbenchMode(mode) === 'enterprise'
    || normalizeWorkbenchMode(mode) === 'mixed';
}

function capitalizeWorkbenchMode(mode: WorkbenchMode): 'Personal' | 'Enterprise' | 'Mixed' {
  if (mode === 'enterprise') return 'Enterprise';
  if (mode === 'mixed') return 'Mixed';
  return 'Personal';
}

