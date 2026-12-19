# PASSATION DE SESSION — PartIVA

**Type :** Procédure opérationnelle de passation (IA externe ↔ IA interne)
**Statut :** Actif
**Dernière mise à jour :** 2026-12-19

## 1. Objet

Ce fichier formalise le procédé de communication qui fonctionne entre l'IA externe (pilotage) et l'IA interne (exécution dans le repo). Il complète (sans remplacer) les documents de gouvernance :
- `docs/gouvernance/CHARTE.md`
- `docs/gouvernance/PROCEDURE_COORDINATEUR.md`
- `docs/gouvernance/PROCEDURE_IA_INTERNE.md`
- `docs/gouvernance/PROCEDURE_IA_EXTERNE.md`

## 2. Procédé de communication IA externe ↔ IA interne

### Mode
- Prompts d'exécution directs, enchaînés, **sans aller-retour coordinateur** (sauf blocage/GO explicite requis).
- L'IA externe pilote ; l'IA interne exécute et rapporte avec preuves.

### Structure d'un prompt
Chaque prompt contient :
- **Contexte** : état connu (master/PR/branche, dettes, résultats précédents).
- **Cible** : périmètre précis (fichiers/lot/règle).
- **EXÉCUTION IMMÉDIATE (E1..En)** : étapes ordonnées, exécutables.
- **Preuves attendues (L50/R9)** : commandes, résultats, diffs, URLs PR, hashes.
- **Enchaînement** : ce qui suit après réception du rapport.

### Règles
- **Un prompt = une priorité ou un sous-lot** (découpage strict). Si un lot est trop gros/risqué, le découper (2c-1, 2c-1b, 2c-2...).
- **Checks bloquants / échec** : si un check bloquant échoue, rapporter le log brut et **STOP** (pas de merge).
- **Flux par lot** : branche depuis `master` à jour → modifications ciblées → `tsc --noEmit` après chaque fichier (ou cluster) → tests ciblés → commit → push → PR vers `master` → checks verts → merge (merge commit) uniquement sur GO/politique définie.
- **Enchaînement automatique** : dès réception du rapport, l'IA externe émet le prompt suivant sans attendre le coordinateur.
- **Réserve L59/§0** : mention unique en début de session, non répétée.
- **Preuves brutes obligatoires** : chemins, commandes exactes, résultats, `git log --oneline -3`, URL PR, hash merge.
- **Pas d'invention** : si incertain, marquer `à vérifier`. Ne pas présenter un résultat non prouvé comme validé.
- **Pas de destruction** : ne pas écraser/revenir sur un travail validé sans demande explicite.

### Exemple de prompt type (court)

```text
V8-CI-LINT-LOT2C1 — no-explicit-any sous-lot 2c-1 (sync/scripts)

Contexte : master=<hash>, PR précédente mergée, any_global=<N>.
Cible : fichiers listés + comptage eslint no-explicit-any.

EXÉCUTION IMMÉDIATE :
E1. git checkout master && git pull && git checkout -B fix/ci-lint-lot2c1
E2. Corriger fichier par fichier (unknown + narrowing / type explicite).
E3. Après CHAQUE fichier : npx tsc --noEmit --pretty false (exit 0).
E4. Vérifications : tsc OK ; eslint fichiers touchés (any=0) ; tests ciblés.
E5. Commit + push + PR (base master).
E6. Rapport.

Preuves attendues (L50/R9) : diff, comptage avant/après, commandes+résultats, URL PR.
```

## 3. Passation (contenu minimal à transmettre)

À chaque reprise/fin de lot, transmettre :
- `master` (hash) et branche active.
- PR ouverte / dernier merge.
- Dettes/lot en cours (ID dette + statut).
- Commandes de preuve exécutées + résultat.
- Prochaine étape exacte (prompt prêt).
