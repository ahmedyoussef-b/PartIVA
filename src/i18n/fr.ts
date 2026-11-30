import type { RequestStatus, RequestUrgency } from '@/schemas/request';

export const FR = {
  app: {
    name: 'PartIVA PCB Studio',
    tagline: 'Du cahier des charges à la carte électronique fabriquée',
    location: 'Tunisie (Sfax & Tunis)',
    phone: '+216 74 123 456',
    email: 'contact@partiva.tn',
  },
  statuses: {
    new: 'Nouvelle demande',
    searching: 'Recherche multi-sources',
    candidate_found: 'Candidat identifié (≥ 70%)',
    reverse_engineering: 'Rétro-ingénierie CAO',
    validated: 'Validée pour usinage',
    machining: 'Usinage CNC en cours',
    completed: 'Terminée & Contrôlée',
    archived: 'Archivée',
    rejected: 'Refusée',
  } satisfies Record<RequestStatus, string>,
  urgencies: {
    low: 'Standard (7-10 jours ouvrés)',
    normal: 'Normale (4-6 jours ouvrés)',
    high: 'Haute (48-72h)',
    critical: 'Critique / Arrêt de ligne usine (24h)',
  } satisfies Record<RequestUrgency, string>,
  steps: {
    identification: '1. Identification client',
    machine: '2. Machine & Contexte',
    part: '3. Description du besoin',
    photos: '4. Photos & Prises de vue',
    quantity: '5. Quantité & Délais',
    summary: '6. Récapitulatif & Soumission',
  },
} as const;
