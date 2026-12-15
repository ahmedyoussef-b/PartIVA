# MGF Phase E.2 - Spec lecture (read-only)

Date: 2026-12-16
Commande/preuves: `Select-String` sur `docs/roadmap/ROADMAP_EVOLUTION.md` et `docs/etat/ETAT_COURANT.md` / `docs/etat/DECISIONS.md` (L88), puis extraction lignes 701-741 de `ROADMAP_EVOLUTION.md`.

## Extrait brut (ROADMAP_EVOLUTION.md:701-713)

701: | ~~Différé~~  Phase E | Orientation #4, cache #6, routabilité #9, feedback #10 | #4, #6, #9, #10 | Absorbé par E.2 / E.3 | - |
703: ### Phase E - Règles d'art avancées MGF (20 innovations, 3 vagues)
705: Décision `(do)` : la Phase E complète le Chantier 6 avec les 20 innovations (10 initiales + 10 nouvelles), organisées en 3 vagues. Priorité E.1 (règles électriques critiques).
707: | Vague | Innovations | Objet | Effort | Dépend de | Statut |
709: | **E.1 - Règles électriques critiques** | #1, #2, #3 (dérivées), #12 | Distance **broche-à-broche** (table d'offsets statique) : C2 <= 5 mm de U1.8, R1/R2 <= 10 mm de U1.7, C1 <= 10 mm de U1.6/2 ; ordre **électrique** U1 -> C2 -> R1 -> R2 -> C1 -> R3 -> D1 -> J1 `(dp)` | Faible | Axe 2 (clos) | à venir |
710: | **E.2 - Règles d'assemblage** | #4, #13, #14, #15, #16, #17, #19 | Courtyard IPC-7351 (Level B 0,25 mm), clearance de bord (125/25/10 mil), orientation cohérente (0/90/180°), THT perpendiculaire, tombstoning (pads symétriques), via-in-pad interdit | Moyen | E.1 | à venir |
711: | **E.3 - Règles de qualité** | #5, #6, #7, #8, #9, #10, #11, #18, #20 | Regroupement fonctionnel (blocs analogique/numérique ; prérequis `D-MGF-DECOUPLING-DISTANCE` C2-U1 21.63mm>5mm à traiter en E.3-a/E.2), séparation thermique, fiduciaux globaux/locaux, routabilité HPWL affinée, cache MGF, feedback loop | Moyen | E.2 | à venir |
713: **Réconciliation avec l'ancien « Différé » :** #4 (orientation) est absorbé par E.2 ; #6 (cache), #9 (routabilité) et #10 (feedback) par E.3. File FIFO et fantôme drag restent différés.

## Extrait brut (DECISIONS.md)
1084: la Phase E ajoute 20 innovations (10 initiales + 10 nouvelles) au Chantier 6, en 3 vagues : E.1 règles électriques critiques, E.2 règles d'assemblage, E.3 règles de qualité. Priorité E.1.
1086: #4, #6, #9, #10 absorbés par E.2/E.3 (File FIFO et fantôme drag restent différés).

## Extrait brut (ETAT_COURANT.md)
23: **MGF (dette active ajoutée O4) :** `D-MGF-DECOUPLING-DISTANCE` (Moyenne) - C2 à 21.63 mm de U1 (> 5 mm, règle DESIGN1), écart placement à traiter en E.2/E.3 (regroupement/découplage).

## Périmètre confirmé (ce que la spec dit)

- **Vague:** E.2 - Règles d'assemblage (dépend de E.1).
- **Innovations:** #4, #13, #14, #15, #16, #17, #19.
- **Items (6 domaines):**
  1. Courtyard IPC-7351 (Level B 0,25 mm) — #? (dans le lot E.2)
  2. Clearance de bord (125/25/10 mil)
  3. Orientation cohérente (0/90/180°) (absorbe ancien #4)
  4. THT perpendiculaire
  5. Tombstoning (pads symétriques)
  6. Via-in-pad interdit
- **Précondition mentionnée ailleurs:** `D-MGF-DECOUPLING-DISTANCE` (C2-U1 21.63mm>5mm) à traiter en E.3-a/E.2 (ROADMAP 711, ETAT 23).

## Non spécifié dans la roadmap (gaps à arbitrer avant prompt code)

- **Fichiers attendus:** non listés.
- **Fonctions/API attendues:** non listées.
- **Sous-lots (E.2-a/b/...):** non découpé; la roadmap donne une seule vague E.2.
- **Dettes attendues:** non listées explicitement (seule dette nommée liée = `D-MGF-DECOUPLING-DISTANCE` existante, à traiter en E.3-a/E.2).
- **Commit attendu:** non spécifié (pattern historique: `feat(mgf): ...` / `fix(pcb): ...`).
- **Critères runtime/preuves:** non spécifiés.
- **Mapping innovation# -> item:** partiellement implicite seulement (#4 = orientation), les #13-#17/#19 non détaillés individuellement.

## Conclusion (factuelle)

Spec E.2 existe mais est **compacte** (1 ligne de table + décisions). Périmètre fonctionnel = les 6 items listés ci-dessus, dépendant d'E.1. Avant émission d'un prompt d'implémentation, il faut arbitrer: découpage en sous-lots ou lot unique, fichiers/fonctions cibles, dettes à créer/fermer (dont `D-MGF-DECOUPLING-DISTANCE`), critères de preuve, et message de commit.
