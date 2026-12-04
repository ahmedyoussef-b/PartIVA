'use client';

import { useState, useEffect } from 'react';
import { Database, Folder, CheckCircle, XCircle, Loader2, Search, Trash, Edit, Plus, ArrowRight } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useToast } from '@/components/ui/use-toast';

// Hook pour récupérer le Contexte Partagé depuis l'API
async function fetchProjectContext(projectId: string) {
  const res = await fetch(`/api/cdc/validation-state/${projectId}`, {
    cache: 'no-store',
  });
  if (!res.ok) throw new Error('Impossible de charger le contexte partagé');
  return res.json();
}

// Hook pour sauvegarder le Contexte Partagé
async function saveProjectContext(projectId: string, context: any) {
  const res = await fetch(`/api/cdc/validation-state/${projectId}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ criteria: {}, projectContext: context }),
  });
  if (!res.ok) throw new Error('Impossible de sauvegarder le contexte partagé');
  return res.json();
}

type CriterionType = 'obligatoire' | 'contextuel' | 'optionnel';

interface CriterionOption {
  label: string;
  value: string;
  description?: string;
  requiredForVerdict: boolean;
}

interface Criterion {
  id: string;
  title: string;
  description: string;
  type: CriterionType;
  bloc?: number;
  options: CriterionOption[];
  justification?: string;
}

interface CdcValidationChecklistProps {
  projectId?: string;
}

// Données par défaut pour les 8 critères (tous en ROUGE au début)
const criteresParDefaut: Criterion[] = [
  {
    id: 'critere_1',
    title: 'Complétude des 7 blocs',
    description: 'Tous les champs obligatoires des 7 blocs du CDC2 sont remplis',
    type: 'obligatoire',
    bloc: 1,
    options: [
      { label: 'Tous les blocs remplis', value: 'tous_remplies', requiredForVerdict: true },
      { label: 'Bloc X vide', value: 'bloc_vide', requiredForVerdict: false, description: 'Sélectionner le numéro du bloc (1-7)' },
      { label: 'Plusieurs blocs vides', value: 'plusieurs_vides', requiredForVerdict: false, description: 'Nombre de blocs manquants' },
    ],
  },
  {
    id: 'critere_2',
    title: 'Cohérence tension / composants',
    description: 'La tension d\'alimentation est compatible avec les composants sélectionnés',
    type: 'obligatoire',
    bloc: 2,
    options: [
      { label: '5V compatible (alim ↔ composants)', value: '5v_compatible', requiredForVerdict: true },
      { label: '3,3V avec convertisseur', value: '3v3_avec_convertisseur', requiredForVerdict: false, description: 'Doit préciser le régulateur' },
      { label: '3,3V direct composants 5V', value: '3v3_direct_5v', requiredForVerdict: false },
      { label: 'Non applicable', value: 'non_applicable', requiredForVerdict: true },
    ],
  },
  {
    id: 'critere_3',
    title: 'Absence contradictions unités',
    description: 'Aucune contradiction d\'unités entre les composants',
    type: 'obligatoire',
    bloc: 3,
    options: [
      { label: 'Unités cohérentes', value: 'unites_coherentes', requiredForVerdict: true },
      { label: 'Contradiction détectée', value: 'contradiction', requiredForVerdict: false },
    ],
  },
  {
    id: 'critere_4',
    title: 'Cohérence tension / composants (2)',
    description: 'Vérification complémentaire des tensions',
    type: 'obligatoire',
    bloc: 4,
    options: [
      { label: 'Tensions OK', value: 'tensions_ok', requiredForVerdict: true },
      { label: 'Tension incohérente', value: 'tension_incoherente', requiredForVerdict: false },
    ],
  },
  {
    id: 'critere_5',
    title: 'DRC/ERC passé',
    description: 'Aucune violation des règles de conception',
    type: 'obligatoire',
    bloc: 5,
    options: [
      { label: 'DRC/ERC OK', value: 'drc_ok', requiredForVerdict: true },
      { label: 'Violations DRC/ERC', value: 'drc_violations', requiredForVerdict: false },
    ],
  },
  {
    id: 'critere_6',
    title: 'Simulation first-pass',
    description: 'Fréquence, courant, dissipation dans les tolérances',
    type: 'obligatoire',
    bloc: 6,
    options: [
      { label: 'Simulation OK', value: 'sim_ok', requiredForVerdict: true },
      { label: 'Simulation en échec', value: 'sim_echec', requiredForVerdict: false },
    ],
  },
  {
    id: 'critere_7',
    title: 'Optimisations Niveau 3',
    description: 'Optimisations proposées (optionnel)',
    type: 'optionnel',
    bloc: 7,
    options: [
      { label: 'Ajouter plan de masse', value: 'plan_masse', requiredForVerdict: false },
      { label: 'Rapprocher composants', value: 'rapprocher', requiredForVerdict: false },
      { label: 'Aucune optimisation', value: 'aucune', requiredForVerdict: false },
    ],
  },
  {
    id: 'critere_8',
    title: 'Validation finale',
    description: 'Validation du module 2',
    type: 'contextuel',
    options: [
      { label: 'Validé', value: 'valide_module2', requiredForVerdict: true },
      { label: 'Non validé', value: 'non_valide', requiredForVerdict: false },
    ],
  },
];

export default function CdcValidationChecklist({ projectId }: CdcValidationChecklistProps) {
  const { toast } = useToast();
  const [critèresFiltrés, setCritèresFiltrés] = useState<Criterion[]>(criteresParDefaut);
  const [recherche, setRecherche] = useState('');
  const [etat, setEtat] = useState<Record<string, { verdict: 'vert' | 'rouge' }>>({});

  // Filtrer les critères affichés
  useEffect(() => {
    if (!recherche.trim()) {
      setCritèresFiltrés(criteresParDefaut);
      return;
    }
    const terme = recherche.toLowerCase();
    setCritèresFiltrés(
      criteresParDefaut.filter((c) => c.title.toLowerCase().includes(terme) || c.description.toLowerCase().includes(terme))
    );
  }, [recherche]);

  // Calculer le verdict global
  const calculerVerdictGlobal = (): 'vert' | 'rouge' => {
    const critèresObligatoires = criteresParDefaut.filter((c) => c.type === 'obligatoire' && c.id !== 'critere_8');
    const tousObligatoiresVerts = critèresObligatoires.every((c) => etat[c.id]?.verdict === 'vert');
    const critere8Verdict = etat['critere_8']?.verdict;
    const tousCritèresOk = critere8Verdict === 'vert';
    return tousObligatoiresVerts && tousCritèresOk ? 'vert' : 'rouge';
  };

  // Compter combien de critères obligatoires sont verts
  const criteresObligatoiresVerts = criteresParDefaut
    .filter((c) => c.type === 'obligatoire' && c.id !== 'critere_8')
    .filter((c) => etat[c.id]?.verdict === 'vert').length;
  const totalCritèresObligatoires = criteresParDefaut
    .filter((c) => c.type === 'obligatoire' && c.id !== 'critere_8').length;

  return null;
}
