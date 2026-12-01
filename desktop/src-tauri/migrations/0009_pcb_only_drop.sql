-- Refonte PCB-only : suppression du miroir local des tables « pièces ».
-- Les migrations 0001 → 0008 sont conservées telles quelles (historique).
-- Ordre : enfants avant parents. Les tables request / components / sync_metadata
-- et l'index FTS5_components restent intacts.

DROP TABLE IF EXISTS part_specification;
DROP TABLE IF EXISTS part_image;
DROP TABLE IF EXISTS part_version;
DROP TABLE IF EXISTS fitment;
DROP TABLE IF EXISTS part_category;
DROP TABLE IF EXISTS material;
DROP TABLE IF EXISTS part;
DROP TABLE IF EXISTS vehicle;

-- Anciens curseurs de synchronisation devenus orphelins.
DELETE FROM sync_metadata WHERE table_name IN (
    'part', 'vehicle', 'fitment', 'part_image', 'part_version',
    'part_specification', 'part_category', 'material'
);
