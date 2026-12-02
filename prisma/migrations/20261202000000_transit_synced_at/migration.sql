-- Flux de transit web → local : marquage des lignes confirmées par le client
-- Tauri, puis purge différée. Migration additive, aucune donnée supprimée.

ALTER TABLE "requests" ADD COLUMN IF NOT EXISTS "syncedAt" TIMESTAMP(3);
ALTER TABLE "pcb_projects" ADD COLUMN IF NOT EXISTS "syncedAt" TIMESTAMP(3);
ALTER TABLE "pcb_requirements" ADD COLUMN IF NOT EXISTS "syncedAt" TIMESTAMP(3);
ALTER TABLE "pcb_requirement_forms" ADD COLUMN IF NOT EXISTS "syncedAt" TIMESTAMP(3);
ALTER TABLE "pcb_requirement_answers" ADD COLUMN IF NOT EXISTS "syncedAt" TIMESTAMP(3);
ALTER TABLE "pcb_components" ADD COLUMN IF NOT EXISTS "syncedAt" TIMESTAMP(3);
ALTER TABLE "pcb_pins" ADD COLUMN IF NOT EXISTS "syncedAt" TIMESTAMP(3);
ALTER TABLE "pcb_nets" ADD COLUMN IF NOT EXISTS "syncedAt" TIMESTAMP(3);
ALTER TABLE "pcb_proposals" ADD COLUMN IF NOT EXISTS "syncedAt" TIMESTAMP(3);
ALTER TABLE "pcb_validations" ADD COLUMN IF NOT EXISTS "syncedAt" TIMESTAMP(3);
ALTER TABLE "pcb_checkpoints" ADD COLUMN IF NOT EXISTS "syncedAt" TIMESTAMP(3);
ALTER TABLE "pcb_versions" ADD COLUMN IF NOT EXISTS "syncedAt" TIMESTAMP(3);
ALTER TABLE "pcb_routing_attempts" ADD COLUMN IF NOT EXISTS "syncedAt" TIMESTAMP(3);
ALTER TABLE "pcb_wizard_validations" ADD COLUMN IF NOT EXISTS "syncedAt" TIMESTAMP(3);
ALTER TABLE "pcb_component_catalog" ADD COLUMN IF NOT EXISTS "syncedAt" TIMESTAMP(3);
ALTER TABLE "pcb_component_prices" ADD COLUMN IF NOT EXISTS "syncedAt" TIMESTAMP(3);

CREATE INDEX IF NOT EXISTS "requests_syncedAt_idx" ON "requests"("syncedAt");
CREATE INDEX IF NOT EXISTS "pcb_projects_syncedAt_idx" ON "pcb_projects"("syncedAt");
CREATE INDEX IF NOT EXISTS "pcb_requirements_syncedAt_idx" ON "pcb_requirements"("syncedAt");
CREATE INDEX IF NOT EXISTS "pcb_requirement_forms_syncedAt_idx" ON "pcb_requirement_forms"("syncedAt");
CREATE INDEX IF NOT EXISTS "pcb_requirement_answers_syncedAt_idx" ON "pcb_requirement_answers"("syncedAt");
CREATE INDEX IF NOT EXISTS "pcb_components_syncedAt_idx" ON "pcb_components"("syncedAt");
CREATE INDEX IF NOT EXISTS "pcb_pins_syncedAt_idx" ON "pcb_pins"("syncedAt");
CREATE INDEX IF NOT EXISTS "pcb_nets_syncedAt_idx" ON "pcb_nets"("syncedAt");
CREATE INDEX IF NOT EXISTS "pcb_proposals_syncedAt_idx" ON "pcb_proposals"("syncedAt");
CREATE INDEX IF NOT EXISTS "pcb_validations_syncedAt_idx" ON "pcb_validations"("syncedAt");
CREATE INDEX IF NOT EXISTS "pcb_checkpoints_syncedAt_idx" ON "pcb_checkpoints"("syncedAt");
CREATE INDEX IF NOT EXISTS "pcb_versions_syncedAt_idx" ON "pcb_versions"("syncedAt");
CREATE INDEX IF NOT EXISTS "pcb_routing_attempts_syncedAt_idx" ON "pcb_routing_attempts"("syncedAt");
CREATE INDEX IF NOT EXISTS "pcb_wizard_validations_syncedAt_idx" ON "pcb_wizard_validations"("syncedAt");
CREATE INDEX IF NOT EXISTS "pcb_component_catalog_syncedAt_idx" ON "pcb_component_catalog"("syncedAt");
CREATE INDEX IF NOT EXISTS "pcb_component_prices_syncedAt_idx" ON "pcb_component_prices"("syncedAt");
