-- S3.1 : brouillons d'int├®gration de briques r├®utilisables (atelier d'assemblage).
-- Tra├ºabilit├® : source projet/brique, compartiment, signaux, statut, mapping/conflits.

CREATE TABLE IF NOT EXISTS pcb_brick_drafts (
    id               TEXT PRIMARY KEY,
    project_id       TEXT NOT NULL,
    source_project_id TEXT NOT NULL,
    match_type       TEXT,
    compartment      TEXT NOT NULL,
    name             TEXT NOT NULL,
    description      TEXT,
    matched_signals  TEXT,
    score            REAL,
    status           TEXT NOT NULL DEFAULT 'proposed', -- proposed | validated | applied | rejected
    mapping          TEXT,
    conflicts        TEXT,
    evidence         TEXT,
    created_at       TEXT NOT NULL,
    updated_at       TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_pcb_brick_drafts_project ON pcb_brick_drafts(project_id);
CREATE INDEX IF NOT EXISTS idx_pcb_brick_drafts_source ON pcb_brick_drafts(source_project_id);
CREATE INDEX IF NOT EXISTS idx_pcb_brick_drafts_status ON pcb_brick_drafts(status);