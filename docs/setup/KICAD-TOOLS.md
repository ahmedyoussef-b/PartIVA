# kicad-tools (M3 — placement + DRC consultatif)

## Prérequis

- Python >= 3.10
- KiCad 10 installé (pour `kicad-cli`, référent DRC)

## Installation (hors dépôt)

    python -m venv %USERPROFILE%\.partiva\kct-venv
    %USERPROFILE%\.partiva\kct-venv\Scripts\pip.exe install kicad-tools==0.30.0

## Configuration

Définir `PARTIVA_KCT_CLI` (variable d'environnement ou `.env.local`) :

    PARTIVA_KCT_CLI=C:\Users\<user>\.partiva\kct-venv\Scripts\kct.exe

## Vérification

    %PARTIVA_KCT_CLI% doctor --format json

Doit retourner un JSON avec `installed_version`. Sinon : l'installation a échoué.

## Routes API dépendantes

- `POST /api/pcb/place-kct` — placement (`kct placement optimize`)
- `POST /api/pcb/check-kct` — DRC consultatif (`kct check`)

Sans `PARTIVA_KCT_CLI`, ces routes retournent une erreur explicite (`stage: 'doctor'`).
Pas de fallback PATH.
