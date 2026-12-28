# DÉCISIONS VALIDÉES — PartIVA

**Dernière mise à jour :** 2026-11-30
**Source :** Création E3-S3 (référencé par `ETAT_COURANT.md` §5) ; synchronisation 2026-11-10 (session DOC-SYNC) ; ouverture V7 (session V7-OUVERTURE) ; clôture V7-B (session V7B) ; clôture V7-C → V7-H (session V7H).
**Statut :** Registre des décisions validées.

---

## 1. Décisions techniques (E16 → E26 — historique conservé)

### `D-E16-STEP-1` — Viewer STEP/IGES via occt-import-js

- **Date :** E16-R0b (cadrage) → E16-R1 (2026-10-19)
- **Décision :** Utiliser `occt-import-js` pour le support STEP/IGES dans le visualiseur 3D.
- **Justification :** Seule bibliothèque documentée pour STEP/IGES navigateur, sortie compatible Three.js.
- **Conséquences :** `CadViewer` créé, `ModelViewer` auto-détection, fixtures STEP/IGES, tests E2E.

### `D-E18-AUDIT-1` — Routes API `/api/audit` et `/api/materials`

- **Date :** E18-R1 (2026-10-20)
- **Décision :** Créer les routes API manquantes pour les pages admin audit et matériaux.
- **Justification :** Les getters `getAuditLogs()` et `getMaterials()` appelaient des routes inexistantes.
- **Conséquences :** Routes créées, fallbacks ajoutés dans `data-client.ts`.

### `D-E22-UI-1` — Refonte dashboard (KPI, 3D 2 colonnes)

- **Date :** E22-R1 (2026-10-21)
- **Décision :** Refondre le dashboard avec des KPI modernes et intégrer la 3D dans une disposition 2 colonnes.
- **Justification :** UI/UX inacceptable, 3D cachée derrière un onglet.
- **Conséquences :** `KpiCard` corrigé, layout 2 colonnes, `viewer-shell.tsx` créé.

### `D-E23-CRUD-1` — Page `/admin/pieces/nouveau`

- **Date :** E23-R1 (2026-10-21)
- **Décision :** Créer la page de création de pièce avec formulaire minimal (partNumber, name, description).
- **Justification :** Le bouton "Nouvelle pièce" redirigeait vers une route inexistante.
- **Conséquences :** Page créée, formulaire fonctionnel, API sécurisée (`requireAdmin`).

### `D-E24-PRISMA-1` — Pool Prisma explicite + `onPoolError`

- **Date :** E24-R1 (2026-10-21)
- **Décision :** Configurer explicitement le pool Prisma avec `connectionTimeoutMillis: 10_000` et `onPoolError`.
- **Justification :** Timeout sporadique sur le pooler Neon.
- **Conséquences :** Trace des erreurs pool, fail-fast à 10s.

### `D-E24-E2E-1` — Credentials E2E auto-suffisants

- **Date :** E24-R2 (2026-10-21)
- **Décision :** Aligner le seed sur `ADMIN_PASSWORD` pour les comptes E2E, et charger `dotenv` dans `playwright.config.ts`.
- **Justification :** Les tests USER/VIEWER échouaient en 401.
- **Conséquences :** 4 setups passent, fixture auto-suffisant.

---

## 2. Décisions de gouvernance (E26 — historique conservé)

### `D-E26-REFORME-1` — Réforme de la procédure de coopération

- **Date :** E26 (2026-10-21)
- **Décision :** Réformer l'infrastructure documentaire pour accélérer la coopération.
- **Justification :** Procédure actuelle trop lente (frictions de preuve, granularité trop fine, redondance documentaire).
- **Conséquences :** Création de `docs/gouvernance/`, `docs/modeles/`, `docs/etat/`, `docs/sessions/`.

### `D-E26-DETTES-1` — Scission `DEBT.md` en `DETTES.md` + archive

- **Date :** E3-S2 (2026-10-21) — *référence historique : scission `DEBT.md` → `DETTES.md` effectuée en E3-S2 ; conservée telle quelle par la réforme E26.*
- **Décision :** Séparer les dettes actives (dans `DETTES.md`) de l'historique des dettes clôturées (dans `DEBT_HISTORIQUE.md`).
- **Justification :** `DEBT.md` mélangeait actif et historique, contredisant la charte §10.
- **Conséquences :** `DETTES.md` (6 actives à l'époque), `DEBT_HISTORIQUE.md` (30 clôturées), `DEBT.md` archivé dans `docs/archive/DEBT.md` (E6).

---

## 3. Décisions V3, V4, V5, V6, V8 (synchronisation 2026-11-10)

### `V3` — OpenSERP (CLI puis HTTP)

- **Date :** 2026-11-07 (clôture).
- **Décision :** Connecteur OpenSERP (Bing) livré en HTTP pur, CLI abandonné.
- **Justification :** HTTP pur plus simple, plus testable.
- **Conséquences :** 3 dettes fermées (`D-V2-OPENSERP-NOT-IMPLEMENTED`, `D-V3-OPENSERP-CLI-ONLY`, `D-V13A-NAVIGATION-NOT-CLICKABLE`). `D-V3-OPENSERP-GOOGLE-CAPTCHA` reste ouverte (Google/Yandex/Ecosia/DDG bloqués, seul Bing fonctionne).

### `V4-A` — Auth validity + deep mode Playwright

- **Date :** 2026-11-07 (clôture).
- **Décision :** Validation runtime de l'auth (`get-session`), correction du deep mode Playwright (`waitForTimeout(500)`).
- **Justification :** `D-CAMPAIGN-CHECK-AUTH-VALIDITY` faux-positif/faux-négatif ; `D-E57-DEEP-MODE-PLAYWRIGHT` 2 tests fixme.
- **Conséquences :** 2 dettes fermées. `D-V14-ADMIN-DOWNLOAD-AUTH-BLOCKED` reclassée (bloquée V1.5).

### `V4-B` — Cache web (collision, GET aggregate, enabled option)

- **Date :** 2026-11-07 (clôture).
- **Décision :** Correctifs cache : hash `source+limit`, GET routé vers `aggregateSearch`, option `SEARCH_CACHE_ENABLED`.
- **Justification :** `D-V2-CACHE-KEY-COLLISION`, `D-V2-SEARCH-GET-NO-AGGREGATE`, `D-V2-CACHE-ENABLED-OPTION`.
- **Conséquences :** 3 dettes fermées.

### `V5` — Recherche multi-sources

- **Date :** 2026-11-07 (clôture).
- **Décision :** Multi-sources complet : UI `aggregateSearch` (V5-A), connecteur `geometric` (V5-B), TraceParts mock documenté (V5-C), E2E (V5-D), step.parts dynamique (V5-C-bis), CADENAS dynamique (V5-C-ter).
- **Justification :** Achèvement data réelle.
- **Conséquences :** `D-TRACEPARTS-CREDENTIALS` reste ouverte (mock documenté, badge UI).

### `V6` — Reset password (web + SMTP)

- **Date :** 2026-11-07 (clôture).
- **Décision :** Flux "mot de passe oublié" réel : SMTP via `nodemailer`, tokens 1 h, pages forgot/reset, anti-énumération.
- **Justification :** `D-AUTH-PASSWORD-RESET` — le lien pointait vers un mock.
- **Conséquences :** Dette fermée, testée runtime. Risque tracé : si `SMTP_HOST` absent en prod, le lien est loggé en clair.

### `V8` — Smart Router + Vue Hybride + Filtres + Bug fix

- **Date :** 2026-11-09 (clôture, PR #18 `c0c86a2`).
- **Décision :** Smart Router (aiguillage par source + fallback), validation formulaire client (toast + bordures rouges), Vue Hybride (Galerie + Tableau), Filtres avancés + "Charger plus", Bug fix filtres toujours visibles (L47).
- **Justification :** Catalogue dynamique.
- **Conséquences :** V8 close (PR #18 mergée). Leçon L47 actée.

---

## 4. Décisions Q1–Q6 (arbitrage du 2026-11-09)

| # | Question | Décision validée | Conséquence |
|---|---|---|---|
| **Q1** | Base de reprise | **(a)** Reprise sur `master` @ `c0c86a2` | Le prompt v4.0 est requalifié : état antérieur au merge PR #18. |
| **Q2** | Branche V8 / branche V7-B | **(a)** Supprimer `feat/v8-candidate-gallery` (local + origin) ; créer `feat/v7b-workspace-ia` depuis `master` | Respecte L46. Exécuté en 0-B/0-C/0-D. |
| **Q3** | Statut V7 | **(b)** Ouvrir V7 par un commit/PR dédié **avant** V7-B | Voir C3 : preuve git exigée. |
| **Q4** | Divergence documentaire | **(a)** Mettre à jour les 4 docs avant V7-B | Session documentaire préalable obligatoire. Exécutée en 1-A/1-B/1-C/1-D. |
| **Q5** | `PROMPT_DE_REPRISE.md` en `M` | **(a)** Commiter le fichier avant reprise | Exécuté en 0-A (`823103a`). |
| **Q6** | Mot de passe admin compromis | **(b)** — **requalifié par C1(a)** | Voir C1 : action critique non-dette. |

---

## 5. Décisions C1–C3 (arbitrage du 2026-11-10)

| # | Question | Décision validée | Conséquence |
|---|---|---|---|
| **C1** | Statut du mot de passe admin | **(a)** La v10 prime : action critique non-dette | **Q6(b) est requalifié en Q6(a')**. Le mot de passe admin figure dans `ETAT_COURANT.md` §« Actions critiques », **pas** dans `DETTES.md`. |
| **C2** | Date de référence | **(a)** Date = 2026-11-10 | Le prompt v11 est daté 2026-11-10. |
| **C3** | V7-A réellement commitée ? | **(b)** Preuve git exigée avant ouverture V7 | L'IA interne doit fournir le hash du commit V7-A. Sans preuve, Étape 2 suspendue (L50). **Prouvée en 2-A/2-A-bis : `530a0f3` + `recherche-client.tsx`.** |

**Note de requalification :** Q6(b) (dette suivie dans `DETTES.md`) est **remplacé** par C1(a) (action critique dans `ETAT_COURANT.md`). Les deux décisions sont conservées ici pour traçabilité (charte §9).

---

## 6. Décisions de méthode (Bloc 0 et Bloc 1, 2026-11-09 → 2026-11-10)

### `D-OBS1-GIT-BRANCH-HYGIENE` — Tracer `D-GIT-BRANCH-HYGIENE`

- **Date :** 2026-11-09.
- **Décision :** Tracer la dette `D-GIT-BRANCH-HYGIENE` (Basse) pour les 14 branches locales résiduelles, incluant `refactor/v7-clean-ui` (obsolète, mergée, aucun commit en avance — vérifié en 0-C-bis).
- **Justification :** Hygiène git, éviter la réutilisation accidentelle (L46).
- **Conséquences :** Dette ajoutée dans `DETTES.md` (1-B).

### `D-OBS3-REFACTOR-V7-CLEAN-UI` — Vérifier `refactor/v7-clean-ui` avant 0-D

- **Date :** 2026-11-09.
- **Décision :** Vérifier `refactor/v7-clean-ui` avant 0-D (fait en 0-C-bis), l'inclure dans `D-GIT-BRANCH-HYGIENE`, ne pas créer de dette séparée (sobriété §14).
- **Justification :** Éviter la sur-granularité.
- **Conséquences :** Branche vérifiée obsolète, incluse dans la dette globale.

### `D-L56-METHODE` — Méthode d'édition des fichiers Markdown volumineux

- **Date :** 2026-11-10.
- **Décision :** Pour les fichiers Markdown > 100 lignes, fournir le **fichier complet** et l'écrire via `[System.IO.File]::WriteAllText` (UTF-8 sans BOM), plutôt que des `.Replace()` ciblés.
- **Justification :** 1-A, 1-A-fix, 1-A-redo ont échoué (mojibake, `.Replace()` silencieusement ignorés). 1-A-redo-bis et 1-B ont réussi avec cette méthode.
- **Conséquences :** L56 actée. Appliquée à 1-B, 1-C, 1-D.

### `D-L57-SELECTSTRING` — Échappement des métacaractères regex dans `Select-String`

- **Date :** 2026-11-10.
- **Décision :** Dans `Select-String`, les métacaractères regex (`?`, `*`, `+`, `[`, `]`, `(`, `)`, `{`, `}`, `|`, `\`) doivent être échappés (`\?`) ou placés entre crochets (`[?]`), ou utiliser `-SimpleMatch` quand pertinent. Ne jamais coller de contenu Markdown/texte contenant `` [ ] :: ` `` `?` `*` `\` dans le terminal PowerShell — passer par un fichier temporaire ou une commande dédiée.
- **Justification :** En 1-C, un `?` non échappé a provoqué `Quantificateur {x,y} ne suivant rien` ; un collage accidentel de la leçon L55 a provoqué des erreurs de parsing.
- **Conséquences :** L57 actée. Les patterns `Select-String` des prompts suivants sont corrigés.

### `D-L58-MERGE-COMMITS` — `git show --name-only` sur merge commit

- **Date :** 2026-11-10.
- **Décision :** `git show --name-only` sur un **merge commit** ne liste **aucun fichier**. Pour vérifier le contenu d'un merge, utiliser `git diff --name-only <merge>^1 <merge>` (diff par rapport au premier parent).
- **Justification :** En 1-F, `git show --name-only` sur `11cc1f8` (merge PR #19) n'a listé aucun fichier ; `git diff --name-only HEAD^1 HEAD` a listé les 5 fichiers.
- **Conséquences :** L58 actée. L51 ne s'applique qu'aux commits **non-merge**.

### `D-L59-POWERSHELL-GLOBSTAR` — `Select-String` et `**` en PowerShell 5.1

- **Date :** 2026-11-10.
- **Décision :** En PowerShell 5.1, `Select-String -Path "**/*.tsx"` ne fonctionne pas (pas de globstar). Utiliser `Get-ChildItem -Path <dir> -Recurse -Include "*.tsx","*.ts" | Select-String -Pattern "..." -SimpleMatch`. Ne jamais laisser de placeholder `<hash>` dans une commande — le remplacer par le hash réel avant exécution.
- **Justification :** En 2-A-bis, `Select-String` avec `**` n'a trouvé qu'une occurrence sur cinq ; le fallback `Get-ChildItem` a trouvé les cinq. `git show <hash>` a échoué (placeholder non substitué).
- **Conséquences :** L59 actée. Les prompts suivants utilisent le fallback `Get-ChildItem`.

---

## 7. Leçons (L45 → L87)

- **L45** — `prettier --check` échoue souvent sur les fichiers modifiés par l'IA interne → toujours `prettier --write` avant commit.
- **L46** — Les commits poussés après le merge d'une PR nécessitent une **nouvelle PR** (ne pas réutiliser la branche supprimée).
- **L47** — Les filtres doivent **toujours rester visibles** (même à 0 résultat) pour permettre la réinitialisation.
- **L48** — `applySmartRoutes` / `aggregateSearchRouted` ne réutilise pas le cache de `_aggregateSearchInternal` → à renforcer.
- **L49** — `prisma migrate dev` échoue si le pooler est down (P1000) → utiliser `prisma db execute --file` pour appliquer la migration SQL manuellement.
- **L50** — Un rapport d'IA interne **n'est pas une preuve**. Toujours exiger les sorties brutes (`git log`, `TSC EXIT`, `ESLINT EXIT`, `curl`).
- **L51** — Un `git add` malformé (chemin inexistant, faute de frappe) est rejeté silencieusement par git, mais le commit peut réussir si le fichier était déjà indexé. Seul `git show --name-only <hash>` prouve le contenu réel d'un commit. **Toujours vérifier `git show --name-only` après chaque commit.**
- **L52** — `git branch <nom>` **crée** une branche sans y basculer. `git checkout -b <nom>` **crée et bascule**. Un prompt qui dit « créer la branche depuis `master` » doit préciser **explicitement** le basculement, et la preuve doit inclure `git branch --show-current` = nom de la branche.
- **L53** — Une preuve de lecture (`Get-Content`) doit être fournie **avant** la modification, pas après. Si le `git status --short` initial montre déjà le fichier modifié, la preuve R1 est invalide : restaurer et recommencer.
- **L54** — Un `git diff` **vide** après édition signifie que **rien n'a été modifié**. Avant de déclarer une étape close, vérifier que `git diff <fichier>` est **non vide** et que `git status --short` montre bien ` M <fichier>`. Ne jamais utiliser `git checkout --` / `git restore` pour « repartir de zéro » sans sauvegarde.
- **L55** — `Set-Content -Encoding UTF8` sur PowerShell 5.1 réencode le fichier et corrompt les accents (`é` → `�`). Utiliser `[System.IO.File]::WriteAllText($path, $content, [System.Text.UTF8Encoding]::new($false))`. `.Replace()` de .NET échoue **silencieusement** si la chaîne recherchée diffère d'un seul caractère.
- **L56** — Pour les fichiers Markdown > 100 lignes, **fournir le fichier complet** et l'écrire en une seule fois via `WriteAllText` (UTF-8 sans BOM), plutôt que des `.Replace()` ciblés. Vérifier avec `Format-Hex` (pas de BOM) et `Select-String` (contenu attendu).
- **L57** — Dans `Select-String`, les métacaractères regex (`?`, `*`, `+`, `[`, `]`, `(`, `)`, `{`, `}`, `|`, `\`) doivent être **échappés** (`\?`) ou placés entre crochets (`[?]`), ou utiliser `-SimpleMatch` quand pertinent. Un `?` non échappé provoque une erreur `Quantificateur {x,y} ne suivant rien`. Ne jamais coller de contenu Markdown/texte contenant `` [ ] :: ` `` `?` `*` `\` directement dans le terminal PowerShell.
- **L58** — `git show --name-only` sur un **merge commit** ne liste **aucun fichier** (le merge n'a pas de diff propre). Pour vérifier le contenu d'un merge, utiliser `git diff --name-only <merge>^1 <merge>` (diff par rapport au premier parent). L51 ne s'applique qu'aux commits **non-merge**.
- **L59** — En PowerShell 5.1, `Select-String -Path "**/*.tsx"` ne fonctionne pas (pas de globstar). Utiliser `Get-ChildItem -Path <dir> -Recurse -Include "*.tsx","*.ts" | Select-String -Pattern "..." -SimpleMatch`. Ne jamais laisser de placeholder `<hash>` dans une commande — le remplacer par le hash réel avant exécution.
- **L60** — Pas de backtick `` ` `` dans les chaînes à guillemets doubles ; utiliser `[char]96`. (Déjà appliquée, consignée ici pour cohérence de registre.)
- **L61** — En Mode R2, si le prompt unitaire et le READY sont reçus dans le même tour, l'IA interne signale l'écart dans l'accusé et poursuit.
- **L62** — Si un prompt unitaire référence un prompt antérieur (« cf. S1 »), l'IA externe doit le joindre à nouveau ou fournir le hash du tour. Un renvoi sans jointure ni hash est ambigu et peut conduire à une exécution partielle.
- **L63** — `webServer.timeout` (Playwright) plafonne le démarrage du serveur (`npm run build && npm run start`), pas la durée de la suite. Mesurer le bon poste (durée du build) avant de conclure sur un timeout.
- **L64** — `Get-Content -Tail` seul produit du mojibake en PS 5.1 (faux positif d'encodage). Pour l'intégrité accents : `ReadAllText(..., UTF8)`.
- **L65** — Un grep de mot-clé sans contexte sémantique est un faux positif (« abandon » l.77 = abandon du statique, pas du sidecar). Vérifier la phrase.
- **L66** — Une preuve d'existence n'est pas une preuve de contenu : ouvrir le fichier si son contenu est invoqué (`build-server.cjs`).
- **L67** — Une valeur qui semble fautive peut être un choix commité : `git show` du commit d'origine avant de qualifier de « régression » (`frontendDist`, 60af0f1).
- **L68** — Une correction factuelle dans un prompt doit elle-même être vérifiée contre le code : ne pas remplacer une erreur par une autre.
- **L69** — Une correction de qualification doit s'appliquer à toutes les occurrences du terme, pas seulement à celle citée dans le prompt.
- **L70** — `git show HEAD:<fichier> | Select-String` est inopérant en PS 5.1 pour un fichier nouveau (pipe + mojibake) ; utiliser `Out-File -Encoding utf8` puis `ReadAllText`.
- **L71** — `Get-Content "chemin/[projectId]/fichier"` échoue (crochets = wildcard) ; `-LiteralPath` obligatoire.
- **L72** — `git show <commit>` ne prouve pas l'exécution des tests ; les artefacts `test-results/` sont la seule preuve (succès OU échec).
- **L73** — `Select-String -SimpleMatch` ne matche pas les accents (`geometr` ≠ `géométrique`) ; doubler par lecture intégrale (L57 renforcée).
- **L74** — Un grep de mot-clé anglais sur du code ou des commentaires français produit des faux négatifs. Toujours doubler la requête par le terme français ET sa forme sans accent (réf. L73).
- **L75** — Ne jamais qualifier un mojibake de « bloquant » sur la seule sortie `Get-Content`. Trancher impérativement par `[System.IO.File]::ReadAllBytes` + `UTF8.GetString`. Citer une leçon ne suffit pas à l'appliquer.
- **L76** — Vérifier la surface réelle d'une applet PowerShell 5.1 par `Get-Command <applet> -Syntax` avant émission. `Format-Hex` n'a pas de paramètre `-Count` en 5.1.
- **L77** — Toujours préfixer `git diff` / `git log` / `git show` par `--no-pager` dans les blocs non interactifs, sinon la preuve est tronquée au premier écran (violation R9).
- **L78** — Un rapport d'agent intercalé dans une sortie brute n'est pas une preuve. S'il contredit les commandes réellement exécutées, il doit être écarté intégralement.
- **L79** — Ne jamais publier ou afficher une commande annulée ou erronée dans un prompt ; ne fournir que la version conforme (L60) pour éviter toute confusion d'exécution.
- **L80** — Vérifier la surface du crate installé (`~/.cargo/registry/src/<index>/<crate>-<version>/src/`) avant d'écrire du code : l'API core de Tauri 2.12.3 n'expose **aucun** sidecar (`process.rs` = `current_binary` + `restart` uniquement) ; le spawn passe par `tauri-plugin-shell` (`ShellExt::sidecar`).
- **L81** — Sur Windows, normaliser les chemins Tauri (`resource_dir()` renvoie un chemin verbatim `\\?\F:\…`) **avant** de les passer à un process enfant : Node échoue sinon en `EISDIR: lstat 'F:'`. Utiliser un helper de suppression du préfixe `\\?\`.
- **L82** — Pour une app GUI (windows subsystem), `log::info!` sur stdout est invisible : lancer l'exe via `Start-Process -RedirectStandardOutput/-RedirectStandardError` pour toute preuve de log ; `tauri-plugin-log` y écrit (niveau INFO inclus).
- **L83** — Un binaire de sidecar (`bundle.externalBin`) n'est résolu par Tauri qu'à **côté de l'exe** : en run non-bundlé, copier `binaries/node-<triple>.exe` dans `target/release/` (NSIS le fait en production).
- **L84** — Un hook de build qui injecte du **CJS** (`require(...)`) en tête d'un `server.js` **ESM** (Next.js 16 standalone) casse le démarrage : passer `PORT`/`HOSTNAME` par `.env()` plutôt que patcher le fichier.
- **L85** — Sur Windows, KiCad expose son API IPC via un **named pipe** `\\.\pipe\%TEMP%\kicad\api.sock` (nom = chemin complet ; ce **n'est pas un fichier**). La détection doit **énumérer `\\.\pipe\`**, pas utiliser `fs.existsSync`.
- **L86** — Build Next.js **standalone** : les chunks `.next/static` ne sont pas copiés automatiquement. Le script `build-server.cjs` doit **vérifier leur présence après copie** et échouer explicitement si absents (sinon `ChunkLoadError` / 404).
- **L87** — Fichiers **TOML créés sous PowerShell** : BOM UTF-8 (`EF BB BF`) possible. Le parsing Rust doit **retirer le BOM** (`U+FEFF`) avant de lire la première clé, sinon la 1re clé (`DATABASE_URL`) est invisible.

---

## 8. Notes

- **Mise à jour :** Les nouvelles décisions sont ajoutées ici après validation par le coordinateur.
- **Référence :** `ETAT_COURANT.md` §5 renvoie à ce fichier pour les décisions opérationnelles.
- **Archivage :** Les décisions obsolètes sont conservées ici (pas d'archivage séparé).
- **Traçabilité :** Les décisions E16 → E26 sont conservées intégralement (charte §9). Les décisions V3–V8, Q1–Q6, C1–C3, et les leçons L51–L59 sont ajoutées le 2026-11-10.

---

## 9. V7 — Ouverture formelle (2026-11-10)

### `D-V7-A-PROUVEE` — V7-A (Catalogue) fonctionnellement réalisée

- **Date :** 2026-11-10 (session V7-OUVERTURE).
- **Décision :** V7-A (Catalogue) est **fonctionnellement réalisée**. Preuves : `src/app/admin/demandes/[id]/recherche/recherche-client.tsx` (libellé « Recherche Multi-Sources » l. 340, `SearchState` l. 93, `setSearchState('running')` l. 183/232, `fetch('/api/search')` l. 245, `fetch('/api/search/photo')` l. 191) + commit `530a0f3` (`feat(V5-A): brancher l'UI Recherche Multi-Sources sur aggregateSearch`).
- **Justification :** C3(b) exigeait une preuve git de V7-A. La vérification UI/code (2-A-bis) a prouvé que le parcours existe fonctionnellement. Pas de commit dédié `V7-A` — couverture V5-A/V8.
- **Conséquences :** V7 est **ouverte formellement**. V7-B (Workspace IA) est la **prochaine étape**. Aucune requalification de V7-A en « à faire ».

### `D-V7-OUVERTURE` — Ouverture formelle de V7

- **Date :** 2026-11-10 (session V7-OUVERTURE).
- **Décision :** V7 (Reconstruction de pièce) est **ouverte formellement**. V7-A est prouvée, V7-B est la prochaine étape, V7-C/V7-D/V7-E restent à faire.
- **Justification :** Q3(b) exigeait une ouverture formelle de V7 avant V7-B. C3(b) exigeait une preuve V7-A. Les deux sont satisfaites.
- **Conséquences :** `ETAT_COURANT.md` reflète V7 ouverte. `INDEX.md` sera mis à jour en 2-C. V7-B peut démarrer après validation du coordinateur et production du plan détaillé.

---

## 10. V7-B — Clôture (2026-11-10)

### `D-V7B-CLOSED` — V7-B (Workspace IA) close

- **Date :** 2026-11-10 (session V7B).
- **Décision :** V7-B (Workspace IA) est **close**. Les 6 sous-tâches (V7B-1 → V7B-6) sont **validées** par le coordinateur, avec preuves brutes et 3 checks CI verts à chaque PR.
- **Justification :** V7B-1 (bouton Workspace + pré-chargement), V7B-2 (libellé Analyser + affichage dimensions), V7B-3 (libellé Reconstruire + export STL), V7B-4 (viewer 3D data URL STL), V7B-5 (validation + persistance), V7B-6 (tests). 6 commits, 6 PR mergées.
- **Conséquences :** V7-C (Reverse CAO) devient la **prochaine étape** de V7. V7-B est **close**, aucune réouverture sans arbitrage.
- **Preuves :**
  - V7B-1 : commit `9241a91`, PR #22 mergée `5e4ba47`.
  - V7B-2 : commit `680eaa0`, PR #23 mergée `aefd372`.
  - V7B-3 : commit `5b9d7db`, PR #24 mergée `b2c7b93`.
  - V7B-4 : commit `2388d61`, PR #25 mergée `61f2dd5`.
  - V7B-5 : commit `c01a2f5`, PR #26 mergée `0f8600b`.
  - V7B-6 : commit `daaa957`, PR #28 mergée `eb798c0`.

### `D-V7B-METHODE` — Méthode V7-B (par sous-tâches)

- **Date :** 2026-11-10.
- **Décision :** V7-B a été exécutée en **6 sous-tâches atomiques** (V7B-1 → V7B-6), chacune avec son prompt unitaire, ses preuves brutes, son commit et sa PR. **Aucune sous-tâche n'a été validée sans preuves brutes.**
- **Justification :** La granularité a permis d'isoler les erreurs (V7B-4 : TSC manquant ; V7B-6 : travail non fait sur la bonne branche) et de corriger sans casser le reste.
- **Conséquences :** Méthode à réutiliser pour V7-C, V7-D, V7-E.

---

## 11. V7-C → V7-H — Clôture (2026-11-10 → 2026-11-11)

### `D-V7C-CLOSED` — V7-C (Reverse CAO) close

- **Date :** 2026-11-10
- **Décision :** V7-C est **close**. Reverse CAO déjà fonctionnel (aucun code V7-C à ajouter).

### `D-V7D-CLOSED` — V7-D (Import CAO) close

- **Date :** 2026-11-10
- **Décision :** V7-D est **close**. PR #32 mergée (`73fedcf`). Migration `20261110215229_v7d_cadfile_request_link`. Route `/api/upload/cad`. Page `/admin/demandes/[id]/import-cad`. Bouton activé (ligne 212).

### `D-V7E-CLOSED` — V7-E (Orchestrateur) close

- **Date :** 2026-11-11
- **Décision :** V7-E est **close**. PR #34 mergée (`2627203`). Bouton « Lancer séquentiel » + bandeaux « Étape N/4 » dans les 4 méthodes. Non-intrusif (accès direct conservé).

### `D-V7F-CLOSED` — V7-F (Capitalisation BDD) close

- **Date :** 2026-11-11
- **Décision :** V7-F est **close**. PR #35 mergée (`a0ba816`). Tables `part_templates` + `solutions` (migration `20261111103515`). Server Actions CRUD (part-templates.ts + solutions.ts). Backend-only (pas d'UI).

### `D-V7G-CLOSED` — V7-G (Reconstruction CAO) close

- **Date :** 2026-11-11
- **Décision :** V7-G est **close**. PR #36 mergée (`580b87c`). Server Action `reconstructFromCad` (transaction atomique, confidence 85). 7 tests unitaires. Backend-only.

### `D-V7H-EN-COURS` — V7-H (Clôture doc) en cours

- **Date :** 2026-11-11
- **Décision :** V7-H est **en cours**. Décisions (l)=A (doc minimale), (m)=A (pas de tag).

### Décisions clés V7

| ID | Valeur |
| --- | --- |
| (d) | Orchestrateur = bouton + redirect + flag `?sequential=1` (non-intrusif) |
| (e) | Régénérer `migration.sql` avec `ON UPDATE CASCADE` (fait V7-D-2.9-fix) |
| (f) | `PartTemplate` + `Solution` séparés, `method/sourceMethod` String (enum Zod) |
| (g) | Backend-only (pas d'UI en V7-F/G) |
| (i) | Reconstruction backend-only (`reconstructFromCad`) |
| (j) | Zéro photogrammétrie (reportée V8) |
| (k) | `Solution.confidence = 85` par défaut |
| (l) | V7-H = doc minimale (5 fichiers) |
| (m) | Pas de tag (V7 est un incrément) |

---

## 12. Décisions clés V8

| ID | Valeur |
| --- | --- |
| (p) | Specs E2E admin → emplacement `e2e/admin/` (seul projet Playwright injecte `storageState`). Toute nouvelle spec admin DOIT y être placée. |
| (q) | PROPOSITION (non actée) : 3 checks R3 nécessaires mais non suffisants pour UI interactives — proposer un smoke test Playwright minimal pour les sous-étapes UI futures. À arbitrer en V8-B-2 ou ultérieur. |
| (r) | Schémas Zod Reverse Engineering : utiliser `z.string().cuid()` (et non `uuid()`) pour tous les ID Prisma. |
| (s) | Accessibilité label : tout `<Label>` doit avoir `htmlFor` et l'`<Input>` associé un `id` (pour `getByLabel` et l'accessibilité). |
| (t) | Tests d'intégration réels hors CI : le script `npm run test:sources` exécute `scripts/test-real-sources.ts` pour valider les sources externes sans bloquer Playwright. |
| (u) | Réforme gouvernance 3 acteurs (IA externe, coordinateur, IA interne). Rôles clarifiés : IA externe (analyse/planification), coordinateur (décision/transport), IA interne (exécution). |
| (v) | Logs structurés `[RE:...]` dans le flux Reverse Engineering (upload, preview, export, statut, étape, projet). V8-B-6-e. |
| (w) | Logs complets sur tous les boutons du flux RE (18 logs `console.info('[RE:...]`) — V8-B-6-f. |
| (x) | Upload CAO robuste (AbortController 30s, cursor-pointer dropzone, logs complets) — V8-B-6-g. |
| (y) | Éditeur 3D CadEditor (TransformControls, redimensionnement) + sauvegarde dimensions partielle — V8-B-6-h. |
| (z) | Pipeline STEP/IGES via libcascade (importCadFile + tessellateShape + OcctViewer) — V8-C-2a. |
| (aa) | Layout Workspace : flex (w-1/4, w-2/4, w-1/4) au lieu de grid (grid-cols-[1fr_2fr_1fr]) — plus fiable avec Tailwind 4. |
| (ab) | Workspace : panneaux Collecte et Assistant rétractables (toggle PanelLeft/PanelRight) pour maximiser l'espace du viewport. À implémenter en V8-D-5. |
| (ac) | Assistant IA (V8-D-5 / TÂCHE 2) : mock `AI_MOCK` en variable d'environnement de **dev manuel** (non câblée dans `playwright.config.ts` — voir `D-AI-MOCK-NON-CABLÉ`) ; `page.route('**/api/ai/chat')` = **seul mock E2E effectif** (`e2e/workspace/assistant-chat.spec.ts`) ; textarea React non pilotable par `fill`/`pressSequentially` → setter natif `HTMLTextAreaElement.prototype` + `input` event + `waitForChatHydrated` (`__reactProps`) — voir `D-CHAT-TESTABILITY`. |
| (ad) | Automatisation E2E des panneaux rétractables (V8-D-5 / TÂCHE 3) : `e2e/workspace/collapsible-panels.spec.ts` — 3 tests (toggle Collecte, toggle Assistant, masquage simultané) avec seed `localStorage['partiva-workspace-state']` et vérification du viewport (`w-2/4` / `w-3/4` / `flex-1`). Résout `D-V8-D-5-COLLAPSIBLE-VISUAL-VALIDATION`. |
| (ae) | PCB Core = source de vérité ; KiCad = représentation synchronisée. L'IA propose des actions structurées, le Core valide. |
| (af) | V1 = mode guidé uniquement ; mode automatique en V8-D-9. |
| (ag) | Bibliothèque curatée (50 composants) + prix ajustables admin. |
| (ah) | Mode Tauri hybride (IPC + CLI) — contourne les limitations IPC 9/10. |
| (ai) | Approvisionnement intelligent (BOM → prix/stock/alternatives). |
| (aj) | Revue de conception automatisée (design review). |
| (ak) | Simulation first-pass (SI/PI/EMC/Thermique). |
| (al) | Autoroutage assisté (Freerouting). |
| (am) | Templates de circuits de référence. |
| (an) | BDD locale = catalogue + prix ajustables, injection web → local unidirectionnelle. |
| (ao) | Formulaire intelligent 7 blocs (questions conditionnelles, suggestions IA, détection incohérences). |

---

## 13. Décisions FIX-DOC (2026-11-17)

### `ap-1` — Écart L56 toléré pour un fix ciblé §8

- **Date :** 2026-11-17 (session FIX-DOC-REPRISE).
- **Décision :** L'écart L56 (édition par remplacements ciblés via l'outil `edit` natif, au lieu de `WriteAllText` du fichier complet) est **toléré** pour un fix ciblé §8 (≤ 30 lignes/fichier), sous réserve de preuve d'intégrité.
- **Justification :** §8 prime pour les correctifs ciblés ; l'objectif de L56 (pas de BOM, accents intacts) est atteint et prouvé (`ReadAllBytes` → BOM = `False` ; `Select-String` → accents intacts).
- **Conséquences :** méthode actée pour les fix ciblés. Toute réécriture > 100 lignes reste soumise à L56 (`WriteAllText`, fichier complet).

### `ap-2` — Dépassement §8 assumé sur `ETAT_COURANT.md` (+48/−6)

- **Date :** 2026-11-17 (session FIX-DOC-REPRISE).
- **Décision :** Le dépassement de la limite §8 (≤ 30 lignes/fichier) est **assumé** pour la section « Écarts détectés » d'`ETAT_COURANT.md` (+48/−6).
- **Justification :** le tableau des 19 merges (#110 → #128) est incompressible ; l'externaliser créerait un fichier non listé (interdit par le périmètre de la session).
- **Conséquences :** audit exhaustif conservé. Toute réduction ultérieure devra préserver les 19 lignes, ou externaliser avec autorisation explicite du coordinateur.

### `ap-3` — `D-V8-D-4-COMPARE-VISUAL-VALIDATION` maintenue OUVERTE (résolution partielle)

- **Date :** 2026-11-17 (session FIX-DOC-REPRISE).
- **Décision :** La dette `D-V8-D-4-COMPARE-VISUAL-VALIDATION` est **maintenue ouverte**, requalifiée « résolution partielle — PR #128 ».
- **Justification :** `git show 621e1a4` prouve la présence de l'overlay 4 modes (`Original` / `Après Revue` / `Après Sourcing` / `Prêt Export`) et du curseur d'opacité, mais la zone de visualisation reste un **placeholder** (aucun rendu géométrique), aucune capture d'écran n'est fournie, aucun log `[OCCT:compare]` n'est émis, et l'exécution de `e2e/pcb/visual-comparison.spec.ts` n'est pas prouvée.
- **Conséquences :** fermeture impossible sans preuve (charte §10). Condition de résolution inchangée : protocole manuel + capture + preuve de run E2E.

### `ap-4` — Leçon L61 (Mode R2, READY dans le même tour)

- **Date :** 2026-11-17 (session FIX-DOC-REPRISE).
- **Décision :** Consigner la leçon **L61** : « En Mode R2, si le prompt unitaire et le READY sont reçus dans le même tour, l'IA interne signale l'écart dans l'accusé et poursuit. »
- **Justification :** lors de FIX-DOC-REPRISE, le prompt unitaire et la demande de validation ont été reçus dans le même tour ; l'absence de tour READY séparé a été signalée en §ERREURS/BLOCAGES de l'accusé sans bloquer l'exécution.
- **Conséquences :** L60 reste attribuée (pas de backtick dans les guillemets doubles) ; L61 est ajoutée en §7, titre « L45 → L61 ».

### `ap-5` — Solde S1 : alignement §4 et traçabilité de la session S1 (rétroactif)

- **Date :** 2026-11-17 (session FIX-DOC-DECISIONS-AP, solde S1.1).
- **Décision :** Deux points sont actés rétroactivement : **(A1)** l'alignement de `PROMPT_DE_REPRISE.md` §4 « Prochaine action attendue » sur les 3 options de l'en-tête et du §2 est **validé** ; **(A2)** la session `FIX-DOC-DECISIONS-AP` est **ajoutée** au tableau « 5 dernières sessions » de `PROMPT_DE_REPRISE.md` v8.2.
- **Justification :** (A1) supprime la contradiction interne constatée en S1 (en-tête et §2 portaient les options S1, le §4 portait encore les options périmées V8-D-8 / V8-D-9) ; (A2) assure la traçabilité de la sous-étape S1 dans le point d'entrée de reprise (charte §6).
- **Conséquences :** `PROMPT_DE_REPRISE.md` v8.2 est cohérent de bout en bout (en-tête = §2 = §4) ; la session FIX-DOC-DECISIONS-AP est traçable dans le tableau des sessions.

### `(ar)` — Desktop Tauri = sidecar connecté (option h)

- **Date :** 2026-11-17 (sessions T3.1 / T3.1-ter / T3.1-quater).
- **Décision :** Le desktop Tauri utilise un **sidecar connecté** (Next.js racine + **Postgres/Neon**) pour les routes **PCB/IA** ; le **catalogue offline** reste assuré par le store **Rust/SQLite** (`desktop/src-tauri/src/db.rs`, 5 migrations). **Aucun portage de schéma Prisma vers SQLite.**
- **Justification :** T3.1-ter (mesuré) : sous-ensemble desktop utile = **42/69 routes (61 %)** mais **100 % du schéma** à porter — 10 `enum` (non portés par Prisma/SQLite), `Unsupported("tsvector")` (l.90), `Unsupported("vector")` pgvector (l.176, **absent de SQLite**), `@db.Decimal` (l.272), 21 champs `Json`. Options écartées : (a) `DATABASE_URL` par install (secret par poste + offline impossible) ; (b) portage ciblé/complet (10-15 / 18-25 j/h, casse `tsvector` et `vector`) ; (c) SQLite Tauri + PCB web-only (**contredit T2**).
- **Conséquences :** PCB/IA **indisponibles hors ligne** (dépendance réseau) ; catalogue, auth et recherche locale **offline** ; config DB du sidecar **hors bundle**, fournie à l'installation (dette `D-V8-D-14-DB-CONFIG-POST-INSTALL`).
- **Réf. :** T3.1-ter (2026-11-17) ; spec `docs/v8-d14-pcb-desktop-spec.md` §3.

### `(aq)` — Timeout webServer 600_000 (décision mesurée)

- **Date :** 2026-11-17 (P6.1a-i, requalification de P1).
- **Décision :** `playwright.config.ts` `webServer.timeout` = 600_000 ms.
- **Justification :** mesure #2 (P6.1a) : `npm run build` en cache froid (compile Turbopack 3,2 min + TypeScript) **dépasse 300 s** → `Timed out waiting 300000ms from config.webServer`. `600_000` couvre le chemin réel. Le revert P1.1 (300_000) était fondé sur une mesure en cache tiède (239,2 s) non représentative. Réserve L50 levée par mesure fraîche (cache froid 192 s compile + TypeScript ; cache chaud 58,4 s).
- **Conséquences :** run E2E `--project=pcb` débloqué ; `D-V8-D-8-E2E-NON-PROUVE` peut être rejouée. `300_000` n'est plus la valeur de référence.

### `(as)` — Desktop Tauri = sidecar connecté + auth réelle + KiCad IPC (V8-D-14 close)

- **Date :** 2026-11-18 (V8-D-14, T3.0 → T5.1).
- **Décision :** Desktop Tauri = **sidecar connecté** (Next.js + Postgres/Neon) pour l'**authentification réelle** ; **catalogue offline conservé en Rust/SQLite** ; PCB Studio avec **détection KiCad via named pipe** `\\.\pipe\%TEMP%\kicad\api.sock` ; installeurs **NSIS + MSI** (fr-FR, en-US).
- **Justification :** décision (ar) + sessions T3.x/T4.x/T5.x (preuves runtime : `/api/health` 200, `[proxy] session=OK(ADMIN)`, `POST /api/pcb/ipc {action:"detect"}` → `available:true`).
- **Conséquences :** V8-D-14 **close** le 2026-11-18.

### `(at)` — Desktop : auth Better Auth (session), pas le keyring

- **Date :** 2026-11-18 (T4.7).
- **Décision :** le desktop utilise l'**authentification Better Auth réelle** (cookie de session `better-auth.session_token`), **pas le keyring Windows**. Le keyring reste utilisé pour les commandes Tauri spécifiques (sync), mais l'accès admin est basé sur la **session**.
- **Justification :** `admin/layout.tsx` et `auth-guard.tsx` s'appuient désormais sur `useSession()` (cookie), plus sur `loadToken()` (keyring).
- **Conséquences :** la boucle `/login` est supprimée ; `[proxy] session=OK(ADMIN)` prouvé.

---

## 14. Décisions V8-D-8 → V8-D-13 (2026-11-17)

**Origine :** 19 merges `097d7e1..216ed3e` (#110 → #128). 18 merges non tracés (#111 → #128) · 11 sous-étapes livrées sans entrée documentaire. Cette section résorbe l'écart (session P5, 2026-11-17).

| ID | Date | Décision | Justification (commit / PR) | Conséquences |
|---|---|---|---|---|
| `V8-D-8-a` | 2026-11-16 | CLI Adapter `kicad-cli` (ERC, DRC, exports) | `ebf221c` · PR #112 | Base d'exécution KiCad CLI |
| `V8-D-8-b` | 2026-11-16 | IPC Adapter (détection KiCad GUI, stubs) | `08b9f4a` · PR #114 | Voie GUI ouverte ; dette `D-PCB-KICAD-IPC-GUI-DEPENDENCY` |
| `V8-D-8-c` | 2026-11-16 | IPC Adapter version (détection version + tests `getVersion`) | `6b9d8e5` · PR #115 | Dépendance version ; dette `D-PCB-KICAD-VERSION-DEPENDENCY` |
| `V8-D-8-d` | 2026-11-16 | Parsing ERC/DRC (lecture JSON `kicad-cli`) | `d50a384` · PR #116 | Résultats exploitables par l'UI |
| `V8-D-8-e` | 2026-11-16 | UI statut KiCad + tableau de bord PCB Studio | `04be188` · PR #117 | Surface admin PCB |
| `V8-D-8-f` | 2026-11-16 | Sourcing BOM (recherche, coût, alternatives) | `6e69bbc` · PR #118 | Précurseur de V8-D-10 |
| `V8-D-8-g/h/i` | 2026-11-16 | Design review, autoroute, GLB viewer (PCB Design Studio complet) | `781544c` · PR #119 | Studio unifié ; `D-PCB-AUTOROUTER-ABSENT` |
| `V8-D-9` | 2026-11-17 | Mode automatique PCB | `fac14df` · PR #120 | Livrée **dans le même commit que V8-D-10-a** |
| `V8-D-10-a` | 2026-11-17 | Sourcing engine (MPN matching + alternatives) | `fac14df` · PR #120 | Moteur de sourcing |
| `V8-D-10-b` | 2026-11-17 | Sourcing UI | `b3ee599` · PR #121 | Table de sourcing |
| `V8-D-11-a/b/c` | 2026-11-17 | Real state analysis (règles physiques) + compliance panel + intégration | `b3ee599` · `5a6bb46` · `5e07d6f` · PR #121→#123 | Violations réelles affichées |
| `V8-D-12-a/b` | 2026-11-17 | Design review engine (règles + sévérité) + UI | `a9255a8` · `220a93f` · PR #124→#125 | Revue de conception |
| `V8-D-13-a/b` | 2026-11-17 | Export engine (BOM XLSX/CSV + Gerber ZIP) + UI | `fa4c3eb` · `d6c6a25` · PR #126→#127 | Exports fabrication ; aucune dette |
| `D-V8-D-4` | 2026-11-17 | Correctif comparaison visuelle (overlay 4 couleurs + slider) | `621e1a4` · PR #128 | **Résolution partielle** — cf. §13 `ap-3` |

> **Note de traçabilité (P5, 2026-11-17)** : les 11 sous-étapes ci-dessus ont été livrées entre `097d7e1` et `216ed3e` sans entrée documentaire. Cette §14 résorbe l'écart. Aucune de ces sous-étapes n'a de spec V8-D-14 associée ; aucune n'a de preuve E2E de succès (cf. dette `D-E2E-PREEXISTANT-FAILURES`).

---

---

## 15. Décisions Fast-Track P7 (2026-11-20 -> 2026-11-22)

**Origine :** Fast-Track P7 a livre 44 etapes validees (V1-V44) + 32 questions repondues (Q1-Q32) sur la fonctionnalite PCB, entre le 2026-11-20 et le 2026-11-22, sur la branche `fast-track/p7-dashboard-pcb`. Aucune de ces decisions n'avait ete portee au registre `DECISIONS.md` (ecart E10, SYNC-1-bis). Cette section resorbe l'ecart (session SYNC-2-b, 2026-11-22). **Source :** `docs/sessions/SUIVI_DISCUSSION_PCB.md`.

### 15.1 - Decisions de cadrage (V1-V29)

| ID | Decision | Justification | Consequences |
|---|---|---|---|
| V1 | Admin concoit/implanete depuis l'app, KiCad en arriere-plan, rendu dans notre zone | Objectif fonctionnel | - |
| V2 | Gauche = carte, droite = cahier des charges | Repartition de l'ecran | Layout 2 colonnes |
| V3 | Double affichage (KiCad embarque + vue PartIVA), bascule par bouton, source unique | - | - |
| V4 | Mode par defaut = vue PartIVA, KiCad sur demande | - | - |
| V5 | Perimetre V1 = placement seul (pas de pistes, pas d'autoroutage) | - | - |
| V7 | 8 regles de placement (1 champ = 1 composant, terme inconnu = message, auto-ref R1/R2, position algo puis corrigeable, grille 2,54 mm, rotation 0 deg, KiCad ferme = en attente, annuler dernier) | - | - |
| V8 | Referentiel : origine + dimensions de la carte obligatoires | - | - |
| V9 | Placement au clic reporte ; position vient de l'algorithme (V23) | - | - |
| V10 | Projet neuf : notre app ecrit le fichier de carte minimal au format KiCad 10 (10.0.8), squelette minimal valide | - | - |
| V11 | Demarrage d'un cahier des charges : formulaire dimensions editable + creation fichier automatique | - | - |
| V12 | Emplacement du fichier = poste admin (stable), chemin enregistre | - | - |
| V13 | Panneau droit = cahier des charges client (fenetre defilante) en haut + liste technique des champs/formulaires en dessous | - | - |
| V14 | L'IA lit le CDC et propose dimensions, liste composants, structure d'implantation (zones). Admin valide ou corrige ; rien n'est applique automatiquement | - | - |
| V15 | CDC = texte obligatoire (client remplit des champs, ou admin colle du texte). Pas d'OCR | - | - |
| V16 | Formulaire client restructure en 6 blocs (usage/function/processing/mechanical/manufacturing/quality) | - | - |
| V17 | Bibliotheque de modeles de reference en BDD locale, consultee par l'IA | - | - |
| V18 | Corpus de reference = cartes open source uniquement, format lisible (KiCad), source + licence obligatoires. Cible 20-50 modeles | - | - |
| V19 | Chaine : formulaire client -> CDC -> analyse IA + corpus -> proposition -> validation admin -> formulaire dimensions -> creation fichier -> placement | - | - |
| V20 | Declenchement IA automatique une fois a la creation, puis relance manuelle apres modification | - | - |
| V21 | Apres validation/correction, admin relance IA : champs retractables par composant, admin selectionne modele par modele | - | - |
| V22 | Placement reel : algorithme calcule coordonnees et envoie a KiCad | - | - |
| V23 | Position proposee (repartition zones, grille 2,54 mm) puis corrigeable par saisie X/Y et glisser-deposer. Remplace V7.4 | - | - |
| V24 | Corpus + bibliotheque en SQLite sur le poste admin (coherent avec V12) | - | - |
| V25 | Architecture hybride : Tauri 2 + sidecar Next.js (127.0.0.1) + SQLite local + PostgreSQL serveur | - | - |
| V26 | PCB exige le reseau (IA indispensable). SQLite local = stockage, pas mode hors ligne | - | - |
| V27 | Modele LLM = Groq openai/gpt-oss-120b (via GROQ_MODEL), sortie JSON stricte (maj B.1) | - | - |
| V28 | Seuil de compatibilite : tout ce qui depasse un score (ex. 80%), min 3 max 8 modeles par champ + lien "voir tout" | - | - |
| V29 | Pont KiCad = Node/sidecar (reutilise /api/pcb/ipc et kicad-ipc-adapter.ts) | - | - |

### 15.2 - Decisions de fiabilite (V30-V35)

| ID | Decision | Justification | Consequences |
|---|---|---|---|
| V30 | Completude + contradictions avant envoi formulaire (score + blocage si contradiction) | - | Non bloquant, avertir seulement (V30.3) |
| V31 | Provenance obligatoire : chaque valeur proposee cite sa source (phrase client ou ID modele corpus). Sans source = rejetee | - | - |
| V32 | Double passe + detection divergence : IA interrogee 2 fois, seules les valeurs stables sont retenues | - | - |
| V33 | Verification deterministe des composants : regles (pas IA) sur tension/courant/broches/decouplage + empreinte validee | - | - |
| V34 | Envoi sur a KiCad : controle geometrique + transaction idempotente + dry-run + reconciliation | - | - |
| V35 | Jeu d'evaluation de reference : 10 CDC types -> proposition attendue, rejoues a chaque changement de prompt/modele, avec score | - | - |

### 15.3 - Decisions de capitalisation et catalogue (V36-V44)

| ID | Decision | Justification | Consequences |
|---|---|---|---|
| V36 | Capitalisation : chaque projet accompli sauvegarde en BDD locale (CDC, proposition validee, composants, positions, fichier). 2 regimes legaux : modeles de reference (open source, licence) et projets accomplis (internes) | - | - |
| V37 | Recherche dans la bibliotheque = hybride (filtres structures + similarite sur champs textuels). IA reordonne top-5 seulement | - | - |
| V38 | Catalogue/stock composants : structure BDD locale avec empreinte, params electriques, prix, stock, fournisseur, datasheet. Stock reel avec avertissement seulement. 1 seul fournisseur par composant (Q27) | - | - |
| V39 | Compteur de prix : a chaque composant place/valide, prix unitaire s'incremente, affichage cout total | - | - |
| V40 | BDD vectorielle locale (SQLite + sqlite-vec), synchronisee avec corpus et catalogue | - | Differé Fast-Track (A7.3) |
| V41 | Schema par defaut du catalogue : table components (1 ligne = 1 composant, 1 fournisseur par ligne) | - | - |
| V42 | Format de fichier de carte : KiCad 10 (10.0.8), squelette minimal valide, verifie par ouverture dans KiCad | - | - |
| V43 | Le client remplit les 6 blocs dans son profil, puis envoie a l'admin (cree/met a jour la Request) | - | - |
| V44 | Correction de position = saisie numerique (X/Y) + glisser-deposer sur la vue (les deux) | - | - |

### 15.4 - Decisions d'architecture d'execution (Phases A-E)

| ID | Decision | Justification | Consequences |
|---|---|---|---|
| V45 | Schema Prisma regularise : RequestType, PcbProject.requestId (derive Fast-Track regularisee via migrate diff + resolve --applied). Nouveau champ PcbProject.kicadFilePath String? | - | Mitigations R8/R9 |
| V46 | Corpus + recherche FTS5 : composants reels (ComponentCatalog web -> SQLite local), sync incluse, recherche BM25 + stemming | - | Vectoriel differe (V37) |
| V47 | Recherche FTS5 cote Rust : search_components (FTS5 + repli LIKE), escape_fts5_query. Index vide -> repli LIKE | - | - |
| V48 | Securisation des routes PCB : requireAdmin() sur les 17 routes /api/pcb/* non protegees | - | Dette D-FT-P7-PCB-AUTH-GAP soldee |
| V49 | Analyse CDC client (Phase B) : LLM unifie callGroq, responseFormat json_object, validation Zod. POST /api/pcb/analyze : texte CDC -> exigences structurees + bouton Analyser | - | - |

### 15.5 - Decisions Phase C, D, E (Post-Fast-Track)

| ID | Decision | Justification | Consequences |
|---|---|---|---|
| C.1 | Placement pur : pxToMm (calibration), snapToGrid 2,54 mm, generateReference, clampToBoard, computePlacement | - | 16 tests |
| C.2 | PlacementPanel (<details>, usePcbEditor(), dimensions via parseKicadPcb, repli 100x80 mm, edition inline) | - | - |
| C.3 | Envoi KiCad : POST /api/pcb/components (persistance), scripts/kicad/place_footprints.py (batch transactionnel), POST /api/pcb/place/batch (borne 200), bouton "Placer dans KiCad" (dry-run par defaut -> persistance -> batch -> recap) | - | - |
| V30.3 | Qualite CDC : avertir seulement, ne pas bloquer (faux positifs possibles sur rails multiples) | - | Blocage a reconsiderer apres mesure golden set |
| V33-bis | Verification deterministe : verify-placement.ts (pur, tolerances 0,01 mm / 0,5 deg) + POST /api/pcb/place/verify (relecture parseKicadPcb) + verdict "N/N conformes" | - | 29 tests |
| V34-bis | Envoi sur durci : scripts Python (verrou .lck, controle bbox Edge.Cuts, backup .bak, reconciliation avec restauration), flags --force / --allow-outside, parseResult du bridge corrige | - | 47 tests |
| V35-bis | Golden set : 10 CDC realistes, scorer 0.3/0.4/0.3, orchestrateur sequentiel avec isolation des echecs | - | 20 tests, 0 reseau |
| V31-bis | Provenance : colonne source String? sur PcbRequirement (migration 20261121093328), analyze-mapping.ts (pur, 10 tests), prompt exigeant une citation exacte | - | UI Source + badge a verifier |
| V30-bis | Completude + contradictions : cdc-quality.ts (pur, 14 tests), conflits d'unites, unsourced, toVerify. Panneau Qualite du CDC | - | - |
| V32-bis | Double passe : consensus.ts (pur, 12 tests) - mergePasses, valeurs stables, divergences, onlyInPass1/2. Double passe active par defaut (2 appels LLM sequentiels) | - | Cout/latence x2 |
| V37-bis | Reordonnancement : rank-candidates.ts (pur, 11 tests) + classement IA du top-10 -> top-5, conditionne a rankCandidates && doublePass && candidates.length > 5 | - | Fallback (jamais de 502) |
| A2.5 | Saisie kicadFilePath : PATCH /api/pcb/projects/[id] (auth admin, validation .kicad_pcb, exists informatif). Composant KicadFileInput monte dans la barre haute du workspace | - | Dette D-FT-P7-KICAD-PATH-UNRESTRICTED partiellement mitigee |
| C1 | Sourcing composants : ComponentSourcingPanel + /api/pcb/requirements/source-components. IA propose une BOM (13-17 composants) depuis le CDC valide. Positions offsetees par rapport au plateau reel. Resolution automatique des empreintes KiCad | - | - |
| C2 | Compilation IA optimisee : /api/pcb/requirements/compile. Prompt couvrant les 6 categories -> completude 100% (6/6) | - | - |
| C.4 | PCB/KiCad bout-en-bout reserve au mode hybride Tauri (desktop/web). Production web : plateau reel charge et pret (verifie apres PR #148), suffisant a ce stade ; "Valider et placer dans KiCad" exige le mode hybride desktop/web | Python KiCad/pcbnew indisponible sur Vercel ; pas de placement cloud a ce stade | - |

### 15.6 - Notes de tracabilite

- **Source primaire :** `docs/sessions/SUIVI_DISCUSSION_PCB.md` (39 781 octets, 2026-11-22).
- **Source secondaire :** `docs/sessions/FAST_TRACK_P7.md` (14 209 octets, 2026-11-19).
- **Dettes associees :** voir `docs/etat/DETTES.md` section "Dettes Fast-Track P7" (portage SYNC-2-a, 2026-11-22).
- **Branche :** `fast-track/p7-dashboard-pcb` (42 commits d'avance sur master, merge-base `d50f4c0`).
- **Ecart E10 (DECISIONS.md sans entree Fast-Track) :** resorbe par cette section.
- **Non couvert par cette section :** les decisions de la Phase D et E sont des sous-etapes d'implementation (V30-bis a V37-bis, C1, C2) ; elles sont tracees ici pour memoire mais leur specification detaillee reste dans `SUIVI_DISCUSSION_PCB.md`.

### 15.7 - Decisions P11 — quota LLM (2026-11-24, PR #153)

| ID | Decision | Justification | Consequences |
|---|---|---|---|
| P11.1 | `analyze` : double passe et classement IA **desactives par defaut** ; idempotence par `PcbProject.cdcHash` | 3 appels LLM par defaut, puis recalculs identiques | 1 appel par analyse, **0** si le CDC est inchange ; V32-bis/V37-bis restent activables explicitement |
| P11.2 | `/api/pcb/requirements/parse` : **aucun appel LLM** | L'enrichissement n'etait ni persiste ni renvoye (appel mort) | Validation CDC gratuite ; l'analyse reste concentree dans `/api/pcb/analyze` |
| P11.3 | Cooldown providers et cache LLM **L1 memoire + L2 Prisma**, timeout DB 800 ms, reprise quota au minuit UTC | Etat purement memoire perdu a chaque instance serverless froide ; retry sur provider epuise | Migration `20261124120000_add_llm_state` requise ; sans elle, repli automatique sur L1 |
| P11.4 | Fallback etendu (Together, DeepInfra, Mistral, SambaNova) + `hasLlmProvider()` ; plus de garde dure sur `GROQ_API_KEY` | Clefs deja configurees mais inutilisees ; 502 systematique si Groq seul epuise | 6 providers ; la presence d'au moins une cle suffit |
| P11.5 | `providers-meta.ts` : metadata fournisseurs cote client, separee de `providers.ts`/`groq-client` | Le client embarquait Prisma/`pg` via `AssistantZone`, cassant le build Turbopack (`dns`/`fs`/`net`/`tls`) | Aucun import de code serveur dans un composant client |
| P11.6 | Invalidation du cache sourcing par `sourcingCache.cdcHash` | Un CDC modifie devait generer une nouvelle BOM ; un CDC identique ne devait rien recalculer | **0** appel si CDC inchange, 1 sinon |
| P11.7 | Coupe-circuit journalier **dur** a 100 000 tokens (UTC), persistant (`LlmDailyUsage`), avec repli memoire | `LLM_DAILY_TOKEN_BUDGET` n'etait qu'un log : aucun arret d'appel | Tout appel LLM est refuse au-dela du plafond ; migration `20261124130000_add_llm_daily_usage` requise pour le partage entre instances |
| P11.8 | Cache L2 pour chat/fiche et idempotence `/api/engine` ; rate limit photo | 2 routes n'avaient aucun cache, le moteur pouvait rejouer le pipeline complet | 0 appel sur requete identique ; -1 a -3 appels par Analyse |
| P11.9 | Seuil du coupe-circuit journalier acte a **200 000 tokens/jour** (statu quo du code, `DEFAULT_DAILY_TOKEN_BUDGET = 200_000` dans `src/lib/utils/llm-budget.ts`) ; doc v8.17 obsolete (100 k) corrigee | La doc mentionnait 100 k tokens/j alors que le code applique 200 000 ; contradiction levee par validation runtime | Preuve runtime 2026-12-03 : `[LLM:budget] Fournisseur épuisé { provider: 'groq', used: 202757, budget: 200000 }` puis bascule vers le provider suivant |

### 15.8 - Roadmap PCB Studio (P12, 2026-11-24)

| ID | Decision | Justification | Consequences |
|---|---|---|---|
| P12.0 | Chaine LLM → BDD → placement → KiCad → pistes considered **fonctionnelle mais partielle** | Routage assisté livre en PR #167 : 4 pistes, 1 zone GND, 3 vias ; DRC non vérifié et 13 composants sans net | Ne pas annoncer une « boucle complète terminée » |
| P12.1 | Roadmap 5 phases archivee dans `docs/roadmap/PCB_STUDIO_ROADMAP.md` | Passage prototype → outil d'ingenierie, par étapes incrémentales testables | Voir phases 1 à 5 du document |
| P12.2 | Demarrer par **1.3 edition manuelle de la netlist** + **1.1 prompt hierarchique** | Sans netlist complete et corrigeable, placement et routage restent inoperants | P0 ; phases 2-5 reportees |

---

## 16. Refonte PCB-only — arbitrages du 2026-11-30

Source : `docs/roadmap/REFONTE_PCB_ONLY.md`. Phases P0 a P6 executees et mergees sur `master` (PR #268 a #273) ; P7 (validation finale et application de la migration a Neon) reste a executer.

| ID | Decision | Justification |
|---|---|---|
| RPO-1 | `/demande` public conserve et reoriente en depot de cahier PCB ; formulaire connecte `/client/dashboard/creer-piece/pcb` conserve ; action serveur unique `createPcbRequest` | Pas de perte de prise de contact public, pas de duplication |
| RPO-2 | KPI admin PCB : projets, demandes en attente, exigences validees, plateaux DRC propre, score de routage moyen, exports fabrication | Couvre le cycle complet sans dashboard vide |
| RPO-3 | Donnees pieces historiques archivees (dump date) avant suppression par migration additive | Risque d'irreversibilite en production |
| RPO-4 | `RequestType.PIECE` conserve marque deprecated, aucune nouvelle creation, ecrans filtres sur `PCB` | Compatibilite des anciennes lignes, zero migration de conversion |
| RPO-5 | Execution par phases P0 a P7 avec revue utilisateur et PR verifiable par phase | Risques R1 (flux PCB) et R3 (drop BDD) |
| (ar) | Web = CDC uniquement (Étapes 1-2), Desktop = Conception/Pose-Routage/Gerber (Étapes 3-4). Le web ne doit pas embarquer les bibliothèques KiCad (415 MB, incompatible Vercel). Synchronisation via `/api/pcb/projects/[id]/sync` (GET CDC/SPEC/DESIGN/GERBER, POST DESIGN1/GERBER1). Réf. : limitation web 2026-12-07. |
| (as) | Sync unidirectionnelle web -> local : web (Postgres/Neon) = source de vérité CDC (étapes 1-2). Local SQLite (`prisma/dev.db`, cible alignée sidecar Tauri) = source de vérité conception (étapes 3-4). Sync via `/api/pcb/sync/web-to-local` (POST, projets `requirements_validated`, marque `syncedAt`, pas de suppression ; cible par défaut `prisma/dev.db`, override `DESKTOP_DB_PATH`). Purge web via `/api/pcb/sync/purge-web` (POST, dry-run par défaut, confirmation `PURGE_WEB_SYNCED` requise, supprime uniquement projets marqués synced). Mise à jour P2-B (2026-12-08, décision A/B = B) : alignement sur `prisma/dev.db` (sidecar prod déjà configuré via `%APPDATA%\PartIVA\db.toml` ; acceptation SQLite `file:` prouvée P4-reprise). P3 reste requis pour migrer `cmxcgfelq...` depuis `desktop.db` vers `prisma/dev.db`. |
| (aw) | M2.4 — préservation `confirmed` et sémantique `missing` : le forçage `to_verify` des contradictions croisées s'applique uniquement aux `answers` de statut `proposed` ou `to_verify`. Il ne rétrograde jamais `confirmed` (C6) et ne convertit jamais `missing` en `to_verify` (un champ "À préciser" doit rester identifiable comme non renseigné). Le trou C6 du chemin global (perte de `confirmed` via `buildAnswers`) est tracé séparément en dette `D-C6-GLOBAL-PATH-CONFIRMED` — il n'est pas corrigé par M2.4. |

### `(ax)` — C9 — Badges santé board (validé partiellement)

- **Date :** 2026-12-10
- **Décision :** Endpoint `GET /api/pcb/projects/[id]/health` (contrat figé : `board`, `drc`, `routing`, `design1`), composant `BoardHealthBadges` (4 badges, `data-testid` + `data-state`), intégration sous le stepper D10 (`page.tsx` +`space-y-2` +1 ligne). 5/5 tests unitaires, `tsc --noEmit` 0 erreur, E2E DOM validé sur projet vide. **Périmètre disjoint** avec `PcbWizard.tsx` L.332 (D3=iii) : C9 n'affiche pas DRC/composants, il ajoute Board + Routage + DESIGN1. **Dette ouverte** : `D-C9-SYNCED-NOT-PROVEN-E2E` (mapping `footprint`/`libName` non prouvé sur DESIGN1 réel). Décisions D1-D5 : β (endpoint dédié), b (badge DESIGN1 dans C9), iii (périmètre disjoint), sous stepper D10, 3 états board.

### `(ay)` — A2 — Propagation `design.kicadPcbPath` → `project.kicadFilePath`

- **Date :** 2026-12-10
- **Décision :** propagation dans `POST /api/pcb/design/route.ts` après `generateDesign`, **uniquement si `project.kicadFilePath` est null ou vide** (préserver un upload manuel). Best-effort (`try/catch` + `console.warn`). Aucune modification de `design-engine.ts` (la lib reste pure). Test 4/4, E2E : `null` → `F:\PartIVA\data\pcb-boards\cmxcgfelq00002ofc4sty18if\cmxcgfelq00002ofc4sty18if.kicad_pcb`. **Débloque la preuve E2E de C9.**

### `(az)` — C9 — Badges santé board (validé E2E complet)

- **Date :** 2026-12-10
- **Décision :** C9 passe de « validé partiellement » à **« validé E2E complet »**. `GET /api/pcb/projects/[id]/health` retourne `design1.status='synced'` sur `cmxcgfelq00002ofc4sty18if` (8 footprints, board chargé). Les 4 badges DOM sont corrects (`board=done`, `drc=done`, `routing=neutral`, `design1=done`). Mapping `footprint` corrigé en 2.B-ter (`Library:Name`). `D-C9-SYNCED-NOT-PROVEN-E2E` résolue.

### `(ba)` — C8 — Tests E2E éditeur (smoke) : implémenté, E2E non prouvé

- **Date :** 2026-12-10
- **Décision :** C8 est **implémenté** : 4 `data-testid` (`pcb-btn-pan`, `pcb-btn-nets`, `pcb-btn-3d`, `pcb-pipeline-stepper`), spec `e2e/pcb/editor-smoke.spec.ts` (6 tests), `tsc` 0 erreur. Les 6 comportements sont **prouvés manuellement** dans l'UI (board chargé, Pan/Nets/3D réactifs, stepper D10, badges C9). **Le spec Playwright n'a pas tourné** — dette `D-C8-SEED-SQLITE-CLIENT-VS-PG` tracée (ex-`D-C8-E2E-NOT-PROVEN`, requalifiée le 2026-12-10). Périmètre : A (littéral roadmap), board réel, `data-testid` ajoutés.

### `(bb)` — `playwright.config.ts` `webServer.timeout` : 10 min → 20 min

- **Date :** 2026-12-10
- **Décision :** `webServer.timeout` passe de `600_000` à `1_200_000`. Motif : ce disque dépasse systématiquement 10 min de build (mesuré 2 fois le 2026-12-10). Aucun impact sémantique sur les tests, aucun changement de `reuseExistingServer`/`baseURL`/port. **Ne pas confondre avec un contournement** : c'est un déblocage d'infrastructure, pas un ajustement de test.

### `(bc)` — E2E C8 vs PostgreSQL Docker : requalification (seed sqlite ↔ adapter PG)

- **Date :** 2026-12-10
- **Contexte :** exécution du spec C8 contre une base PostgreSQL jetable (Docker), après P2-bis (`PRISMA_SCHEMA`).
- **Constat :** 40/40 migrations appliquées (`MIGRATE_EXIT:0`, image `pgvector/pgvector:pg16` requise), `webServer` buildé et démarré (`Ready in 1227ms`), puis `global-setup` échoue au seed : `PrismaClientInitializationError: The Driver Adapter @prisma/adapter-pg ... is not compatible with the provider sqlite` (`getPrismaClient.ts:445`, `seed.ts:23`). Aucun des 6 tests n'a été exécuté.
- **Décision :** **ne pas patcher le code** (ni `seed.ts`, ni `global-setup.ts`). Requalifier la dette `D-C8-E2E-NOT-PROVEN` → `D-C8-SEED-SQLITE-CLIENT-VS-PG`, tracer les 2 écarts d'environnement (`D-C8-E2E-PGVECTOR-REQUIRED`, `D-PRISMA-MIGRATE-DOTENV-NEON`), et laisser les 4 pistes (a)-(d) à arbitrer en session ultérieure.
- **Leçon :** « un échec d'environnement n'est pas un échec de code » — confirmée une 2e fois. Ne pas requalifier un échec d'infrastructure en échec de code, et ne pas corriger à l'aveugle un seed dont le client/adaptateur sont incohérents par construction.

### `(bd)` — Re-run E2E C8 après correction seed : requalification + ouverture `D-E2E-TEST-DB-SCHEMA-DRIFT`

- **Date :** 2026-12-11
- **Contexte :** re-run E2E C8 après correction du seed (`41a6529`, `seed.ts` → `@/lib/prisma`).
- **Constat :** le seed **se connecte à PG** (`Datasource "db": PostgreSQL database "partiva_test" ... localhost:5433`), crée les users (`✅ Admin réel créé`, `✅ E2E users créés`), mais échoue sur des tables absentes : `P2021 TableDoesNotExist` sur `ruleCategory.create` (`seed.rules.ts` L.337) et `rule.count` (`seed.ts` L.258). Preuves : `psql \dt` → 27 tables, aucune `rule*` (toutes casses) ; `git grep -i "rule" -- prisma/migrations/` → exit 1, aucune sortie ; `model Rule`/`RuleCategory` présents identiquement dans `schema.prisma` (L.518/529) et `schema.web.prisma` (L.518/529), les deux schémas ne différant que par `provider`/`output`. **H1a confirmée** (migration manquante), H1b exclue (pas de divergence de schémas), H2/H3 exclues (aucune table `rule*`, aucune migration).
- **Décision :** requalifier `D-C8-SEED-SQLITE-CLIENT-VS-PG` → **Résolue** (cause client/adaptateur corrigée, prouvée) ; ouvrir `D-E2E-TEST-DB-SCHEMA-DRIFT` (**Active**) ; **ne pas patcher à l'aveugle** (ni `global-setup.ts` ni `seed.ts` ni `schema.web.prisma`).
- **Leçon :** « corriger une cause peut révéler la suivante » — ne pas confondre « la première erreur a disparu » avec « le problème est résolu ». Rappel `dotenv/config` fusionné dans `D-PRISMA-MIGRATE-DOTENV-NEON`.

### `(be)` — Requalification `D-E2E-TEST-DB-SCHEMA-DRIFT` : cause unique `3e9894a`, 5 points

- **Date :** 2026-12-11
- **Contexte :** tentative de migration ciblée `rules`/`rule_categories` via `migrate diff` + shadow DB.
- **Constat :** le delta contient **5 points**, pas 1 — `cdc_documents`, `cdc_selections`, `rules`, `rule_categories`, colonnes `pcb_checkpoints` (+ 4 `DROP DEFAULT` `pcb_routing_attempts`). **Cause unique :** `schema.web.prisma` créé dans `3e9894a` (2026-12-04, `--diff-filter=A`, 547 insertions, 0 suppression) après la dernière migration (2026-12-02), sans régénération des migrations. H-B (réécriture d'historique) exclue.
- **Décision :** requalifier `D-E2E-TEST-DB-SCHEMA-DRIFT` en **une seule dette** (pas de scission), documenter les 5 points, **ne pas créer de migration fourre-tout**. La migration ciblée sera un prompt séparé, point par point.
- **Leçon :** « un critère d'acceptation restrictif est un garde-fou, pas une formalité » — il a évité une migration fourre-tout. Et « ne pas multiplier les dettes sans cause distincte » — la scission proposée était artificielle.

### `(bf)` — Migration `sync_web_schema_drift` : `D-E2E-TEST-DB-SCHEMA-DRIFT` résolue

- **Date :** 2026-12-11
- **Contexte :** migration ciblée du drift web (5 points, cause unique `3e9894a`).
- **Constat :** delta `migrate diff` = exactement les 5 points (vérifié ligne à ligne), 41/41 migrations appliquées, tables/colonnes/défauts conformes sur la base de test.
- **Décision :** migration unique `20261211103120_sync_web_schema_drift` (commit `197724f`), preuve SQL versionnée dans `docs/etat/preuves/2026-12-11-migrate-diff.sql`. `D-E2E-TEST-DB-SCHEMA-DRIFT` → **Résolue**.
- **Leçon :** « une preuve versionnée doit être collée intégralement, pas seulement déclarée » — la réserve a été levée en collant le fichier (`git show 197724f:...`).

### `(bg)` — C8 : spec obsolète après le gate M2 (nouvelle dette)

- **Date :** 2026-12-11
- **Contexte :** re-run E2E C8 sous `--project=pcb` après correction `ids-setup`.
- **Constat :** auth OK, projet créé, board généré, mais page `/cahier-des-charges` chargée → 6 sélecteurs introuvables. Hypothèse : gate CDC M2 redirige (`parse` ne valide plus).
- **Décision :** créer `D-C8-SPEC-OBSOLETE-GATE-M2` (nouvelle dette, cause distincte de `D-C8-SEED-SQLITE-CLIENT-VS-PG` qui reste Résolue) ; cadrage lecture seule avant toute correction ; ne pas patcher à l'aveugle.
- **Leçon :** « un spec qui suppose un parcours utilisateur doit être aligné sur le parcours réel — le gate M2 a changé le parcours, le spec ne l'a pas suivi ».

### `(bh)` — C8 prouvé E2E (6/6) : `D-C8-SPEC-OBSOLETE-GATE-M2` résolue

- **Date :** 2026-12-11
- **Contexte :** re-run E2E C8 sous `--project=pcb` après correction du sélecteur test 5 (`8a18d35`).
- **Constat :** **10 passed, 0 failed** (`PLAYWRIGHT_EXIT:0`, 13.8m) ; les 6 tests C8 sont verts (board, Pan, Nets, 3D, stepper, badges). Migrations 41/41 (`MIGRATE_EXIT:0`), seed OK (`users: 4 · rules: 27`), aucun conteneur orphelin, HEAD `8a18d35`.
- **Décision :** `D-C8-SPEC-OBSOLETE-GATE-M2` → **Résolue**. Ouvrir `D-CDC-GATE-VS-VALIDATE-INCONSISTENCY` (`validate` refuse 0 requirement, `evaluateCdcGate` l'accepte avec statut validé).
- **Leçon :** la preuve E2E a demandé 5 couches successives (schéma, seed, ids-setup, gate, sélecteur) ; chaque couche corrigée révélait la suivante. Ne pas conclure avant la mesure finale.

### `(bi)` — `D-CDC-GATE-VS-VALIDATE-INCONSISTENCY` : asymétrie entrée/sortie documentée, pas d'alignement

- **Date :** 2026-12-11
- **Contexte :** cadrage lecture seule après ouverture de la dette (`d318b5c`).
- **Constat :** `validate` (porte d'entrée) exige un CDC complet ; `evaluateCdcGate` (porte de sortie) tolère 0 requirement + statut validé pour les projets historiques. Comportement documenté (`cdc-gate.ts` L.84-86), testé (`cdc-gate.test.ts` L.75), et **le cas existe en base web** : 1 projet réel à 0 exigence + statut validé (`cmwqv2v98003no0fcggt14nns`, requête lecture seule via `pg`). `board/route.ts` L.313 `reset` pose le statut hors `validate` (contournement E2E), seule branche du handler concernée, protégée par `requireAdmin`.
- **Décision :** documenter la coexistence (option 3). Ne pas aligner `validate` sur le gate (ouvrirait la validation de CDC vides) ni le gate sur `validate` (casserait les projets historiques).
- **Leçon :** « deux fonctions qui décident du même gate ne sont pas forcément en contradiction : elles peuvent répondre à deux questions différentes (entrée vs sortie) ».

### `(bj)` — `D-C8-E2E-FALSE-POSITIVE-TIMEOUT` requalifiée « Non applicable » (prémisse fausse)

- **Date :** 2026-12-11
- **Contexte :** premier geste sur la dette (effort faible annoncé) avant tout correctif.
- **Constat :** `git grep "Chargement" -- "e2e/**"` → une seule occurrence, `e2e/admin/dashboard.spec.ts` L.8 (`toHaveCount(0)`, mécanisme différent et légitime) ; `git grep "textGone" -- "e2e/**"` → aucune occurrence (`EXIT:1`). Le spec C8 ne contient pas l'attente décrite.
- **Décision :** requalifier « Non applicable » par preuve, sans correctif de code.
- **Leçon :** « vérifier la prémisse d'une dette contre le code avant d'ouvrir un chantier — une dette non relue est une dette fantôme. »

### `(bk)` — `D-C8-E2E-PGVECTOR-REQUIRED` résolue : image PG de test formalisée

- **Date :** 2026-12-11
- **Contexte :** cadrage lecture seule (image `pgvector/pgvector:pg16` nécessaire mais non formalisée).
- **Constat :** migration `20261010133855` exige `CREATE EXTENSION vector`, colonne `vector(768)`, index HNSW → dépendance réelle. Aucune référence à l'image dans `playwright.config.ts`, `e2e/`, CI, ni compose. CI : placeholders (`ci.yml` L.52-53), aucun service PG.
- **Décision :** formaliser par `docker-compose.test.yml` versionné (port 5433, healthcheck) + note dans `playwright.config.ts`. **Ne pas** provisionner la CI dans ce prompt (décision d'infra séparée) → ouvrir `D-CI-PG-SERVICE-MISSING`.
- **Leçon :** « un prérequis exécutable (lancer une image) se versionne dans un compose, pas dans une phrase de README — la doc dérive, le compose non. »

### `(bl)` — `D-SOURCING-NETS-SLOW` requalifiée « Non reproduit à chaud » (artefact de compilation dev)

- **Date :** 2026-12-11
- **Contexte :** profilage lecture + mesure, avant toute optimisation (Charte : mesurer avant de conclure).
- **Constat :** BDD ~7 ms (SQLite, 5 mesures) ; endpoint à chaud 89-185 ms (appels 2-3), appel 1 froid 1732 ms ; chiffre historique 3437 ms = premier appel dev (compilation à froid). Aucun goulot de 3,4 s en régime établi.
- **Décision :** requalifier « Non reproduit à chaud » avec réserve prod tracée (mesure SQLite dev, PG prod non mesurée). **Pas d'optimisation de code** ; **pas de dette dérivée préventive** (rouvrir sur signal prod).
- **Leçon :** « mesurer en régime établi avant de conclure sur une performance — un premier appel en dev mesure la compilation, pas le traitement. »

### `(bm)` — Passage docs de consolidation après 9 requalifications

- **Date :** 2026-12-11
- **Contexte :** après une série de requalifications, vérifier la cohérence des renvois croisés dans `docs/etat/`.
- **Constat (cartographie `rg`) :** une seule incohérence de renvoi — `DETTES.md` L.840 citait encore l'ancienne description de `D-SOURCING-NETS-SLOW` (3,4 s, à optimiser). Les autres mentions (`D-C8-E2E-FALSE-POSITIVE-TIMEOUT`, `D-C8-E2E-PGVECTOR-REQUIRED` → Résolue, `D-CDC-GATE…` → Résolue, décisions `(bj)`-`(bl)`) sont cohérentes. `.env.test.example` L.1 avait `DATABASE_URL=` vide alors que `docker-compose.test.yml` fixe `:5433`.
- **Décision :** corrections ciblées uniquement — L.840 alignée sur le statut actuel ; `.env.test.example` renseigné avec l'URL de test du compose (`postgresql://partiva_test:partiva_test@localhost:5433/partiva_test`). Pas de réécriture de masse.
- **Leçon :** « les listes agrégées et les renvois croisés dérivent plus vite que les entrées qu'ils citent — une passe de consolidation après une série de requalifications évite qu'une dette fantôme réapparaisse par copier-coller. »

### `(bn)` — `D-PRISMA-MIGRATE-DOTENV-NEON` résolue : `db:migrate:web` sécurisé par script + garde

- **Date :** 2026-12-11
- **Contexte :** cadrage lecture seule (cartographie dotenv + chemins `migrate deploy`).
- **Constat :** `global-setup.ts` protégé (`.env.test` `override: true`) ; chemin dangereux = `npm run db:migrate:web` (`.env` Neon, pas de forçage). Autres chemins échouent sur sqlite avec URL Neon (`P1013`).
- **Décision :** (E1) script `db:migrate:test` (URL locale `:5433`) + (E3) doc + garde localisée `scripts/migrate-web-guard.mjs` (bloque si URL non locale et `PARTIVA_ALLOW_REMOTE_MIGRATE !== 'true'`). **(E2) garde globale refusée** (risque de faux positif CI/staging).
- **Leçon :** « un chemin de migration dangereux se sécurise par un script dédié et une garde explicite, pas par une consigne dans un README — la doc dérive, le script bloque. »

### `(bo)` — `D-CI-PG-SERVICE-MISSING` résolue (G2) + retrait du job `e2e` mort

- **Date :** 2026-12-11
- **Contexte :** cadrage lecture seule (`ci.yml`, `gh run list`, `global-setup.ts`).
- **Constat :** job `e2e` en `workflow_dispatch` uniquement (jamais sur push/PR) ; aucun run E2E récent ; **incompatibilité factuelle** `global-setup.ts` L.8-9 (exige `localhost/partiva_test`) ↔ secrets Neon (L.69-71) → job inopérant ; pas d'étape `migrate deploy`.
- **Décision :** G2 — E2E local-only documenté ; job `e2e` **retiré** de `ci.yml` (squelette mort) ; `D-E2E-CI-JOB-DEAD` ouverte pour trancher réparer-vs-supprimer en session dédiée.
- **Leçon :** « un job CI qui ne peut pas fonctionner est plus dangereux qu'un job absent — il donne l'illusion d'une couverture. Retirer le squelette mort avant de documenter la décision. »

### `(bp)` — `D-E2E-CI-JOB-DEAD` fermée (H2) : E2E local-only acté, job `e2e` non réintégré

- **Date :** 2026-12-11
- **Contexte :** cadrage lecture seule après retrait du job `e2e` (`b774034`).
- **Constat :** conditions R1-R4 aucune satisfaite — aucun service PG, pas de `migrate deploy`, `DATABASE_URL` distante, `seed.ts` L.257 ne crée aucune `request` et `ids.setup.ts` L.15 exige `requests.length >= 1`. H1 (réparer) exigerait de toucher le seed (code métier) ou `ids.setup.ts` (code de test) ou les dépendances `ids-setup` — hors périmètre d'une réparation CI.
- **Décision :** H2 — suppression définitive. E2E local-only documenté (`deployment.md` § 5.4) ; `D-E2E-CI-JOB-DEAD` fermée ; **aucune dette dérivée** (pas de dette préventive). Les prérequis d'une éventuelle réouverture sont tracés **dans** le bloc de dette résolue.
- **Leçon :** « une dette non actionnable se ferme avec ses prérequis tracés, pas en la laissant Active indéfiniment — un registre de dettes n'est pas une archive de questions ouvertes. »

### `(bq)` — B4 (Layout Snapshot) requalifié : cadrage fonctionnel avant code (`D-B4-SNAPSHOT-SCOPE`)

- **Date :** 2026-12-11
- **Contexte :** cadrage lecture seule de B4 (roadmap L.259) avant tout chantier.
- **Constat :** B4 partiellement implémenté — `PcbCheckpoint.snapshot` (schema.prisma L.330), `PcbVersion.snapshot` (L.347), `POST /api/pcb/checkpoint`, `POST /api/pcb/rollback`, `CapitalizeButton` (`checkpointId`). **3 questions non tranchées** : source de vérité (DB vs fichier KiCad vs double), déclencheur de capture, sémantique du rollback. **Aucune dépendance B4↔C7 documentée** (l'affirmation antérieure était une inférence).
- **Décision :** ouvrir `D-B4-SNAPSHOT-SCOPE` (cadrage fonctionnel, effort faible) **avant** tout code B4 ; annoter la roadmap ; ne pas lancer de chantier B4 tant que les 3 questions ne sont pas tranchées.
- **Leçon :** « cadrer avant de coder — un chantier dont la moitié existe déjà cache ses difficultés dans les décisions non tranchées, pas dans le code à écrire. »

### `(br)` — B4 découpé en 3 lots : B4.1 fait, B4.2 auto, B4.3 KiCad optionnel

- **Date :** 2026-12-11
- **Contexte :** cadrage lecture seule `D-B4-SNAPSHOT-SCOPE` (3 questions).
- **Constat :** snapshot actuel = DB seule (`checkpoint.ts` L.4-22), manuel (`POST /api/pcb/checkpoint`), rollback DB seule (L.48-68). Fichier KiCad jamais capturé ; restauration fichier **impossible** sans nouveau code. ≈ 7 points d'écriture `PcbComponent` + ≈ 10+ `PcbNet` sans point commun.
- **Décision :** découper B4 en 3 lots — **B4.1** (manuel DB-only) **déjà fait** ; **B4.2** (auto sur déclencheur unique, candidat `board/reset`) → `D-B4-AUTO-SNAPSHOT` ; **B4.3** (fichier KiCad + checksum, optionnel) → `D-B4-KICAD-SNAPSHOT`. Fermer `D-B4-SNAPSHOT-SCOPE`. Ne pas lancer B4 comme chantier unique.
- **Leçon :** « un chantier dont la moitié existe déjà cache ses difficultés dans les décisions non tranchées — découper en lots livrables plutôt que promettre un bloc irréaliste. »

### `(bs)` — B4.2 spécifié : déclencheur `board/reset`, libellé `auto-reset-<ISO>`, rétention 10, snapshot transactionnel

- **Date :** 2026-12-11
- **Contexte :** cadrage lecture seule `D-B4-AUTO-SNAPSHOT` (3 questions).
- **Constat :** `board/reset` est le seul point qui supprime composants + nets + réinitialise `kicadFilePath` ; `createCheckpoint` non transactionnel (`checkpoint.ts` L.4-30) et sans client `tx` ; identité utilisateur non exposée au handler ; aucune rétention générale.
- **Décision :** (Q1) déclencheur = `board/reset` seul, snapshot avant `writeFileSync` L.285 ; (Q2) libellé = `auto-reset-<ISO>` ; (Q3) rétention = 10 derniers `auto-reset-*`, purge à la création, snapshots manuels non concernés. **Contrainte :** ajouter un paramètre `tx` à `createCheckpoint` pour rendre le snapshot atomique avec `reset`. Ouvrir `D-B4-AUTO-SNAPSHOT-IMPL`.
- **Leçon :** « un snapshot préalable à une suppression doit être atomique avec elle — sinon il peut capturer un état partiel. Trancher la transaction avant le déclencheur. »

### `(bt)` — B4.2 implémenté : snapshot transactionnel sur `board/reset`, rétention 10 (commit `c4d0c49`)

- **Date :** 2026-12-11
- **Contexte :** implémentation du cadrage `D-B4-AUTO-SNAPSHOT` (commit `c4d0c49`).
- **Constat :** `createCheckpoint` accepte `tx?` (comportement sans `tx` inchangé) ; `purgeAutoCheckpoints` garde 10 `auto-reset-*`, ne touche pas aux manuels ; `board/reset` crée le snapshot en **première** opération de la transaction (avant `deleteMany`), purge après. **16/16 tests passés**, `TSC_EXIT:0`.
- **Décision :** `D-B4-AUTO-SNAPSHOT-IMPL` → **Résolue**. Friction de convention (`npm run test` absent) tracée, non bloquante.
- **Leçon :** « un snapshot préalable à une suppression doit être atomique avec elle — le test qui vérifie l'ordre prouve l'atomicité, pas l'affirmation. »

### `(bu)` — B4.3 cadré et requalifié « optionnel, non planifié » (condition de déclenchement)

- **Date :** 2026-12-11
- **Contexte :** cadrage lecture seule `D-B4-KICAD-SNAPSHOT` (3 questions).
- **Constat :** rien n'est stocké du fichier KiCad (plateau sur disque, `kicadFilePath`) ; `AUCUN_CHECKSUM` du plateau ; rollback DB seule (`checkpoint.ts` L.80-100). Plateau reconstructible depuis DESIGN1 mais **pas** depuis `PcbComponent`+`PcbNet`. Taille du `snapshot` Json non mesurée. `PcbVersion` sans writer trouvé.
- **Décision :** (Q1) stockage = extension du `snapshot` Json existant (pas de migration) ; (Q2) checksum = SHA-256 du contenu fichier ; (Q3) rollback = DB seule + avertissement si divergence (atomique seulement si valeur métier). **B4.3 requalifié « optionnel, non planifié »** — condition de déclenchement : besoin métier documenté. Pas de dette préventive.
- **Leçon :** « une option technique sans besoin métier documenté n'est pas une dette à planifier — c'est une réserve à tracer. Rouvrir quand le besoin apparaît, pas avant. »

### `(bv)` — Roadmap corrigée : B5/D10 implémentés, B6 bloqué par M2.3 (`D-M2.3-WHATIF-SCOPE`)

- **Date :** 2026-12-11
- **Contexte :** cadrage lecture seule B5/D10/B6.
- **Constat :** **B5** (validation croisée board ↔ DESIGN1) est implémenté (`board-design-diff.ts`, `BoardDesignComparisonPanel.tsx`, 6 tests, `af0da30`) ; **D10** (assistant guidé CDC→Gerber) est implémenté (`pipeline-steps.ts`, `PcbPipelineStepper.tsx`, 6 tests, `d46bbd9`). La roadmap les disait « À planifier » (L.260, L.275) — **statut obsolète**. **B6** (What-If layout) dépend de **M2.3** (non implémenté, définition d'une ligne, L.80) — **non cadrable**.
- **Décision :** corriger la roadmap (B5/D10 → Implémenté, B6 → Bloqué M2.3) ; ouvrir `D-M2.3-WHATIF-SCOPE` (cadrage fonctionnel M2.3) ; ne pas cadrer B6 avant M2.3.
- **Leçon :** « un chantier dont la définition tient en une ligne n'est pas cadrable — il faut d'abord cadrer son prérequis. Et une roadmap qui dit "À planifier" sur du code livré est une roadmap qui ment. »

### `(bw)` — M2.3 requalifié « cadrage approfondi requis, non planifié » (B6 = sous-ensemble)

- **Date :** 2026-12-11
- **Contexte :** cadrage lecture seule `D-M2.3-WHATIF-SCOPE` (4 questions).
- **Constat :** M2.3 = une ligne (L.80), **ex nihilo** (aucun moteur de simulation, aucune UI graphique — aucune lib de charts installée, aucun critère d'acceptation). Briques existantes : `estimateJlcpcbQuote` (surface/couches/quantité), `getBomCost`, `price-total.ts`, `sourcingCache`. Delta CDC (`compile-delta.ts`) mais pas delta layout. **B6/M2.3 ambigus** dans la roadmap — relation non documentée.
- **Décision :** (Q1) périmètre = coût + surface + couches (BOM exclu) ; (Q2) source = cache + invalidation ciblée, assemblage des briques existantes (pas de recalcul complet, pas de delta layout) ; (Q3) UI = décision reportée (choix de bibliothèque à trancher avec le cadrage final) ; (Q4) **B6 = sous-ensemble de M2.3**. **M2.3 requalifié « cadrage approfondi requis, non planifié »** — condition de déclenchement : besoin métier + décision UI + cadrage fonctionnel détaillé. Pas de dette préventive.
- **Leçon :** « un chantier ex nihilo sans définition fonctionnelle ni décision UI n'est pas cadrable — il faut d'abord produire le cadrage, pas coder le chantier. »

### `(by)` — Bloc E « Workflow layout PCB » ajouté à la roadmap (10 innovations, 4 phases)

- **Date :** 2026-12-11
- **Contexte :** analyse de la page `/admin/pcb/[projectId]` (empilement de panneaux, absence de guidage, stock/prix non exploités visuellement).
- **Constat :** l'existant couvre déjà partiellement les besoins (`wizard-state.nextActionId`, `PcbComponent.status`, `ComponentPrice.stock`, `price-total.ts`, `PcbCheckpoint`). **Risque de duplication** si un nouveau système de progression est créé. Les 10 innovations réutilisent l'existant.
- **Décision :** ajouter le Bloc E (E1-E10), séquencé en 4 phases par dépendances. Chaque lot est livrable indépendamment, avec cadrage lecture seule avant code. Ambiguïtés à trancher : E6 (BOM vs fabrication), E9 (charge runtime polling).
- **Leçon :** « organiser une page dense sans dupliquer l'existant — réutiliser les briques (`wizard-state`, `price-total`, `sourcing-engine`) avant d'en créer de nouvelles. »

### `(bz)` — RAG routing diagnostic requalifié optionnel (corpus sans corrections) ; E1 = unification, pas duplication

- **Date :** 2026-12-11
- **Contexte :** cadrage lecture seule A (RAG diagnostic routage) + B (Bloc E1).
- **Constat A :** RAG de correction de netlist **impossible** (0/8 rapports DRC contiennent `net`/`pin`). RAG de **diagnostic de routage** faisable (corpus 8 rapports, indexation textuelle), mais **aucune correction validée** → le RAG propose des diagnostics, pas des corrections. Client d'embedding partiel (local-hash), route API absente, UI partielle.
- **Constat B :** deux systèmes de progression concurrents existent (`PcbWizard` 5 étapes cliquables via `wizard-state`, `PcbPipelineStepper` 5 étapes D10 calculées serveur). **E1 doit unifier, pas dupliquer.** Mapping `nextActionId` (6) ↔ étapes D10 (5) à trancher.
- **Décision :** A → `D-RAG-ROUTING-DIAGNOSE` (optionnel, non planifié, condition de déclenchement : besoin métier). B → E1 requalifié « unification », pas duplication. Aucune dette préventive.
- **Leçon :** « un RAG sans corrections validées ne peut proposer que des diagnostics — ne pas promettre la correction automatique. Et unifier deux systèmes de progression, pas en créer un troisième. »

### `(ca)` — E1 tranché : composition (Option C), pas de fusion `nextActionId` ↔ D10

- **Date :** 2026-12-11
- **Contexte :** cadrage lecture seule E1 (mapping `nextActionId` 6 ↔ étapes D10 5).
- **Constat :** **pas de bijection** — `components`, `nets`, `place` (wizard-state) n'ont **aucun équivalent D10** ; `analyze`↔`cdc`, `route`↔`fab`, `review`↔`gerber` ne sont que **partiels** (mesures différentes : contenu board vs artefacts). Option A (nextActionId→D10) et B (D10→nextActionId) perdent de l'information ; Option D (fusion) est disproportionnée.
- **Décision :** **Option C** — les deux sources restent indépendantes, la vue E1 les **compose** (deux barres côte à côte, libellés « Conception » vs « Livrables »). Réutiliser `PcbWizard` + `PcbPipelineStepper` sans duplication. Emplacement : header L.203-206 (déjà occupé par le stepper + badges C9). Réserve : `validatedSteps` incomplet (ids PcbWizard ≠ nextActionId) — la vue unifiée gérera les étapes non validables (`components`, `place`) en les grisant.
- **Leçon :** « deux systèmes qui mesurent des choses différentes ne se fusionnent pas — ils se composent. Fusionner, c'est perdre de l'information. »

### `(cb)` — E3 décomposé en 3 lots (panneau, API, canvas) — connexion, pas création ex nihilo

- **Date :** 2026-12-11
- **Contexte :** cadrage lecture seule E3 (validation composants + statut canvas).
- **Constat :** `PcbComponent.status` existe (`schema.prisma` L.247), le clic canvas existe (`onMouseDown` L.538), le placement individuel existe (`ComponentSourcingPanel` L.456+). **Manque :** bouton Valider/Rejeter (panneau), `status` dans `boardData` (API), coloration canvas (E3.3). `boardData` ne transmet pas le statut → canvas ne peut pas colorer sans enrichissement.
- **Décision :** décomposer E3 en 3 lots indépendants — **E3.1** panneau (boutons), **E3.2** API (`status` dans `boardData`), **E3.3** canvas (coloration). Ordre : E3.1 → E3.2 → E3.3. Réserve : rafraîchissement canvas après validation à trancher (`router.refresh` vs `usePcbLiveState` vs re-fetch).
- **Leçon :** « un statut qui existe en DB mais n'est pas transmis à l'UI est un statut invisible — la connexion API est le vrai chantier, pas la création du statut. »

### `(cc)` — E4 requalifié : E4.1 canvas seul, E4.2 panneau reporté (`D-E4.2-STOCK-PANEL`)

- **Date :** 2026-12-11
- **Contexte :** implémentation E4 (badge stock) — STOP avant écriture.
- **Constat :** `ComponentPrice.stock` existe (`sourcing-engine.ts` L.78), mais `ComponentSourcingPanel` consomme `source-components` dont la réponse **ne contient pas `stock`** (contrat `{ components, nets, netsMissing, netlistError }`). Le type `Candidate` (L.20-28) n'a pas `stock`. `board/render` ne lit que `reference`, `footprint`, `status`. **E4 tel que spécifié exige 4 fichiers, pas 3.**
- **Décision :** **E4.1 (canvas seul)** — enrichir `board/render` avec `stock` (via `catalogId` → `ComponentPrice` ou `sourcingCache`), colorer `PcbCanvas`. **E4.2 (panneau) reporté** → `D-E4.2-STOCK-PANEL` (condition : besoin métier ou E5). Le STOP avant écriture est conforme à la contrainte du prompt.
- **Leçon :** « un badge qui dépend d'une donnée non transmise par le contrat API est un chantier de contrat, pas un chantier UI — le STOP avant écriture évite de coder à l'aveugle. »

### `(cd)` — E2 décomposé : E2.1 toggle Guidé/Expert, E2.2 panneau contextuel

- **Date :** 2026-12-12
- **Contexte :** cadrage lecture seule E2 (panneau contextuel « Next Action »).
- **Constat :** `nextActionId` existe (6 valeurs, `wizard-state.ts` L.109-119), `PcbWorkflowBar` (E1) l'utilise déjà (L.32-36, monté `page.tsx` L.227-229). **Manque :** panneau contextuel (aucun panneau filtré), toggle « Tout afficher » (aucun toggle), colonne de droite conditionnelle (empilement simple L.256-259). E2 est une **création structurelle**, pas une connexion.
- **Décision :** décomposer E2 en 2 lots — **E2.1** toggle « Guidé / Expert » (état persisté, débloque E2.2 et E8) ; **E2.2** filtrage de la colonne de droite par `nextActionId`, réutilisation de `PcbWorkflowBar`. Ordre : E2.1 → E2.2.
- **Leçon :** « un panneau contextuel sans toggle casse l'accès aux panneaux existants — le toggle est le prérequis structurel, pas une option. »

### `(ce)` — E2.2 requalifié : refonte structurelle (contexte client + mapping), non planifié

- **Date :** 2026-12-12
- **Contexte :** implémentation E2.2 — STOP avant écriture.
- **Constat :** `page.tsx` est un server component (pas de `useState`). `PcbWorkflowBar` (E2.1) est monté dans `ActionProgressProvider` (L.225-256), mais `onModeChange` n'est pas branché. Conditionner les 10 cartes (L.256-360) exige un contexte client, un wrapper, et un mapping `nextActionId` → cartes (ambiguïté `nets`/`route`). Le STOP est justifié par la limite de contexte et le risque de casser la page layout sans vérification runtime.
- **Décision :** E2.1 est **livré** (toggle fonctionnel). E2.2 est **requalifié en refonte structurelle** → `D-E2.2-CONTEXT-REFACTOR` (Active, non planifiée, session fraîche). Aucune dette préventive — la dette est une conséquence directe du STOP.
- **Leçon :** « un conditionnement de 10 cartes dans un server component n'est pas un ajout local — c'est une refonte de contexte. Le STOP évite de casser la page layout sans vérification runtime. »

### `(bx)` — C7 et C9 requalifiés non planifiés (C7 orphelin, C9 consolidation)

- **Date :** 2026-12-11
- **Contexte :** cadrage lecture seule C7 (Versioning board) puis C9 (Indicateurs santé).
- **Constat C7 :** modèle `PcbVersion` existe (`schema.prisma` L.342-354) mais **orphelin** — `AUCUN_WRITER`, `AUCUNE_ROUTE`, aucune UI, aucun diff. `PcbCheckpoint` (B4.1) couvre partiellement le besoin (snapshots étiquetés + rollback). Relation non documentée.
- **Constat C9 :** **déjà largement implémenté** — `/health` (contrat 4 blocs), `BoardHealthBadges` (4 badges), DRC, validation croisée. Manque : DFM non intégré, pas de score global, emplacement sous vs dans le stepper.
- **Décision :** C7 → `D-C7-VERSIONING-SCOPE` (cadrage fonctionnel requis, non planifié, condition : besoin métier + relation avec `PcbCheckpoint`). C9 → `D-C9-HEALTH-CONSOLIDATION` (consolidation requise, non planifiée, condition : besoin métier documenté). **Aucune dette préventive.** Aucun chantier actionnable immédiatement — la roadmap attend des besoins métier.
- **Leçon :** « un modèle orphelin n'est pas un chantier, c'est un emplacement réservé ; un chantier déjà implémenté n'est pas ex nihilo, c'est une consolidation. Cadrer la relation avec l'existant avant de coder. »

---

## 17. Décisions RAG - Piste A et alignement R20 (2026-12-12)

> **Note d'ID.** La séquence demandée `(ar)`-`(av)` entre en collision avec `(ar)`, `(as)`, `(at)` déjà attribués (§13, Desktop Tauri, L.408-435). Le bloc est enregistré à la suite du dernier ID séquentiel `(ce)` : `(cf)`-`(cj)`.

### `(cf)` - Techno index RAG = fichiers JSON + embedding local-hash (pas SQLite-vec/LanceDB)

- **Date :** 2026-12-12
- **Décision :** l'index vectoriel RAG local est constitué de fichiers JSON (`vector/rag_cdc.index.json`, `vector/rag_spec.index.json`) avec un embedding local-hash 256 dims. Ni SQLite-vec, ni LanceDB.
- **Justification :** `src/lib/rag/vector.ts` L.32-50 (`embedText`), L.61-93 (`readVectorIndex`/`writeVectorIndex`, L.81 = vecteur par chunk), L.83 = chemin `vector/<collection>.index.json` ; index reconstruit le 2026-12-12 (787 entrées, rapport Piste A §4).
- **Conséquences :** la mention « SQLite + extension vectorielle ou LanceDB » est corrigée dans `PROMPT_DE_REPRISE.md` v8.33 et `ROADMAP_EVOLUTION.md` §Architecture RAG locale.

### `(cg)` - `module` au niveau chunk ET document - pas d'ajout de `step`

- **Date :** 2026-12-12
- **Décision :** `module` existe au niveau **chunk** (`RagChunk`, `src/lib/rag/types.ts` L.66) ET **document** (`RagDocumentMeta`, L.35) ; `document_type` au niveau document seulement ; `domain_tag` et `step` absents (pas d'ajout en l'état).
- **Justification :** `types.ts` L.35, L.66 ; grep 2026-12-12 : aucune occurrence de `domain_tag`/`step` dans `src/lib/rag/`.
- **Conséquences :** tout filtrage futur doit s'appuyer sur `collection` (séparation RAG) ou `module` (tri), pas sur `step`.

### `(ch)` - Piste A close : retrieval PERTINENT, pas de Piste B

- **Date :** 2026-12-12
- **Décision :** la Piste A (ingestion sans code) est **close**. Le retrieval est **PERTINENT** (5/5 hits via/annular ring/clearance, top 1.1953) : la Piste B (`searchRag(module)` + `excludeSections`) n'est **pas ouverte**.
- **Justification :** rapport Piste A 2026-12-12 §5 (requête `via annular ring clearance thermal`, limit 5).
- **Conséquences :** le filtre par module reste à l'état de spec non écrite ; le doublon de titre est tracé en dette `D-RAG-DOUBLON-TITRE`.

### `(ci)` - Smoke test KO sur requête `cdc` pour doc `spec` = faux positif, non bloquant

- **Date :** 2026-12-12
- **Décision :** le smoke KO (0/1, `cdc` → 0.69) n'est **pas une dette** : il traduit une requête smoke générique (issue de `tags[0]=cdc`) qui récupère `manufacturing-export.md` au lieu du document testé. Le document est `reviewed`, qualité 100, retrieval réel pertinent.
- **Justification :** `smoke-tests` du meta `rag_spec_board-spec_mxkpkjq9` : `{"query":"cdc","ok":false,"top_score":0.6925,"top_title":"manufacturing-export.md","discriminant":true}` ; `src/app/api/rag/smoke-test/route.ts` L.29 (queries sans contenu) + `quality.ts` L.131-142 (tag utilisé comme query).
- **Conséquences :** améliorer la sélection des tags/requêtes smoke, pas le document ; aucune action de correction RAG requise.

### `(cj)` - Ingestion `ipc-2221.md` : contenu §1-7 uniquement, module=spec, qualité=100, 16 chunks

- **Date :** 2026-12-12
- **Décision :** `ipc-2221.md` est ingéré filtré (§8-9 exclues), `collection=rag_spec`, `module=spec`, `document_type=rule` via l'UI `/admin/rag` (pipeline URL complet).
- **Justification :** document `rag_spec_board-spec_mxkpkjq9` : statut `reviewed`, `quality_score=100`, **16 chunks, 0 chunk §8-9** ; index `rag_spec` 787 entrées dont 16 pour ce document (rapport Piste A §3-4).
- **Conséquences :** `module:spec` passe à 14 documents ; corpus = 38 documents (`cdc 9 / fab 15 / spec 14`).

### `(ck)` - `PARTIVA_MGF_PROVIDERS` explicite obligatoire

- **Date :** 2026-12-13
- **Décision :** le MGF n'utilise que les fournisseurs listés dans `PARTIVA_MGF_PROVIDERS` quand la variable est définie (sinon les 3 premiers disponibles). Les providers par défaut sont ignorés.
- **Justification :** `src/lib/pcb/mgf.ts` (`pickMfgProviders`) ; pool contenant des clés mortes (`.env` : together 401, deepinfra/mistral/sambanova 402) ; 2 providers sains au 2026-12-13 (groq, gemini).
- **Conséquences :** configuration explicite requise ; dette `D-MGF-ENV-MORTS-POOL` tracée.

### `(cl)` - `PARTIVA_MGF_JUDGE_PROVIDER` consommé par le code

- **Date :** 2026-12-13
- **Décision :** le juge utilise `deps.judgeProvider ?? PARTIVA_MGF_JUDGE_PROVIDER ?? premier provider hors fan-out ?? premier provider`.
- **Justification :** la variable était inerte avant correction ; run du 2026-12-13 : juge `groq`, `judgeError: null`, `cand-1` sélectionné (note 9 vs 7).
- **Conséquences :** juge configurable sans changement de code.

### `(cm)` - Parsing MGF durci

- **Date :** 2026-12-13
- **Décision :** `extractJsonObject` retire les fences markdown et le texte autour du JSON ; en cas d'échec, `rawContent` tronqué (500) est conservé sur le candidat et loggué `[MGF][PARSE][INVALID_JSON]`.
- **Justification :** sortie groq non-JSON au run du 2026-12-13 16:02 (contenu brut perdu, diagnostic impossible) ; test 14 (14/14).
- **Conséquences :** prochain échec de parsing directement diagnosticable.

### `(cp)` - `AdoptedFlux` = référence unique du placement initial

- **Date :** 2026-12-13
- **Décision :** le flux adopté (`AdoptedFlux`) devient la référence du placement initial, à la place des sources concurrentes `DESIGN1` + `selectedId`.
- **Justification :** rapport d'analyse 2026-12-13 (I1) ; `PROMPT_DE_REPRISE.md` §2.
- **Conséquences :** nécessite une action d'adoption explicite (A.1).

### `(cq)` - 1 clic = 1 proposition persistée et indexée

- **Date :** 2026-12-13
- **Décision :** « Valider emplacement » produit une proposition par clic, persistée et indexée (pas 10 variantes d'un coup).
- **Justification :** clarification coordinateur du 2026-12-13.
- **Conséquences :** `#n/10` devient un compteur d'itérations.

### `(cr)` - `#n/10` = compteur d'itérations dérivé de l'index persisté

- **Date :** 2026-12-13
- **Décision :** le compteur est dérivé de l'historique persisté, plus de `localStorage` seul.
- **Justification :** état client actuel non reconductible après rechargement.
- **Conséquences :** dépend de A.6.

### `(cs)` - Le RAG alimente le prompt LLM, pas l'optimiseur déterministe

- **Date :** 2026-12-13
- **Décision :** le RAG enrichit le prompt des IA ; `optimizePlacement` reste géométrique et reçoit la proposition LLM comme amorce.
- **Justification :** `placement.ts` L.804 n'a aucune interface textuelle ; rapport d'analyse I2.
- **Conséquences :** dette `D-MGF-PLACEMENT-RAG-SCOPE` statuée.

### `(ct)` - Les `anchors` (connecteurs, ICs) sont figés

- **Date :** 2026-12-13
- **Décision :** les composants critiques (connecteurs, ICs) ne sont pas déplacés par l'optimisation.
- **Justification :** contrainte mécanique/thermique ; connecteurs sur le bord.
- **Conséquences :** A.4.

### `(cu)` - La vérification (chevauchement/hors-cadre) est bloquante

- **Date :** 2026-12-13
- **Décision :** aucune proposition avec chevauchement ou hors-cadre n'est acceptée.
- **Justification :** rapport d'analyse I5/A.5 ; charte §10.
- **Conséquences :** A.5.

### `(cv)` - Placement composant par composant (pas global)

- **Date :** 2026-12-13
- **Décision :** le MGF place un composant à la fois (les autres figés) et vérifie l'état après chaque mouvement.
- **Justification :** Innovation #11 ; zéro chevauchement garanti, feedback précis en cas d'invalidité.
- **Conséquences :** A.7 ; dette `D-MGF-PLACEMENT-GLOBAL-NON-COMPOSANT`.

### `(cw)` - Score incrémental par composant

- **Date :** 2026-12-13
- **Décision :** un score local est calculé après chaque placement ; sous le seuil, le composant est rejeté et reproposé seul.
- **Justification :** Innovation #13 ; identification des composants fautifs.
- **Conséquences :** B.5 ; dette `D-MGF-SCORE-NON-INCREMENTAL`.

### `(cx)` - Correction ciblée (ne régénérer que les fautifs)

- **Date :** 2026-12-13
- **Décision :** la correction ne relance le LLM que pour les composants au score local insuffisant.
- **Justification :** Innovation #14 ; temps proportionnel au nombre de fautifs.
- **Conséquences :** C.6 ; dette `D-MGF-CORRECTION-NON-CIBLEE`.

### `(cy)` - Consensus par composant (3 LLM → médiane)

- **Date :** 2026-12-13
- **Décision :** pour un composant donné, 3 LLM proposent une position puis vote/médiane.
- **Justification :** Innovation #15 ; robustesse aux hallucinations.
- **Conséquences :** C.7 ; dette `D-MGF-CONSENSUS-NON-COMPOSANT`.

### `(cz)` - Feedback loop injecté dans le prompt

- **Date :** 2026-12-13
- **Décision :** les paires (rejetée, appliquée) sont stockées dans `feedback.json` et les 3 dernières sont injectées dans les prompts de placement.
- **Justification :** C.2 (`044c228`), tests d'injection.
- **Conséquences :** section « EXEMPLES DE PRÉFÉRENCES UTILISATEUR ».

### `(da)` - Routabilité : proxy Manhattan, seuil 80 %

- **Date :** 2026-12-13
- **Décision :** estimation par HPWL réparti sur une grille 10×10, capacité 10 mm/cellule, rejet 422 si congestion > 0.8.
- **Justification :** C.3 (`99e4ac2`), 22/22 tests.
- **Conséquences :** rejet avant persistance.

### `(db)` - Consensus additif : A.7 préservé

- **Date :** 2026-12-13
- **Décision :** les raffinements globaux + cross-review s'ajoutent au placement assemblé A.7 (jamais de remplacement) ; repli sur `assembled` si le cross-review échoue.
- **Justification :** décision coordinateur (A) du 2026-12-13 ; C.4 (`0160685`).
- **Conséquences :** `(cv)` respectée.

### `(dc)` - Cache d'optimisation par hash d'entrée

- **Date :** 2026-12-13
- **Décision :** hash sha256 canonique (composants/règles/hits triés) vérifié avant tout appel LLM ; hit → retour immédiat `cached: true`.
- **Justification :** C.5 (`09134c1`), 18/18 tests.
- **Conséquences :** seules les propositions validées sont cachées.

### `(dd)` - Correction ciblée (score local < 50)

- **Date :** 2026-12-13
- **Décision :** seuls les composants au score local < 50 sont replacés, max 3 itérations, garde contre la modification des non-fautifs, meilleur placement conservé.
- **Justification :** C.6 (`26b28ea`), tests de prompt 21/21.
- **Conséquences :** aucun placement dégradé accepté.

### `(de)` - Consensus par composant (médiane)

- **Date :** 2026-12-13
- **Décision :** 3 IA proposent une position par composant, médiane retenue ; relance contrainte si divergence > 10 mm ; repli sur la position existante.
- **Justification :** C.7 (`6e05af4`), tests 24/24.
- **Conséquences :** coût LLM tracé (`D-MGF-CONSENSUS-COUT-LLM`).

### `(df)` - P2 (MGF Netlist) : génération déterministe + validation

- **Date :** 2026-12-14
- **Décision :** la génération de netlist utilise une génération unique + validation déterministe (`validateNetlist`, route `nets-only`) ; le fan-out 3 IA est **rejeté par défaut** et réservé à l'**arbitrage de conflit** après échec de validation.
- **Justification :** un net est une contrainte de connectivité (correct ou faux), pas un choix créatif ; coût LLM et risque d'incohérence réduits.
- **Conséquences :** P2 simplifié (`PcbNet` existe déjà, `schema.prisma` L.274).

### `(dg)` - C.4 (consensus global) déprécié au profit de C.7

- **Date :** 2026-12-14
- **Décision :** C.4 est déprécié ; C.7 (consensus par composant) est la référence. Le code C.4 est conservé mais **retiré du chemin par défaut après mesure du coût**.
- **Justification :** redondance fonctionnelle et surcoût LLM (4 appels par proposition).
- **Conséquences :** roadmap Chantier 5 - #6 requalifiée ; dette `D-MGF-CONSENSUS-COUT-LLM`.

### `(dh)` - UI nets : application seulement si tous les nets sont validés

- **Date :** 2026-12-14
- **Décision :** `apply-nets` n'est proposé que si **tous** les nets sont validés (aucun rejeté). Un rejet exige une régénération complète.
- **Justification :** `apply-nets` applique le fichier entier (pas de patch partiel) ; le gating évite d'appliquer un net rejeté.
- **Conséquences :** limitation UX tracée (`D-UI-NETS-REJET-REGENERATION`) ; apply partiel possible dans une future itération.

### `(dk)` - Ordre de placement par centralité (2026-12-14)

- **Date :** 2026-12-14 (étape A du flux composant par composant).
- **Décision :** ordre de placement = centralité (nombre de paires `(ref, pin)` distinctes dans la netlist, décroissant), départage **IC > connecteur > passif**, puis **ordre de déclaration DESIGN1** (pas alphabétique). Sur le projet de référence : `U1, J1, R1, R2, R3, C1, C2, D1`.
- **Justification :** l'ordre de déclaration est déterministe, reproductible et cohérent avec la logique fonctionnelle du design ; le critère explicite du prompt primait sur la mention « alphabétique » (ambiguïté signalée par l'IA interne).
- **Conséquences :** `computeOrderFromNetlist` (`src/lib/pcb/placement-state.ts`) ; état persistant `placement-state.json` avec statuts `fixed`/`pending` et `currentIndex`. Le départage alphabétique est écarté. **(Remplacée pour l'ordre global par `(dp)` — `(dk)` ne conserve que le départage IC > connecteur > passif.)**

### `(dl)` - Portée des règles DESIGN1 et repli C2 (2026-12-15)

- **Date :** 2026-12-15 (axe 2).
- **Décision :** `validateDesignRules` est limitée aux règles concernant le candidat (`focusRef`) ; le repli C2 essaie 6 positions à ≤ 5 mm de U1 avant de choisir la plus proche.
- **Justification :** une violation préexistante chez un composant fixé (ex. boucle LED de R3) ne doit pas rejeter le candidat courant (C2) ; le décalage anti-overlap seul éloignait C2 à 8 mm en runtime.
- **Conséquences :** règle « C2 ≤ 5 mm de U1 » respectée en runtime (3 mm mesurés) ; `verifyPlacement` inchangé.

### `(dm)` - Juge de placement déterministe (2026-12-15)

- **Date :** 2026-12-15 (étape D).
- **Décision :** juge de placement **déterministe** : `buildPlacementVerdict` (pur, aucun LLM) combine `computeAllLocalScores`, `estimateRoutability` et `validateDesignRules` → verdict `accepted/rejected`, score 0–100 et rationale française sur le placement. Le juge LLM est différé (Option 2, si budget arbitré et critère coût revisé à 2 appels/composant).
- **Justification :** budget LLM épuisé sur groq/cloudflare, gemini proche du plafond ; préserver le critère « 1 appel LLM par composant » de l'étape C ; les briques déterministes existantes suffisent à juger qualité et règles.
- **Conséquences :** rejet → `fallbackPosition` avec raison traçable (`design_rule_violated` / `quality_rejected`) ; `placement-judge.ts` n'appelle aucun LLM.

### `(do)` - Phase E — Règles d'art avancées MGF (2026-12-15)

- **Date :** 2026-12-15 (roadmap Chantier 6, Phase E).
- **Décision :** la Phase E ajoute 20 innovations (10 initiales + 10 nouvelles) au Chantier 6, en 3 vagues : E.1 règles électriques critiques, E.2 règles d'assemblage, E.3 règles de qualité. Priorité E.1.
- **Justification :** le placement est aujourd'hui géométrique (chevauchement, cadre, HPWL) ; les règles électriques, d'assemblage et de qualité doivent être vérifiées explicitement.
- **Conséquences :** section « Phase E » dans `docs/roadmap/ROADMAP_EVOLUTION.md` ; les anciens éléments différés #4, #6, #9, #10 sont absorbés par E.2/E.3 (File FIFO et fantôme drag restent différés).

### `(dp)` - Ordre électrique de placement (2026-12-15)

- **Date :** 2026-12-15 (Phase E.1).
- **Décision :** l'ordre **électrique** `U1 → C2 → R1 → R2 → C1 → R3 → D1 → J1` remplace l'ordre centralité `(dk)` pour l'ordre **global** : découplage avant timing, timing avant charge, charge avant connecteur. `(dk)` reste valide pour le **départage** (IC > connecteur > passif, puis ordre de déclaration DESIGN1).
- **Justification :** le découplage doit être placé avant les composants de temporisation, eux-mêmes avant la charge ; c'est l'ordre fonctionnel du circuit, pas la centralité topologique.
- **Conséquences :** `computeOrderFromNetlist` (`placement-state.ts`) classé par rôle électrique ; `EXPECTED_ORDER` des tests mis à jour ; `placement-state.json` rafraîchi sans écraser les statuts `fixed`/`pending` ni `currentIndex` (idempotence Étape B).

### `(dq)` - CDC 6..13 file-only (non-Prisma) acte (2026-12-19)

- **Date :** 2026-12-19 (clarification A6 CDC, alignement documentaire).
- **Decision :** les artefacts CDC-6..13 (`semantic-ir`, `functional-ir`, `requirements-structure`, `feasibility`, `parameters`, `constraints`, `spec-verification`, `spec-repair`, `spec-compilation`, `clarification`, `traceability`) restent **file-only** sous `data/pcb-cdc/<projectId>/*.json` (pas de table Prisma). A6 (migration Prisma CDC) **non valide**.
- **Justification :** decision de scope/stockage deja appliquee en implementation CDC-1..13; clarification explicite demandee pour eviter de rouvrir une dette "file-only" comme oubli.
- **Consequences :** dettes `D-CDC-*-FILE-ONLY` CDC-1..13 closes par clarification (reouverture seulement si A6 valide + demande explicite coordinateur). Les dettes `*-NON-PROUVE` sont traitees separement via preuve runtime HTTP (API expose les artefacts; UI non exposee). Ne pas confondre avec l'A6 "pont d'approvisionnement" (sujet different).

### `(dr)` - R18 DesignValidation/DesignSelection file-only (2026-12-19)

- **Date :** 2026-12-19
- **Decision :** la boucle de validation M3 (E.2/E.3, verdict placement, validation emplacement) reste **file-only / state** (pas de modeles Prisma `DesignValidation` / `DesignSelection` dedies). A6/R18 non valide pour creation de tables Prisma.
- **Justification :** alignement avec la politique A6 CDC file-only (dq) et les dettes MGF-E2/E3-RULES-FILE-ONLY deja closes par clarification; aucun besoin prouve de persistance Prisma dediee a ce stade.
- **Consequences :** pas de migration Prisma. Reouverture seulement si besoin explicite coordonateur + schema valide. Les preuves runtime se font via endpoint/workflow + fichiers/state existants.

### `(ds)` - Chantier 4 (routage/DRC/export/IPC) — décisions (2026-12-19)

- **Date :** 2026-12-19
- **D1 — Autoroute :** pas d'autorouteur natif KiCad IPC (limite KiCad). **Freerouting externe = autoroute supportée** (déjà implémentée: `/api/pcb/autoroute/freerouting`, `fab-engine.ts`, DSN/SES). Prérequis Java + freerouting.jar + KiCad/pcbnew selon chemin. `D-PCB-AUTOROUTER-ABSENT` requalifiée en conséquence.
- **D2 — DRC/ERC :** `kicad-cli` = **référent bloquant** (D1 maintenu). `kct check` = consultatif isolé, sans verdict officiel. Double moteur clos par décision (pas de fusion, pas d'étude de concordance requise maintenant).
- **D3 — Exports MVP :** Gerber + drill + BOM + CPL + zip + rapport DRC = couverture MVP fabrication (présente). STEP/GLB optionnel (adaptateur GLB existe, pas route dédiée/prouvée).
- **D4 — KiCad IPC GUI :** dépendance acceptée en **mode hybride Tauri/local** (GUI ouverte). Fallback CLI pour exports/DRC. Ne pas bloquer le mode web.


### `(dt)` - Arbitrage procédure §5 vs pratique PASSATION (2026-12-19) [ACTÉ]

- **Date :** 2026-12-19
- **Statut :** ACTÉ (2026-12-20, arbitrage coordinateur Option A).
- **Arbitrage coordinateur :** Option A actée 2026-12-20 (autoriser commit/push/PR/merge uniquement quand le prompt unitaire l'ordonne explicitement ; garde-fous L50/R9).
- **Constat :** `docs/gouvernance/PROCEDURE_INTERACTION.md` §5 (format prompt unitaire) indique « Aucun commit. Aucun push. » (L80), alors que la pratique observée et documentée dans `docs/sessions/PASSATION.md` (2026-12-19) autorise branche/commit/push/PR/checks/merge par lot avec preuves L50/R9. Dette source : `D-PROCEDURE-5-VS-PRATIQUE` (`docs/etat/DETTES.md` L2133-L2139).
- **Proposition (à arbitrer) :** conserver l'esprit §5 (aucune action destructive/non autorisée ; pas d'élargissement de périmètre ; pas de contournement) mais **autoriser commit/push/PR/merge uniquement quand le prompt unitaire l'ordonne explicitement**. Garde-fous obligatoires : preuves brutes L50/R9, un commit = un périmètre, checks bloquants verts avant merge, STOP + log brut si check bloquant échoue (pas de merge), pas de push direct sur `master` protégé hors flux PR.
- **Portée (si validée) :** mise à jour ultérieure de `PROCEDURE_INTERACTION.md` §5 (et éventuellement §7/§13 selon besoin) et/ou alignement de `PASSATION.md`, en diff minimal, **après validation coordinateur explicite**. Aucune modification de `PROCEDURE_INTERACTION.md` ni `PASSATION.md` dans cette étape.
- **Conséquences si validé :** supprime la divergence procédure/pratique ; clarifie les prompts d'exécution lot/PR. Si rejeté : ajuster PASSATION/prompts pour revenir au mode sans commit/push.
- **Preuves contexte :** `PROCEDURE_INTERACTION.md` L74-L100/L130-L140 ; `PASSATION.md` L1-L90 ; `DETTES.md` L2133-L2140.

### `(du)` - Cadrage persistance DB PcbNet depuis board DESIGN1 (D-NETS-FROM-BOARD / D-FT-P7-GND-NETS-NOT-SEEDED)

- **Date :** 2026-12-22
- **Statut :** ACTÉ (2026-12-22, arbitrage coordinateur)
- **Arbitrage (acté) :** Q1 = **Option B** (merge conservateur : board seed les nets absents, nets manuels préservés, pas d'écrasement silencieux). Q2 = **Option C** (signalement des conflits) + **fallback conservateur B** (net manuel gagne ; pas d'UI de résolution dans ce périmètre — conflit signalé dans le résultat/journalisé). Q3 = **unitaire + intégration**, 4 cas minimum (board seul ; manuel seul ; board+manuel disjoints ; board+manuel en conflit même pin => manuel conservé, conflit signalé, aucun écrasement).
- **Contexte :** fallback lecture seule `parsed.nets -> analyzeRealState` (PR #470, `src/lib/pcb/nets-source.ts`) permet d'évaluer GND sans persistance DB. Gap restant : persistance DB `PcbNet` depuis board DESIGN1 (dette `D-NETS-FROM-BOARD` ; impact `D-FT-P7-GND-NETS-NOT-SEEDED`).
- **Faits code (lecture seule) :** `PcbNet` (prisma/schema.prisma, model PcbNet: name/pins Json?/source/status). Écritures existantes : `nets-generation.ts` fait `prisma.pcbNet.deleteMany({where:{projectId}})` puis `createMany(...)` quand `persistPcbNet=true` (remplacement complet du périmètre projet) + écrit `pcbProject.sourcingCache.nets` ; `checkpoint.ts` fait deleteMany/create sur PcbNet lors du rollback (remplacement complet). `nets-source.ts` (PR #470) est lecture seule (DB si non vide, sinon `parseKicadPcb(raw).nets` normalisés). Aucun upsert/merge conservateur PcbNet trouvé.

**Questions à trancher (3) :**

1. **Source de vérité** : le board DESIGN1 (fichier KiCad) est-il la source de vérité des nets, ou les nets manuels/flux priment-ils ?
   - Option A : board = source de vérité, nets manuels écrasés à chaque sync (risque : perte de travail manuel).
   - Option B : nets manuels = source de vérité, board ne seed que les nets absents (merge conservateur).
   - Option C : merge avec détection de conflit (board vs manuel) et résolution explicite.
   - **Recommandation factuelle :** Option B (merge conservateur) — préserve le travail manuel, seed les nets board absents, pas d'écrasement silencieux. Cohérent avec le risque identifié (l'écriture existante `nets-generation.ts` est déjà un remplacement complet ; étendre ce pattern au board aggraverait le risque).

2. **Comportement en cas de conflit** (net board ≠ net manuel sur même pin / même nom de net avec pins divergents) :
   - Option A : board gagne (écrasement).
   - Option B : manuel gagne (board ignoré pour ce net).
   - Option C : conflit signalé, résolution utilisateur requise.
   - **Recommandation factuelle :** Option C (signalement) — cohérent avec le flux de validation existant (propositions/status `proposed`/validation), pas d'écrasement silencieux. À défaut de mécanisme UI de résolution, Option B (manuel gagne) est le fallback conservateur minimal.

3. **Test de non-régression** : quel test garantit l'absence d'écrasement des nets manuels ?
   - Test unitaire sur la fonction de merge (board + manuel → résultat attendu, conflit signalé).
   - Test d'intégration sur un projet fixture avec nets manuels existants + board DESIGN1.
   - **Recommandation factuelle :** les deux (unitaire + intégration) avant tout merge de code. Cas minimum : (a) DB vide + board a des nets → seed ; (b) DB a nets manuels + board a mêmes noms → pas d'écrasement ; (c) conflit pin → signalé/conservé selon décision ; (d) net board absent de DB mais présent board → ajouté sans toucher les autres.

- **Décision requise :** arbitrage humain sur les 3 questions ci-dessus. Aucun prompt code ne sera émis avant cette décision (charte §9 — pas de nouvelle étape code sans spec).
- **Conséquences si non tranché :** `D-NETS-FROM-BOARD` et `D-FT-P7-GND-NETS-NOT-SEEDED` restent en fallback lecture seule (pas de persistance DB, pas de preuve "réseaux persistés avec leurs pins").

### `(dv)` - Cadrage fix ciblé D-CAMPAGNE-ENCODING (mojibake `Ǹ`->`é`, U+FFFD irrécupérables)

- **Date :** 2026-12-22
- **Statut :** ACTÉ (2026-12-25, arbitrage coordinateur)
- **Contexte :** diagnostic 2026-12-22 (HEAD a35c2b5) - `DETTES.md` contient 12 U+FFFD (irrécupérables) + 26 `Ǹ` (mapping probable `é` mais non prouvé sur tous les cas) ; `DECISIONS.md` 1 U+FFFD (exemple documentant la corruption) ; `ETAT_COURANT.new` invalid UTF-8 (statut historique/temp ambigu). Les entrées 2026-12-22 sont UTF-8 propres ; le mojibake observé en console PowerShell est un artefact d'affichage CP1252, pas une corruption de fichier.
- **Décision (2026-12-25, arbitrage coordinateur) :**
  1. **Mapping `Ǹ`->`é`** : **cas par cas** (26 occurrences, revue humaine avant commit) — pas de bulk automatique.
  2. **U+FFFD irrécupérables** (12 dans `DETTES.md`, 1 dans `DECISIONS.md`) : **laissés tel quel** (documenté historique, pas de réécriture silencieuse).
  3. **`ETAT_COURANT.new`** : **laissé tel quel** (statut historique/temp ambigu, hors périmètre).
- **Impact :** fix ciblé autorisé sur `DETTES.md` (cas par cas) ; U+FFFD et `ETAT_COURANT.new` inchangés.


### `(dw)` - Gel layout historique PCB + gate de complétion workflow Layout PCB 1 (2026-12-25)

- **Date :** 2026-12-25
- **Statut :** ACTÉ (instruction coordinateur)
- **Contexte :** la page `/admin/pcb/[projectId]` (layout historique) et `/admin/pcb/[projectId]/workflow` (Layout PCB 1, Bloc E) coexistent. Le gel historique est tracé dans le code (`page.tsx` L34-35, 2026-12-12) mais pas formalisé en gouvernance. Axe 2 (cadrage lecture seule, 2026-12-25) a établi que la suppression de l'historique implique une perte fonctionnelle si les surfaces critiques ne sont pas migrées.
- **Décision :**
  1. La page layout historique `/admin/pcb/[projectId]` est la **référence gelée** (conservée fonctionnelle, sans suppression). Les évolutions se font dans `/admin/pcb/[projectId]/workflow` (Layout PCB 1, Bloc E).
  2. **Suppression totale de l'historique** actée uniquement quand le **gate de complétion** est atteint :
     - (1) smoke E2E `/workflow` vert ;
     - (2) flux principal `/workflow` vert E2E (CDC → composants → placement MGF → nets → board) ;
     - (3) **fonctions critiques migrées** (export, compliance, design review/board comparison, sourcing/validation composants dont NetlistEditorModal, proposals) — *liste exacte à trancher par coordinateur* ;
     - (4) navigation claire sans dépendance implicite à l'historique ;
     - (5) suppression + mise à jour tests/liens en dernier PR.
- **Preuve / référence :** Axe 2 cadrage 2026-12-25 ; smoke E2E workflow livré PR #534 (`55dd710`) ; dette traçante `D-WORKFLOW-LAYOUT-1-GATE-SUPPRESSION`.

- **Arbitrage 2026-12-25 (reporté) :** (dw) formalisé (PR #535) ; application au main flow et aux migrations critiques reste en attente d'arbitrage coordinateur (liste exacte des fonctions critiques à migrer avant suppression historique non tranchée). Aucun déblocage code dans cette session.
- **Statut gate (2026-12-28) :** COMPLETE (5/5). (1) smoke E2E `/workflow` vert (PR #534 + non-regressions). (2) Flux principal `/workflow` vert E2E, preuve reproductible 3/3 (PR #564 ; fixes chaine #559-#563). (3) Fonctions critiques migrees (PRs #549-#553, #555-#558, #566). (4) Navigation/entry points rediriges vers workflow (PR #565). (5) Layout historique supprime + tests/liens adaptes (PR #567, merge `b2daa27`). Dette `D-WORKFLOW-LAYOUT-1-GATE-SUPPRESSION` resolue. La page workflow est desormais la reference unique.

### `(dx)` - Arbitrage Lot 6 : option globale coexistence contr?l?e (2026-12-27)

- **Date :** 2026-12-27
- **Statut :** ACT? (instruction coordinateur)
- **Contexte :** analyse PLAN-ARBITRAGE-LOT6 (2026-12-27) sur le recouvrement entre flux MGF workflow (place-component/proposals/adopt/generate-nets/place-batch/reset) et panneaux historiques (ComponentSourcingPanel, ProposalsPanel DB pending, PlacementPanel manuel). Recouvrement partiel, mod?les divergents (DB `pcbProposal` vs MGF flux proposals/adopt).
- **D?cision (D1) :** option globale retenue = **Coexistence contr?l?e**. Le remplacement pur est exclu tant que la parit? fonctionnelle des fonctions exclusives historiques n'est pas prouv?e ; la r?utilisation brute en bloc est exclue (risque double flux/confusion).
- **Justification :** pr?server les fonctions exclusives historiques tout en gardant le flux MGF comme voie principale ; migration progressive avec garde-fous.
- **Preuve / r?f?rence :** analyse PLAN-ARBITRAGE-LOT6 (session 2026-12-27) ; dette `D-WORKFLOW-LAYOUT-1-GATE-SUPPRESSION` ; gate `(dw)`.

### `(dy)` - Arbitrage Lot 6 : ProposalsPanel en coexistence legacy explicite (2026-12-27)

- **Date :** 2026-12-27
- **Statut :** ACT? (instruction coordinateur)
- **D?cision (D2) :** `ProposalsPanel` (DB pending, accept/reject via `/api/pcb/proposals/{id}`) = **Renommer + coexistence "Propositions DB (legacy)"**. Ne pas confondre avec les propositions MGF (`/api/pcb/flux/proposals` + `/api/pcb/flux/adopt`).
- **D?cision (D6) :** mod?le proposals = **Conserver DB `pcbProposal` (legacy) + MGF (nouveau)**. Pas de convergence imm?diate ; convergence uniquement apr?s parit?/utilit? prouv?e (dette s?par?e).
- **Justification :** deux mod?les distincts, noms proches, risque confusion ?lev? ; la suppression DB proposals ferait perdre les proposals pending existantes.
- **Preuve / r?f?rence :** PLAN-ARBITRAGE-LOT6 ?tapes 2-4 ; `D-WORKFLOW-LAYOUT-1-GATE-SUPPRESSION`.

### `(dz)` - Arbitrage Lot 6 : PlacementPanel manuel en coexistence avanc?e (2026-12-27)

- **Date :** 2026-12-27
- **Statut :** ACT? (instruction coordinateur)
- **D?cision (D3) :** `PlacementPanel` (placement manuel canvas, overrides x/y/rotation, computePlacement/snapToGrid, verify/place/batch) = **Coexistence "Placement manuel (avanc?)"**. Le flux MGF pas-?-pas reste la voie principale.
- **Justification :** fonction exclusive non couverte par MGF pas-?-pas ; utile pour ajustements manuels/verify.
- **Preuve / r?f?rence :** PLAN-ARBITRAGE-LOT6 ?tapes 2-4 ; `D-WORKFLOW-LAYOUT-1-GATE-SUPPRESSION`.

### `(ea)` - Arbitrage Lot 6 : ComponentSourcingPanel en coexistence restreinte + d?coupage (2026-12-27)

- **Date :** 2026-12-27
- **Statut :** ACT? (instruction coordinateur)
- **D?cision (D4) :** `ComponentSourcingPanel` = **Coexistence restreinte + d?coupage**. Ne pas ajouter tel quel en bloc dans le flux principal MGF. Exposer d'abord les sous-fonctions critiques manquantes dans une section "Outils avanc?s" ; arbitrer le retrait des recouvrements au cas par cas.
- **Justification :** panneau tr?s riche (sourcing, netlist, DFM, quote, import, export fabrication, route/freeroute, NetlistEditorModal) ; recouvrements partiels avec MGF mais fonctions exclusives prouv?es.
- **Preuve / r?f?rence :** PLAN-ARBITRAGE-LOT6 ?tapes 2-5 ; `D-WORKFLOW-LAYOUT-1-GATE-SUPPRESSION`.

### `(eb)` - Arbitrage Lot 6 : fonctions critiques historiques ? conserver (2026-12-27)

- **Date :** 2026-12-27
- **Statut :** ACT? (instruction coordinateur)
- **D?cision (D5) :** fonctions critiques historiques ? **garder** (parit? ? prouver avant tout remplacement/retrait) : `NetlistEditorModal`, DFM, quote JLCPCB, import schematic, export fabrication (panel sourcing), routing/freeroute, proposals DB, placement manuel.
- **Justification :** fonctions exclusives historiques prouv?es par l'analyse PLAN-ARBITRAGE-LOT6 ; aucune parit? MGF prouv?e sur ces fonctions.
- **Preuve / r?f?rence :** PLAN-ARBITRAGE-LOT6 ?tapes 3-4 ; gate `(dw)` condition (3).

### `(ec)` - Arbitrage Lot 6 : r?gle de priorit? coexistence (2026-12-27)

- **Date :** 2026-12-27
- **Statut :** ACT? (instruction coordinateur)
- **D?cision (D7) :** r?gle de priorit? en coexistence = **? d?finir par contexte** (derni?re action utilisateur prioritaire ; sources disjointes par domaine ; pas de conflit silencieux).
  - Placement MGF : source = MGF (`PlacementState`, `flux/place-component`, `flux/adopt`).
  - Placement manuel : source = `PlacementPanel` (overrides canvas) ; priorit? sur MGF quand l'utilisateur utilise le manuel.
  - Sourcing/composants : source = `ComponentSourcingPanel` ; priorit? sur `design` quand le sourcing est utilis?.
  - Proposals : DB `pcbProposal` (legacy) vs MGF (`flux/proposals`) = sources distinctes, libell?es explicites.
  - Nets : `flux/generate-nets` (MGF) vs `requirements/nets-only` (historique) = **? arbitrer au cas par cas** (dette s?par?e).
- **Preuve / r?f?rence :** PLAN-ARBITRAGE-LOT6 ?tape 4 (divergences/coh?rence donn?es) ; `D-WORKFLOW-LAYOUT-1-GATE-SUPPRESSION`.
