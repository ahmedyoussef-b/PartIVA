-- Refonte PCB-only : suppression des tables de la fonctionnalité « pièces ».
-- Migration additive (historique conservé). Snapshot de la base effectué avant
-- exécution (voir docs/etat/ETAT_COURANT.md, session 2026-11-30 P0).
-- CASCADE : aucune table conservée n'a de FK vers ces tables ; les dépendances
-- résiduelles (jointures implicites, contraintes) sont supprimées avec elles.

-- Table de jointure implicite Request ↔ ReverseEngineeringProject (dépend
-- à la fois de requests et de reverse_engineering_projects).
DROP TABLE IF EXISTS "_RequestToReverseEngineeringProject" CASCADE;

DROP TABLE IF EXISTS "fitments" CASCADE;
DROP TABLE IF EXISTS "part_images" CASCADE;
DROP TABLE IF EXISTS "part_versions" CASCADE;
DROP TABLE IF EXISTS "part_specifications" CASCADE;
DROP TABLE IF EXISTS "part_suppliers" CASCADE;
DROP TABLE IF EXISTS "fit_reports" CASCADE;
DROP TABLE IF EXISTS "attachments" CASCADE;
DROP TABLE IF EXISTS "solutions" CASCADE;
DROP TABLE IF EXISTS "reconstruction_attempts" CASCADE;
DROP TABLE IF EXISTS "reverse_engineering_steps" CASCADE;
-- cad_files référence reverse_engineering_projects : doit être supprimée avant.
DROP TABLE IF EXISTS "cad_files" CASCADE;
DROP TABLE IF EXISTS "reverse_engineering_projects" CASCADE;
DROP TABLE IF EXISTS "parts" CASCADE;
DROP TABLE IF EXISTS "vehicles" CASCADE;
DROP TABLE IF EXISTS "suppliers" CASCADE;
DROP TABLE IF EXISTS "part_categories" CASCADE;
DROP TABLE IF EXISTS "machines" CASCADE;
DROP TABLE IF EXISTS "materials" CASCADE;
DROP TABLE IF EXISTS "search_candidates" CASCADE;
DROP TABLE IF EXISTS "scoring_weights" CASCADE;
DROP TABLE IF EXISTS "search_histories" CASCADE;
DROP TABLE IF EXISTS "candidate_feedbacks" CASCADE;
DROP TABLE IF EXISTS "part_templates" CASCADE;
DROP TABLE IF EXISTS "WebSearchCache" CASCADE;

-- Nouvelle valeur par défaut des demandes : PCB (PIECE reste lisible pour
-- les demandes historiques).
ALTER TABLE "requests" ALTER COLUMN "type" SET DEFAULT 'PCB';

-- Enums devenus inutiles (les colonnes correspondantes ont disparu).
DROP TYPE IF EXISTS "PartStatus" CASCADE;
DROP TYPE IF EXISTS "ProjectStatus" CASCADE;
DROP TYPE IF EXISTS "FileType" CASCADE;
DROP TYPE IF EXISTS "AttachmentKind" CASCADE;
DROP TYPE IF EXISTS "MachineStatus" CASCADE;
DROP TYPE IF EXISTS "MachineType" CASCADE;
DROP TYPE IF EXISTS "MaterialCategory" CASCADE;
