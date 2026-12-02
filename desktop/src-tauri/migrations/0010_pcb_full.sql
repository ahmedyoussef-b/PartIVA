-- Refonte « Neon = bac de transit, SQLite = source de vérité » (phase S1).
-- Miroir local complet des tables PCB web. Colonnes TEXT pour les horodatages
-- ISO 8601 et les champs Json (sérialisés côté client de sync).

CREATE TABLE IF NOT EXISTS pcb_projects (
    id                 TEXT PRIMARY KEY,
    name               TEXT NOT NULL,
    description        TEXT,
    initial_description TEXT,
    status             TEXT NOT NULL DEFAULT 'draft',
    cad_file_url       TEXT,
    cad_file_name      TEXT,
    kicad_file_path    TEXT,
    sourcing_cache     TEXT,
    cdc_hash           TEXT,
    request_id         TEXT,
    created_at         TEXT NOT NULL,
    updated_at         TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_pcb_projects_request ON pcb_projects(request_id);
CREATE INDEX IF NOT EXISTS idx_pcb_projects_status ON pcb_projects(status);

CREATE TABLE IF NOT EXISTS pcb_requirements (
    id         TEXT PRIMARY KEY,
    project_id TEXT NOT NULL,
    category   TEXT NOT NULL,
    key        TEXT NOT NULL,
    value      TEXT NOT NULL,
    status     TEXT NOT NULL DEFAULT 'proposed',
    source     TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_pcb_requirements_project ON pcb_requirements(project_id);

CREATE TABLE IF NOT EXISTS pcb_requirement_forms (
    id         TEXT PRIMARY KEY,
    project_id TEXT NOT NULL,
    blocks     TEXT NOT NULL,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_pcb_forms_project ON pcb_requirement_forms(project_id);

CREATE TABLE IF NOT EXISTS pcb_requirement_answers (
    id          TEXT PRIMARY KEY,
    form_id     TEXT NOT NULL,
    block_id    TEXT NOT NULL,
    question_id TEXT NOT NULL,
    answer      TEXT NOT NULL,
    status      TEXT NOT NULL DEFAULT 'proposed',
    created_at  TEXT NOT NULL,
    updated_at  TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_pcb_answers_form ON pcb_requirement_answers(form_id);

CREATE TABLE IF NOT EXISTS pcb_components (
    id         TEXT PRIMARY KEY,
    project_id TEXT NOT NULL,
    reference  TEXT NOT NULL,
    name       TEXT NOT NULL,
    catalog_id TEXT,
    symbol     TEXT,
    footprint  TEXT,
    model3d    TEXT,
    properties TEXT,
    position_x REAL,
    position_y REAL,
    rotation   REAL,
    status     TEXT NOT NULL DEFAULT 'proposed',
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_pcb_components_project ON pcb_components(project_id);

CREATE TABLE IF NOT EXISTS pcb_pins (
    id           TEXT PRIMARY KEY,
    component_id TEXT NOT NULL,
    number       TEXT NOT NULL,
    name         TEXT NOT NULL,
    type         TEXT,
    created_at   TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_pcb_pins_component ON pcb_pins(component_id);

CREATE TABLE IF NOT EXISTS pcb_nets (
    id         TEXT PRIMARY KEY,
    project_id TEXT NOT NULL,
    name       TEXT NOT NULL,
    pins       TEXT,
    source     TEXT NOT NULL DEFAULT 'llm',
    status     TEXT NOT NULL DEFAULT 'proposed',
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_pcb_nets_project ON pcb_nets(project_id);

CREATE TABLE IF NOT EXISTS pcb_proposals (
    id                 TEXT PRIMARY KEY,
    project_id         TEXT NOT NULL,
    action             TEXT NOT NULL,
    target             TEXT NOT NULL,
    payload            TEXT NOT NULL,
    reason             TEXT,
    status             TEXT NOT NULL DEFAULT 'pending',
    requires_validation INTEGER NOT NULL DEFAULT 1,
    created_at         TEXT NOT NULL,
    resolved_at        TEXT
);
CREATE INDEX IF NOT EXISTS idx_pcb_proposals_project ON pcb_proposals(project_id);

CREATE TABLE IF NOT EXISTS pcb_validations (
    id         TEXT PRIMARY KEY,
    project_id TEXT NOT NULL,
    type       TEXT NOT NULL,
    status     TEXT NOT NULL,
    report     TEXT,
    created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_pcb_validations_project ON pcb_validations(project_id);

CREATE TABLE IF NOT EXISTS pcb_checkpoints (
    id         TEXT PRIMARY KEY,
    project_id TEXT NOT NULL,
    label      TEXT NOT NULL,
    snapshot   TEXT NOT NULL,
    created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_pcb_checkpoints_project ON pcb_checkpoints(project_id);

CREATE TABLE IF NOT EXISTS pcb_versions (
    id         TEXT PRIMARY KEY,
    project_id TEXT NOT NULL,
    version    INTEGER NOT NULL,
    snapshot   TEXT NOT NULL,
    created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_pcb_versions_project ON pcb_versions(project_id);

CREATE TABLE IF NOT EXISTS pcb_routing_attempts (
    id         TEXT PRIMARY KEY,
    project_id TEXT NOT NULL,
    score      INTEGER,
    tracks     INTEGER NOT NULL,
    violations INTEGER NOT NULL,
    placement  INTEGER NOT NULL,
    routing    INTEGER NOT NULL,
    created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_pcb_routing_project ON pcb_routing_attempts(project_id);

CREATE TABLE IF NOT EXISTS pcb_wizard_validations (
    id          TEXT PRIMARY KEY,
    project_id  TEXT NOT NULL,
    step        TEXT NOT NULL,
    validated_by TEXT,
    created_at  TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_pcb_wizard_project ON pcb_wizard_validations(project_id);

CREATE TABLE IF NOT EXISTS pcb_component_catalog (
    id             TEXT PRIMARY KEY,
    name           TEXT NOT NULL,
    component_type TEXT,
    category       TEXT NOT NULL,
    symbol         TEXT NOT NULL,
    footprint      TEXT NOT NULL,
    model3d        TEXT,
    supplier       TEXT,
    supplier_ref   TEXT,
    created_at     TEXT NOT NULL,
    updated_at     TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS pcb_component_prices (
    id          TEXT PRIMARY KEY,
    catalog_id  TEXT NOT NULL,
    price       REAL NOT NULL,
    currency    TEXT NOT NULL DEFAULT 'EUR',
    supplier    TEXT,
    stock_status TEXT,
    stock       INTEGER NOT NULL DEFAULT 0,
    updated_at  TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_pcb_prices_catalog ON pcb_component_prices(catalog_id);
