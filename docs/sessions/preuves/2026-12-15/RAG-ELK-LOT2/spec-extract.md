# Spec extract - RAG_ELECTRICAL_KNOWLEDGE.md (LOT2)

## Lines 30-99
30: Sources web identifiÃ©es en v8.40 (rÃ©fÃ©rentiel projet, non recopiÃ© intÃ©gralement ici hors repo) :
31: JLCPCB-KiCad-Library, CircuitSnips, TI Application Notes, PCB Parts MCP Server, KiCad Custom DRC, KiCAD-Custom-DRC-Rules-for-JLCPCB, Footprintku AI, Awesome PCB Workflow, Awesome KiCad Projects, pcb-designs (mp-se), AtlasPCB, T/ZSA 304-2025, IPC Standards, DigiKey, Octopart, Mouser, Archive Team, FireFish, KiCad Documentation.
32: 
33: RÃ¨gle : ne pas ajouter de source non tracÃ©e. Toute source utilisÃ©e par un lot code doit Ãªtre enregistrÃ©e avec provenance (URL, date, licence/conditions, hash/contenu).
34: 
35: ## 4. Format cible (enrichissement pin)
36: 
37: Champs minimaux par pin (extension additive, compatible inconnu=`null`) :
38: 
39: ```json
40: {
41:   "pin_id": "U1.8",
42:   "component_ref": "U1",
43:   "pin_number": "8",
44:   "pin_name": "VCC",
45:   "electrical_type": "power_in",
46:   "voltage_limits": { "min_v": null, "max_v": null, "nominal_v": null },
47:   "current_limits": { "min_a": null, "max_a": null, "nominal_a": null },
48:   "source_references": [
49:     { "source": "datasheet", "ref": "...", "locator": "page/table", "confidence": "high|medium|low" }
50:   ],
51:   "verification_status": "verified|needs_review|unknown",
52:   "notes": ""
53: }
54: ```
55: 
56: Contraintes :
57: - `null` si non prouvÃ©.
58: - `needs_review` si extrait mais ambigu/contradictoire.
59: - `source_references` obligatoire quand une valeur non-null est posÃ©e.
60: - Pas de valeur inventÃ©e.
61: 
62: ## 5. Pipeline (lots code futurs, sÃ©quentiels)
63: 
64: | Lot | Nom | EntrÃ©e | Sortie | Preuve |
65: |---|---|---|---|---|
66: | RAG-ELK-LOT1 | Collecte datasheets | rÃ©fÃ©rences composants (U1/C1/C2/D1/LDO) | documents bruts + mÃ©tadonnÃ©es provenance | manifest fichiers/hash/source |
67: | RAG-ELK-LOT2 | Extraction structurÃ©e | datasheets/texte | candidats pin Ã©lectriques (JSON) | extrait brut + JSON + tests |
68: | RAG-ELK-LOT3 | Validation/rÃ©solution conflits | candidats | pins validÃ©s/needs_review | rapport conflits + tests |
69: | RAG-ELK-LOT4 | Enrichissement pin (intÃ©gration) | pins validÃ©s + design state | pins enrichis dans pipeline NET/M2 | diff code + tests + preuve runtime |
70: | RAG-ELK-LOT5 | Preuve circuit rÃ©el | projet test | U1/C1/D1 non-null ou needs_review tracÃ© | capture brute + Ã©tat persistÃ© |
71: 
72: ## 6. DÃ©pendances
73: 
74: - Pont d'approvisionnement (spec sÃ©parÃ©e `PONT_APPROVISIONNEMENT.md`) pour collecte/normalisation/indexation.
75: - RAG local (`searchRag`) pour rÃ©cupÃ©ration.
76: - Module 02 Electrical Knowledge (modÃ¨le pin/constraints) â€” intÃ©gration additive.
77: - A1/A6 restent non validÃ©s : pas de nouveaux endpoints/tables imposÃ©s par cette spec sans dÃ©cision.
78: 
79: ## 7. Risques
80: 
81: - Datasheet absente/inaccessible/licence incompatible -> `unknown/needs_review`.
82: - Extraction LLM/OCR non fiable -> valeurs contradictoires, faux positifs.
83: - UnitÃ©s/conditions diffÃ©rentes (Ta, typ/max) -> nÃ©cessitÃ© de normalisation explicite.
84: - Conflit entre sources -> conserver les deux + `needs_review`.
85: 
86: ## 8. CritÃ¨res d'acceptation (spÃ©cification)
87: 
88: - Objectif, sources, format, pipeline, dÃ©pendances, risques, critÃ¨res dÃ©finis. âœ…
89: - Aucune valeur Ã©lectrique inventÃ©e. âœ…
90: - Lien explicite vers `D-NET-PIN-DATA-ABSENT`. âœ…
91: 
92: ## 9. CritÃ¨res d'acceptation (lots code futurs)
93: 
94: - U1 pins 8 : `voltage_limits` renseignÃ© ou `needs_review` documentÃ© avec source.
95: - C1/C2 pins 2 : champs pertinents renseignÃ©s ou `needs_review`.
96: - D1 pins 2 : champs pertinents renseignÃ©s ou `needs_review`.
97: - Chaque valeur non-null a `source_references`.
98: - Tests + preuve runtime brute.
99: 
