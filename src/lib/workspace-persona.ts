export type WorkspacePersona = 'clawx' | 'freq-claw';

/** Legacy alias — users with persisted 'lanfeng' value should migrate to 'freq-claw' */
const WORKSPACE_PERSONA_CONTEXT_FILES: Record<WorkspacePersona | 'lanfeng', string[]> = {
  clawx: ['*.clawx.md'],
  'freq-claw': ['*.clawx.md', '*.lanfeng.md'],
  lanfeng: ['*.clawx.md', '*.lanfeng.md'],
};

export function getWorkspacePersonaContextFiles(persona: WorkspacePersona): string[] {
  return WORKSPACE_PERSONA_CONTEXT_FILES[persona] ?? WORKSPACE_PERSONA_CONTEXT_FILES['freq-claw'];
}

export function getWorkspacePersonaContextSummary(persona: WorkspacePersona): string {
  return getWorkspacePersonaContextFiles(persona).join(' + ');
}

export function isResearchWorkspacePersona(persona: WorkspacePersona | 'lanfeng'): boolean {
  return persona === 'freq-claw' || persona === 'lanfeng';
}


