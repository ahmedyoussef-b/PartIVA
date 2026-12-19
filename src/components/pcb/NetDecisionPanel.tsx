'use client';

// LOT 4 / E.3-q — UI de décision à 3 niveaux (Validée / À examiner / Rejetée).
// Les propositions et vérifications sont fournies par le serveur (pas de
// génération côté client, aucun appel LLM supplémentaire).

import { useState } from 'react';
import type { NetProposal, ProposalStatus } from '@/lib/net/proposals';
import type { VerificationReport } from '@/lib/net/verification';

interface Props {
  projectId: string;
  proposals: NetProposal[];
  verifications: VerificationReport[];
  approvedId?: string | null;
  rejectedIds?: string[];
}

const LEVELS: Array<{ status: ProposalStatus; label: string; testId: string }> = [
  { status: 'validated', label: 'Validée', testId: 'net-level-validated' },
  { status: 'a_examiner', label: 'À examiner', testId: 'net-level-review' },
  { status: 'rejected', label: 'Rejetée', testId: 'net-level-rejected' },
];

export function NetDecisionPanel({
  projectId,
  proposals,
  verifications,
  approvedId = null,
  rejectedIds = [],
}: Props) {
  const [busy, setBusy] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const act = async (id: string, action: 'approve' | 'reject') => {
    setBusy(id);
    setMessage(null);
    try {
      const res = await fetch(`/api/pcb/flux/proposals/${encodeURIComponent(id)}/${action}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ projectId }),
      });
      const json = await res.json().catch(() => ({}));
      setMessage(
        res.ok
          ? `${action === 'approve' ? 'Approuvée' : 'Rejetée'} : ${id}`
          : (json.error ?? 'Erreur'),
      );
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="space-y-2" data-testid="net-decision-panel">
      <div className="text-xs font-semibold">Décision NET — 3 niveaux</div>
      {LEVELS.map((level) => (
        <div key={level.status} className="rounded border p-2" data-testid={level.testId}>
          <div className="text-[11px] font-medium">{level.label}</div>
          {proposals
            .filter((p) => p.status === level.status)
            .map((proposal) => {
              const verification = verifications.find((v) => v.proposalId === proposal.id);
              return (
                <div
                  key={proposal.id}
                  className="mt-1 text-[10px]"
                  data-testid={`net-proposal-${proposal.id}`}
                >
                  <div className="font-mono">{proposal.name}</div>
                  <div>
                    {proposal.metrics.netCount} nets · {proposal.metrics.pinCount} broches ·{' '}
                    {proposal.metrics.conflictCount} conflit(s) · {proposal.metrics.evidenceCount}{' '}
                    preuves
                  </div>
                  <div data-testid={`net-ui-status-${proposal.id}`}>Statut UI : {level.label}</div>
                  {verification && (
                    <div data-testid={`net-gate-status-${proposal.id}`}>
                      Gate compilation : {verification.readyToCompile ? 'Prêt' : 'Bloqué'}{' '}
                      (readyToCompile/gate.ok backend ; contrôle l&apos;approbation)
                    </div>
                  )}
                  {proposal.limits.map((limit, i) => (
                    <div key={i} className="text-muted-foreground">
                      Limite : {limit}
                    </div>
                  ))}
                  {proposal.evidence.slice(0, 2).map((e, i) => (
                    <div key={i} className="text-muted-foreground">
                      Preuve [{e.source}] {e.detail}
                    </div>
                  ))}
                  {verification && (
                    <div data-testid={`net-verification-${proposal.id}`}>
                      {verification.checks.map((check) => (
                        <div key={check.id}>
                          {check.name} : {check.status}
                        </div>
                      ))}
                    </div>
                  )}
                  <div className="mt-1 flex gap-1">
                    <button
                      type="button"
                      disabled={
                        busy === proposal.id ||
                        !!approvedId ||
                        rejectedIds.includes(proposal.id) ||
                        !verification?.readyToCompile
                      }
                      onClick={() => act(proposal.id, 'approve')}
                      className="rounded border border-emerald-600 px-1 text-emerald-700 disabled:opacity-50"
                    >
                      Approuver
                    </button>
                    <button
                      type="button"
                      disabled={
                        busy === proposal.id || !!approvedId || rejectedIds.includes(proposal.id)
                      }
                      onClick={() => act(proposal.id, 'reject')}
                      className="rounded border border-red-600 px-1 text-red-700 disabled:opacity-50"
                    >
                      Rejeter
                    </button>
                  </div>
                </div>
              );
            })}
        </div>
      ))}
      {message && <div data-testid="net-decision-message">{message}</div>}
    </div>
  );
}
