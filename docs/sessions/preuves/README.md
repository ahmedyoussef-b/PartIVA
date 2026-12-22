# Preuves de session (persistance)

## Objet

Les preuves runtime (captures d'écran, logs `partiva-desktop.log`, sorties de commandes, exports) sont parfois produites dans `%TEMP%` ou dans des dossiers locaux non versionnés (`test-results/`, `playwright-report/` sont gitignorés). Ce dossier sert de zone de persistance **dans le dépôt** pour les preuves à conserver.

## Procédure manuelle (limitation acceptée)

1. **Créer un sous-dossier daté** : `docs/sessions/preuves/YYYY-MM-DD/` (ou `YYYY-MM-DD-<contexte>/`).
2. **Copier** les artefacts depuis `%TEMP%` / `test-results/` / dossier local vers ce sous-dossier.
   - Exemples : `partiva-desktop.log`, captures `.png`, exports `.json/.txt` de commandes.
3. **Nommer** les fichiers de façon explicite : `<sujet>-<contexte>-<horodatage>.<ext>` (éviter les noms génériques).
4. **Ne pas copier de secrets** : ne jamais versionner `.env*`, tokens, clés API, cookies de session, dumps DB contenant des données sensibles.
5. **Référencer** la preuve dans la dette/session concernée (chemin relatif dans le repo).
6. **Commiter** uniquement les preuves utiles à la traçabilité (pas les artefacts volumineux/reproductibles sans valeur).

## Limitations

- Procédure **manuelle** (pas de capture automatique vers ce dossier). Une automatisation (logger/capture écrivant directement dans `docs/sessions/preuves/` ou export CI vers artefacts versionnés) nécessiterait un changement de code/config — hors périmètre doc-only.
- `test-results/` et `playwright-report/` restent gitignorés (artefacts Playwright reproductibles).
- Les logs desktop `%TEMP%\\partiva-desktop.log` restent locaux au poste ; seule la copie explicitement sélectionnée est persistée.

## Référence

- Dette : `D-PREUVES-NON-PERSISTEES` (`docs/etat/DETTES.md`)
- Exemples existants : `docs/sessions/preuves/2026-12-15/`, `2026-12-18/`, `2026-12-19/`, `2026-12-21/`
