-- Refonte PCB-only : suppression des tables de la fonctionnalité « pièces ».
-- Migration additive (historique conservé). Snapshot de la base effectué avant
-- exécution (voir docs/etat/ETAT_COURANT.md, session 2026-11-30 P0).
-- Ordre : enfants avant parents, pour ne pas casser les clés étrangères.

DROP TABLE IF EXISTS "fitments";
DROP TABLE IF EXISTS "part_images";
DROP TABLE IF EXISTS "part_versions";
DROP TABLE IF EXISTS "part_specifications";
DROP TABLE IF EXISTS "part_suppliers";
DROP TABLE IF EXISTS "fit_reports";
DROP TABLE IF EXISTS "attachments";
DROP TABLE IF EXISTS "solutions";
DROP TABLE IF EXISTS "reconstruction_attempts";
DROP TABLE IF EXISTS "reverse_engineering_steps";
DROP TABLE IF EXISTS "reverse_engineering_projects";
DROP TABLE IF EXISTS "cad_files";
DROP TABLE IF EXISTS "parts";
DROP TABLE IF EXISTS "vehicles";
DROP TABLE IF EXISTS "suppliers";
DROP TABLE IF EXISTS "part_categories";
DROP TABLE IF EXISTS "machines";
DROP TABLE IF EXISTS "materials";
DROP TABLE IF EXISTS "search_candidates";
DROP TABLE IF EXISTS "scoring_weights";
DROP TABLE IF EXISTS "search_histories";
DROP TABLE IF EXISTS "candidate_feedbacks";
DROP TABLE IF EXISTS "part_templates";
DROP TABLE IF EXISTS "WebSearchCache";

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
