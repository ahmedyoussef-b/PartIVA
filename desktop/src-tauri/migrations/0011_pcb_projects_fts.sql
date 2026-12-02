-- Phase S3 : recherche de projets similaires dans la BDD locale.
-- Index FTS5 standalone, reconstruit après chaque sync de `pcb_projects`.

CREATE VIRTUAL TABLE IF NOT EXISTS pcb_projects_fts USING fts5(
    project_id UNINDEXED,
    name,
    description,
    initial_description,
    tokenize = 'porter unicode61'
);
