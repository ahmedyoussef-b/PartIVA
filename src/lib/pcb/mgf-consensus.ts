export type MgfConsensusMode = 'off' | 'single' | 'full';

export function resolveMgfConsensusMode(raw: string | undefined): MgfConsensusMode {
  const v = (raw ?? '').trim().toLowerCase();
  if (v === 'off') return 'off';
  if (v === 'full') return 'full';
  return 'single';
}
