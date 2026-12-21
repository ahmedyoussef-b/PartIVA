// D-UI-NETS-REJET-REGENERATION — gating apply partiel validated-only.
export interface NetsApplyGating {
  ready: boolean;
  validatedCount: number;
  pendingCount: number;
  rejectedCount: number;
  reason?: string;
}

export function canApplyNets(nets: Array<{ status?: string }>): NetsApplyGating {
  const validated = nets.filter((n) => n.status === 'validated').length;
  const pending = nets.filter((n) => !n.status || n.status === 'pending').length;
  const rejected = nets.filter((n) => n.status === 'rejected').length;
  if (nets.length === 0) {
    return {
      ready: false,
      validatedCount: 0,
      pendingCount: 0,
      rejectedCount: 0,
      reason: 'Aucun net',
    };
  }
  if (pending > 0) {
    return {
      ready: false,
      validatedCount: validated,
      pendingCount: pending,
      rejectedCount: rejected,
      reason: "Validez ou rejetez chaque net avant d'appliquer.",
    };
  }
  if (validated === 0) {
    return {
      ready: false,
      validatedCount: 0,
      pendingCount: 0,
      rejectedCount: rejected,
      reason: 'Aucun net validé à appliquer.',
    };
  }
  return { ready: true, validatedCount: validated, pendingCount: 0, rejectedCount: rejected };
}
