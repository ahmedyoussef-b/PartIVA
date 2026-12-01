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
    searching: 'Analyse du cahier en cours',
    candidate_found: 'Exigences identifiées',
    reverse_engineering: 'Conception PCB en cours',
    validated: 'Validée pour fabrication',
    machining: 'Fabrication en cours',
    completed: 'Terminée & contrôlée',
    archived: 'Archivée',
    rejected: 'Refusée',
  } satisfies Record<RequestStatus, string>,
  urgencies: {
    low: 'Standard (7-10 jours ouvrés)',
    normal: 'Normale (4-6 jours ouvrés)',
    high: 'Haute (48-72h)',
    critical: 'Critique / arrêt de production (24h)',
  } satisfies Record<RequestUrgency, string>,
  steps: {
    identification: '1. Identification client',
    part: '2. Description du projet PCB',
    constraints: '3. Contraintes & fonction',
    files: '4. Schémas & fichiers joints',
    summary: '5. Récapitulatif & soumission',
  },
} as const;
