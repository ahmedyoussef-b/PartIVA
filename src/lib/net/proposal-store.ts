// LOT 4 — persistance des propositions et vérifications ( fichier JSON,
// pas de nouvelle table Prisma — A6 non validé).
import { promises as fs } from 'node:fs';
import path from 'node:path';
import type { NetProposal } from './proposals';
import type { VerificationReport } from './verification';

export interface ProposalState {
  projectId: string;
  generatedAt: string;
  proposals: NetProposal[];
  verifications: VerificationReport[];
  approvedId: string | null;
  rejectedIds: string[];
}

function fileFor(projectId: string): string {
  return path.join(process.cwd(), 'data', 'pcb-flux', projectId, 'net-proposals.json');
}

export async function getProposalState(projectId: string): Promise<ProposalState | null> {
  try {
    return JSON.parse(await fs.readFile(fileFor(projectId), 'utf8')) as ProposalState;
  } catch {
    return null;
  }
}

export async function saveProposalState(projectId: string, state: ProposalState): Promise<void> {
  const file = fileFor(projectId);
  await fs.mkdir(path.dirname(file), { recursive: true });
  await fs.writeFile(file, JSON.stringify(state, null, 2), 'utf8');
}
