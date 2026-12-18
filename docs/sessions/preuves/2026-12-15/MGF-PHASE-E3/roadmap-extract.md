# ROADMAP extract (E3-1)

Source: docs/roadmap/ROADMAP_EVOLUTION.md

## Lignes 703-713 (Phase E MGF)
703: ### Phase E - Règles d'art avancées MGF (20 innovations, 3 vagues)
705: Décision `(do)` : la Phase E complète le Chantier 6 avec les 20 innovations (10 initiales + 10 nouvelles), organisées en 3 vagues. Priorité E.1 (règles électriques critiques).
709: | **E.1 - Règles électriques critiques** | #1, #2, #3 (dérivées), #12 | Distance broche-à-broche (table d'offsets statique)... ordre électrique U1->C2->R1->R2->C1->R3->D1->J1 | Faible | Axe 2 (clos) | à venir |
710: | **E.2 - Règles d'assemblage** | #4, #13, #14, #15, #16, #17, #19 | Courtyard IPC-7351 (Level B 0,25 mm), clearance de bord (125/25/10 mil), orientation cohérente (0/90/180°), THT perpendiculaire, tombstoning (pads symétriques), via-in-pad interdit | Moyen | E.1 | clos code+tests+preuve script |
711: | **E.3 - Règles de qualité** | #5, #6, #7, #8, #9, #10, #11, #18, #20 | Regroupement fonctionnel (blocs analogique/numérique ; prérequis `D-MGF-DECOUPLING-DISTANCE` C2-U1 21.63mm>5mm à traiter en E.3-a/E.2), séparation thermique, fiduciaux globaux/locaux, routabilité HPWL affinée, cache MGF, feedback loop | Moyen | E.2 | à venir |
713: Réconciliation: #4 absorbé par E.2 ; #6 (cache), #9 (routabilité) et #10 (feedback) par E.3. File FIFO et fantôme drag restent différés.

## Mapping constaté
- Explicitement nommés dans 711: regroupement fonctionnel, séparation thermique, fiduciaux globaux/locaux, routabilité HPWL affinée, cache MGF, feedback loop (6 domaines).
- Numéros listés: #5,#6,#7,#8,#9,#10,#11,#18,#20. Mais #5/#7/#8/#11 ont aussi d'autres sens ailleurs dans la roadmap (anchors/score/feedback/placement composant par composant). #18/#20 non détaillés dans les sections lues.
- Décision: implémenter les 6 domaines explicitement nommés (minimal, no-invention). Ne pas inventer le sens de #11/#18/#20.
