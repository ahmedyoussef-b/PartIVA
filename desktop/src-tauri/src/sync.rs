// E8P-S05 — Client de synchronisation web → local (unidirectionnel, D-E8P-S01-2).
// Fetch GET /api/desktop/sync/{manifest,pull} + upsert SQLite local + suivi sync_metadata.
// Pull-only (D-E8P-S01-8) — aucun push vers le web.
// Auth : session BetterAuth transmise en Bearer (PARTIVA_SYNC_TOKEN, décision D-E8P-S05-1 = A —
// token dev ; login interactif + keyring en E8P-S06, D-E8P-S01-9).
use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use sqlx::SqlitePool;
use thiserror::Error;

const SYNC_BASE: &str = "https://part-iva.vercel.app/api/desktop/sync";

/// URL de base du sync — publique pour les tests d'intégration (wiremock).
pub const SYNC_BASE_URL: &str = SYNC_BASE;

#[derive(Debug, Error)]
pub enum SyncError {
    #[error("HTTP: {0}")]
    Http(#[from] reqwest::Error),
    #[error("DB: {0}")]
    Db(#[from] sqlx::Error),
    #[error("Auth: token manquant")]
    MissingToken,
    #[error("Payload: {0}")]
    Payload(String),
}

#[derive(Debug, Deserialize)]
pub struct ManifestResponse {
    pub version: u32,
    pub sync_direction: String,
    pub tables: Vec<TableSpec>,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct TableSpec {
    pub name: String,
    pub model: String,
    pub incremental: bool,
    pub page_size: u64,
}

#[derive(Debug, Deserialize)]
pub struct PullResponse {
    pub table: String,
    pub count: usize,
    pub since: Option<String>,
    pub skip: u64,
    pub data: Vec<serde_json::Value>,
}

#[derive(Debug, Serialize)]
pub struct SyncSummary {
    pub tables_synced: usize,
    pub rows_total: usize,
    pub duration_ms: u128,
}

/// Effectue la synchronisation complète web → local.
/// - tables incrémentales : boucle de pages `since` (curseur sync_metadata) + upsert par id
/// - tables full-refresh : DELETE + re-pull paginé (aucune aujourd'hui, les deux tables sont incrémentales)
pub async fn sync_all(
    pool: &SqlitePool,
    http: &reqwest::Client,
    token: &str,
    base: &str,
) -> Result<SyncSummary, SyncError> {
    let started = std::time::Instant::now();
    let manifest = fetch_manifest(http, token, base).await?;

    if manifest.sync_direction != "web_to_local" {
        return Err(SyncError::Payload(format!(
            "direction inattendue : {}",
            manifest.sync_direction
        )));
    }

    let mut rows_total = 0usize;
    let mut synced_ids: HashMap<String, Vec<String>> = HashMap::new();
    for table in &manifest.tables {
        ensure_metadata_row(pool, &table.name, table.incremental).await?;
        let since = if table.incremental {
            read_since(pool, &table.name).await?
        } else {
            None
        };

        let mut synced = 0usize;
        let mut max_updated_at: Option<String> = None;
        let mut skip = 0u64;
        loop {
            let page = fetch_pull(http, token, base, &table.name, since.as_deref(), skip).await?;
            if page.count == 0 && skip == 0 && !table.incremental {
                // Full-refresh sur table distante vide : on nettoie quand même le miroir local.
                sqlx::query(&format!("DELETE FROM {}", table.name))
                    .execute(pool)
                    .await?;
            }
            if page.count > 0 {
                if !table.incremental && skip == 0 {
                    // Full-refresh : purge avant réinsertion (source de vérité = web).
                    sqlx::query(&format!("DELETE FROM {}", table.name))
                        .execute(pool)
                        .await?;
                }
                let upserted = upsert_table(pool, &table.name, &page.data).await?;
                synced += upserted;
                let ids = synced_ids.entry(table.name.clone()).or_default();
                for row in &page.data {
                    if let Some(id) = s(row, "id") {
                        ids.push(id);
                    }
                }
                if table.incremental {
                    if let Some(max) = max_updated_at_in(&page.data) {
                        max_updated_at = Some(match max_updated_at {
                            Some(cur) if cur >= max => cur,
                            _ => max,
                        });
                    }
                }
            }
            if (page.count as u64) < table.page_size {
                break;
            }
            skip += table.page_size;
        }

        // A7.1-b — l'index FTS5 est reconstruit une fois la table `components` synchronisée.
        if table.name == "components" {
            rebuild_components_fts(pool).await?;
        }
        // S3 — index de recherche des projets après synchronisation de ceux-ci.
        if table.name == "pcb_projects" {
            rebuild_pcb_projects_fts(pool).await?;
        }

        update_metadata(
            pool,
            &table.name,
            if table.incremental {
                max_updated_at.or(since)
            } else {
                None
            },
            synced,
        )
        .await?;
        rows_total += synced;
        log::info!(
            "[sync] table={} rows={} incremental={}",
            table.name,
            synced,
            table.incremental
        );
    }

    // Confirmation non bloquante : si le marquage échoue, la sync locale
    // reste valide et sera rejouée à la prochaine exécution (idempotente).
    if let Err(e) = notify_complete(http, token, base, &synced_ids).await {
        log::warn!("[sync] confirmation web impossible : {}", e);
    }

    Ok(SyncSummary {
        tables_synced: manifest.tables.len(),
        rows_total,
        duration_ms: started.elapsed().as_millis(),
    })
}

/// Marque côté web les lignes effectivement écrites en local (purge différée).
async fn notify_complete(
    http: &reqwest::Client,
    token: &str,
    base: &str,
    synced_ids: &HashMap<String, Vec<String>>,
) -> Result<(), SyncError> {
    let tables: Vec<serde_json::Value> = synced_ids
        .iter()
        .filter(|(_, ids)| !ids.is_empty())
        .map(|(name, ids)| serde_json::json!({ "name": name, "ids": ids }))
        .collect();
    if tables.is_empty() {
        return Ok(());
    }
    let response = http
        .post(format!("{base}/complete"))
        .bearer_auth(token)
        .json(&serde_json::json!({ "tables": tables }))
        .send()
        .await?
        .error_for_status()?;
    log::info!("[sync] confirmation web: {}", response.status());
    Ok(())
}

pub async fn fetch_manifest(
    http: &reqwest::Client,
    token: &str,
    base: &str,
) -> Result<ManifestResponse, SyncError> {
    let resp = http
        .get(format!("{base}/manifest"))
        .bearer_auth(token)
        .send()
        .await?
        .error_for_status()?
        .json::<ManifestResponse>()
        .await?;
    Ok(resp)
}

pub async fn fetch_pull(
    http: &reqwest::Client,
    token: &str,
    base: &str,
    table: &str,
    since: Option<&str>,
    skip: u64,
) -> Result<PullResponse, SyncError> {
    let mut url = format!("{base}/pull?table={table}&skip={skip}");
    if let Some(s) = since {
        url.push_str(&format!("&since={s}"));
    }
    let resp = http
        .get(&url)
        .bearer_auth(token)
        .send()
        .await?
        .error_for_status()?
        .json::<PullResponse>()
        .await?;
    Ok(resp)
}

// ─── sync_metadata ────────────────────────────────────────────────────────────

async fn ensure_metadata_row(pool: &SqlitePool, name: &str, incremental: bool) -> Result<(), sqlx::Error> {
    sqlx::query(
        "INSERT OR IGNORE INTO sync_metadata (table_name, full_refresh_required) VALUES (?, ?)",
    )
    .bind(name)
    .bind(if incremental { 0 } else { 1 })
    .execute(pool)
    .await?;
    Ok(())
}

async fn read_since(pool: &SqlitePool, name: &str) -> Result<Option<String>, sqlx::Error> {
    let row: Option<(Option<String>,)> =
        sqlx::query_as("SELECT last_sync_since FROM sync_metadata WHERE table_name = ?")
            .bind(name)
            .fetch_optional(pool)
            .await?;
    Ok(row.and_then(|(s,)| s))
}

async fn update_metadata(
    pool: &SqlitePool,
    name: &str,
    since: Option<String>,
    row_count: usize,
) -> Result<(), sqlx::Error> {
    sqlx::query(
        "UPDATE sync_metadata SET last_sync_at = ?, last_sync_since = COALESCE(?, last_sync_since), row_count = ? WHERE table_name = ?",
    )
    .bind(chrono::Utc::now().to_rfc3339())
    .bind(since)
    .bind(row_count as i64)
    .bind(name)
    .execute(pool)
    .await?;
    Ok(())
}

// ─── upserts (match statique — aucun SQL dynamique de données, Sécurité #7) ───

async fn upsert_table(
    pool: &SqlitePool,
    name: &str,
    rows: &[serde_json::Value],
) -> Result<usize, SyncError> {
    match name {
        "request" => upsert_requests(pool, rows).await,
        "components" => upsert_components(pool, rows).await,
        "pcb_projects" => upsert_pcb_projects(pool, rows).await,
        "pcb_requirements" => upsert_pcb_requirements(pool, rows).await,
        "pcb_requirement_forms" => upsert_pcb_requirement_forms(pool, rows).await,
        "pcb_requirement_answers" => upsert_pcb_requirement_answers(pool, rows).await,
        "pcb_components" => upsert_pcb_components(pool, rows).await,
        "pcb_pins" => upsert_pcb_pins(pool, rows).await,
        "pcb_nets" => upsert_pcb_nets(pool, rows).await,
        "pcb_proposals" => upsert_pcb_proposals(pool, rows).await,
        "pcb_validations" => upsert_pcb_validations(pool, rows).await,
        "pcb_checkpoints" => upsert_pcb_checkpoints(pool, rows).await,
        "pcb_versions" => upsert_pcb_versions(pool, rows).await,
        "pcb_routing_attempts" => upsert_pcb_routing_attempts(pool, rows).await,
        "pcb_wizard_validations" => upsert_pcb_wizard_validations(pool, rows).await,
        "pcb_component_catalog" => upsert_pcb_component_catalog(pool, rows).await,
        "pcb_component_prices" => upsert_pcb_component_prices(pool, rows).await,
        other => Err(SyncError::Payload(format!("table inconnue : {other}"))),
    }
}

// Helpers de lecture JSON (champs absents côté web → NULL, jamais inventés — Règle #1).
fn s(v: &serde_json::Value, key: &str) -> Option<String> {
    v.get(key).and_then(|x| x.as_str()).map(str::to_owned)
}

fn i(v: &serde_json::Value, key: &str) -> Option<i64> {
    v.get(key).and_then(|x| x.as_i64())
}
fn f(v: &serde_json::Value, key: &str) -> Option<f64> {
    v.get(key).and_then(|x| x.as_f64())
}

fn b(v: &serde_json::Value, key: &str) -> Option<i64> {
    v.get(key).and_then(|x| x.as_bool()).map(|x| if x { 1 } else { 0 })
}

fn json(v: &serde_json::Value, key: &str, default: &str) -> String {
    v.get(key).map(|x| x.to_string()).unwrap_or_else(|| default.to_string())
}

async fn upsert_requests(
    pool: &SqlitePool,
    rows: &[serde_json::Value],
) -> Result<usize, SyncError> {
    let mut count = 0;
    for r in rows {
        let photos = if r["photos"].is_null() {
            None
        } else {
            Some(serde_json::to_string(&r["photos"]).unwrap_or_else(|_| "null".to_string()))
        };

        sqlx::query(
            "INSERT OR REPLACE INTO request (
                id, client_id, machine_ref, part_description, part_function,
                suspected_material, quantity, urgency, status, photos,
                created_at, updated_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
        )
        .bind(s(r, "id"))
        .bind(s(r, "clientId"))
        .bind(s(r, "machineRef"))
        .bind(s(r, "partDescription"))
        .bind(s(r, "partFunction"))
        .bind(s(r, "suspectedMaterial"))
        .bind(i(r, "quantity").unwrap_or(1) as i32)
        .bind(s(r, "urgency").unwrap_or("MEDIUM".to_string()))
        .bind(s(r, "status").unwrap_or("PENDING".to_string()))
        .bind(photos)
        .bind(s(r, "createdAt"))
        .bind(s(r, "updatedAt"))
        .execute(pool)
        .await?;
        count += 1;
    }
    Ok(count)
}

/// A7.1-b — upsert du catalogue de composants (web `ComponentCatalog` → local `components`).
/// Mapping : `name` → `description`, `supplierRef` → `mpn`/`supplier_ref`,
/// `supplier` → `manufacturer`/`supplier`. Champs absents côté web → NULL (Règle #1).
async fn upsert_components(
    pool: &SqlitePool,
    rows: &[serde_json::Value],
) -> Result<usize, SyncError> {
    let mut count = 0;
    for r in rows {
        let price = r
            .get("prices")
            .and_then(|p| p.get(0))
            .and_then(|p| p.get("price"))
            .and_then(|v| v.as_f64());
        let currency = r
            .get("prices")
            .and_then(|p| p.get(0))
            .and_then(|p| p.get("currency"))
            .and_then(|v| v.as_str());

        sqlx::query(
            "INSERT OR REPLACE INTO components (
                id, mpn, manufacturer, description, category, package, footprint, symbol,
                electrical, price, currency, supplier, supplier_ref, stock, datasheet_url,
                lifecycle, source, licence, created_at, updated_at
             ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
        )
        .bind(s(r, "id"))
        .bind(s(r, "supplierRef")) // mpn
        .bind(s(r, "supplier")) // manufacturer
        .bind(s(r, "name")) // description
        .bind(s(r, "category"))
        .bind(None::<String>) // package (absent du web)
        .bind(s(r, "footprint"))
        .bind(s(r, "symbol"))
        .bind(None::<String>) // electrical
        .bind(price) // price (depuis prices[0])
        .bind(currency) // currency
        .bind(s(r, "supplier"))
        .bind(s(r, "supplierRef"))
        .bind(None::<i64>) // stock
        .bind(None::<String>) // datasheet_url
        .bind(Some("active")) // lifecycle
        .bind(Some("component_catalog")) // source
        .bind(None::<String>) // licence
        .bind(s(r, "createdAt"))
        .bind(s(r, "updatedAt"))
        .execute(pool)
        .await?;
        count += 1;
    }
    Ok(count)
}


async fn upsert_pcb_projects(pool: &SqlitePool, rows: &[serde_json::Value]) -> Result<usize, SyncError> {
    let mut count = 0;
    for r in rows {
        sqlx::query(
            "INSERT OR REPLACE INTO pcb_projects (id, name, description, initial_description, status, cad_file_url, cad_file_name, kicad_file_path, sourcing_cache, cdc_hash, request_id, created_at, updated_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
        )
        .bind(s(r, "id"))
        .bind(s(r, "name").unwrap_or_default())
        .bind(s(r, "description"))
        .bind(s(r, "initialDescription"))
        .bind(s(r, "status").unwrap_or_else(|| "draft".to_string()))
        .bind(s(r, "cadFileUrl"))
        .bind(s(r, "cadFileName"))
        .bind(s(r, "kicadFilePath"))
        .bind(json(r, "sourcingCache", "null"))
        .bind(s(r, "cdcHash"))
        .bind(s(r, "requestId"))
        .bind(s(r, "createdAt"))
        .bind(s(r, "updatedAt"))
        .execute(pool).await?;
        count += 1;
    }
    Ok(count)
}

async fn upsert_pcb_requirements(pool: &SqlitePool, rows: &[serde_json::Value]) -> Result<usize, SyncError> {
    let mut count = 0;
    for r in rows {
        sqlx::query(
            "INSERT OR REPLACE INTO pcb_requirements (id, project_id, category, key, value, status, source, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
        )
        .bind(s(r, "id"))
        .bind(s(r, "projectId"))
        .bind(s(r, "category").unwrap_or_default())
        .bind(s(r, "key").unwrap_or_default())
        .bind(s(r, "value").unwrap_or_default())
        .bind(s(r, "status").unwrap_or_else(|| "proposed".to_string()))
        .bind(s(r, "source"))
        .bind(s(r, "createdAt"))
        .bind(s(r, "updatedAt"))
        .execute(pool).await?;
        count += 1;
    }
    Ok(count)
}

async fn upsert_pcb_requirement_forms(pool: &SqlitePool, rows: &[serde_json::Value]) -> Result<usize, SyncError> {
    let mut count = 0;
    for r in rows {
        sqlx::query(
            "INSERT OR REPLACE INTO pcb_requirement_forms (id, project_id, blocks, created_at, updated_at) VALUES (?, ?, ?, ?, ?)",
        )
        .bind(s(r, "id"))
        .bind(s(r, "projectId"))
        .bind(json(r, "blocks", "[]"))
        .bind(s(r, "createdAt"))
        .bind(s(r, "updatedAt"))
        .execute(pool).await?;
        count += 1;
    }
    Ok(count)
}

async fn upsert_pcb_requirement_answers(pool: &SqlitePool, rows: &[serde_json::Value]) -> Result<usize, SyncError> {
    let mut count = 0;
    for r in rows {
        sqlx::query(
            "INSERT OR REPLACE INTO pcb_requirement_answers (id, form_id, block_id, question_id, answer, status, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
        )
        .bind(s(r, "id"))
        .bind(s(r, "formId"))
        .bind(s(r, "blockId").unwrap_or_default())
        .bind(s(r, "questionId").unwrap_or_default())
        .bind(s(r, "answer").unwrap_or_default())
        .bind(s(r, "status").unwrap_or_else(|| "proposed".to_string()))
        .bind(s(r, "createdAt"))
        .bind(s(r, "updatedAt"))
        .execute(pool).await?;
        count += 1;
    }
    Ok(count)
}

async fn upsert_pcb_components(pool: &SqlitePool, rows: &[serde_json::Value]) -> Result<usize, SyncError> {
    let mut count = 0;
    for r in rows {
        sqlx::query(
            "INSERT OR REPLACE INTO pcb_components (id, project_id, reference, name, catalog_id, symbol, footprint, model3d, properties, position_x, position_y, rotation, status, created_at, updated_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
        )
        .bind(s(r, "id"))
        .bind(s(r, "projectId"))
        .bind(s(r, "reference").unwrap_or_default())
        .bind(s(r, "name").unwrap_or_default())
        .bind(s(r, "catalogId"))
        .bind(s(r, "symbol"))
        .bind(s(r, "footprint"))
        .bind(s(r, "model3d"))
        .bind(json(r, "properties", "null"))
        .bind(f(r, "positionX"))
        .bind(f(r, "positionY"))
        .bind(f(r, "rotation"))
        .bind(s(r, "status").unwrap_or_else(|| "proposed".to_string()))
        .bind(s(r, "createdAt"))
        .bind(s(r, "updatedAt"))
        .execute(pool).await?;
        count += 1;
    }
    Ok(count)
}

async fn upsert_pcb_pins(pool: &SqlitePool, rows: &[serde_json::Value]) -> Result<usize, SyncError> {
    let mut count = 0;
    for r in rows {
        sqlx::query(
            "INSERT OR REPLACE INTO pcb_pins (id, component_id, number, name, type, created_at) VALUES (?, ?, ?, ?, ?, ?)",
        )
        .bind(s(r, "id"))
        .bind(s(r, "componentId"))
        .bind(s(r, "number").unwrap_or_default())
        .bind(s(r, "name").unwrap_or_default())
        .bind(s(r, "type"))
        .bind(s(r, "createdAt"))
        .execute(pool).await?;
        count += 1;
    }
    Ok(count)
}

async fn upsert_pcb_nets(pool: &SqlitePool, rows: &[serde_json::Value]) -> Result<usize, SyncError> {
    let mut count = 0;
    for r in rows {
        sqlx::query(
            "INSERT OR REPLACE INTO pcb_nets (id, project_id, name, pins, source, status, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
        )
        .bind(s(r, "id"))
        .bind(s(r, "projectId"))
        .bind(s(r, "name").unwrap_or_default())
        .bind(json(r, "pins", "null"))
        .bind(s(r, "source").unwrap_or_else(|| "llm".to_string()))
        .bind(s(r, "status").unwrap_or_else(|| "proposed".to_string()))
        .bind(s(r, "createdAt"))
        .bind(s(r, "updatedAt"))
        .execute(pool).await?;
        count += 1;
    }
    Ok(count)
}

async fn upsert_pcb_proposals(pool: &SqlitePool, rows: &[serde_json::Value]) -> Result<usize, SyncError> {
    let mut count = 0;
    for r in rows {
        sqlx::query(
            "INSERT OR REPLACE INTO pcb_proposals (id, project_id, action, target, payload, reason, status, requires_validation, created_at, resolved_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
        )
        .bind(s(r, "id"))
        .bind(s(r, "projectId"))
        .bind(s(r, "action").unwrap_or_default())
        .bind(s(r, "target").unwrap_or_default())
        .bind(json(r, "payload", "{}"))
        .bind(s(r, "reason"))
        .bind(s(r, "status").unwrap_or_else(|| "pending".to_string()))
        .bind(b(r, "requiresValidation").unwrap_or(1))
        .bind(s(r, "createdAt"))
        .bind(s(r, "resolvedAt"))
        .execute(pool).await?;
        count += 1;
    }
    Ok(count)
}

async fn upsert_pcb_validations(pool: &SqlitePool, rows: &[serde_json::Value]) -> Result<usize, SyncError> {
    let mut count = 0;
    for r in rows {
        sqlx::query(
            "INSERT OR REPLACE INTO pcb_validations (id, project_id, type, status, report, created_at) VALUES (?, ?, ?, ?, ?, ?)",
        )
        .bind(s(r, "id"))
        .bind(s(r, "projectId"))
        .bind(s(r, "type").unwrap_or_default())
        .bind(s(r, "status").unwrap_or_default())
        .bind(json(r, "report", "null"))
        .bind(s(r, "createdAt"))
        .execute(pool).await?;
        count += 1;
    }
    Ok(count)
}

async fn upsert_pcb_checkpoints(pool: &SqlitePool, rows: &[serde_json::Value]) -> Result<usize, SyncError> {
    let mut count = 0;
    for r in rows {
        sqlx::query(
            "INSERT OR REPLACE INTO pcb_checkpoints (id, project_id, label, snapshot, created_at) VALUES (?, ?, ?, ?, ?)",
        )
        .bind(s(r, "id"))
        .bind(s(r, "projectId"))
        .bind(s(r, "label").unwrap_or_default())
        .bind(json(r, "snapshot", "{}"))
        .bind(s(r, "createdAt"))
        .execute(pool).await?;
        count += 1;
    }
    Ok(count)
}

async fn upsert_pcb_versions(pool: &SqlitePool, rows: &[serde_json::Value]) -> Result<usize, SyncError> {
    let mut count = 0;
    for r in rows {
        sqlx::query(
            "INSERT OR REPLACE INTO pcb_versions (id, project_id, version, snapshot, created_at) VALUES (?, ?, ?, ?, ?)",
        )
        .bind(s(r, "id"))
        .bind(s(r, "projectId"))
        .bind(i(r, "version").unwrap_or(0))
        .bind(json(r, "snapshot", "{}"))
        .bind(s(r, "createdAt"))
        .execute(pool).await?;
        count += 1;
    }
    Ok(count)
}

async fn upsert_pcb_routing_attempts(pool: &SqlitePool, rows: &[serde_json::Value]) -> Result<usize, SyncError> {
    let mut count = 0;
    for r in rows {
        sqlx::query(
            "INSERT OR REPLACE INTO pcb_routing_attempts (id, project_id, score, tracks, violations, placement, routing, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
        )
        .bind(s(r, "id"))
        .bind(s(r, "projectId"))
        .bind(i(r, "score"))
        .bind(i(r, "tracks").unwrap_or(0))
        .bind(i(r, "violations").unwrap_or(0))
        .bind(i(r, "placement").unwrap_or(0))
        .bind(i(r, "routing").unwrap_or(0))
        .bind(s(r, "createdAt"))
        .execute(pool).await?;
        count += 1;
    }
    Ok(count)
}

async fn upsert_pcb_wizard_validations(pool: &SqlitePool, rows: &[serde_json::Value]) -> Result<usize, SyncError> {
    let mut count = 0;
    for r in rows {
        sqlx::query(
            "INSERT OR REPLACE INTO pcb_wizard_validations (id, project_id, step, validated_by, created_at) VALUES (?, ?, ?, ?, ?)",
        )
        .bind(s(r, "id"))
        .bind(s(r, "projectId"))
        .bind(s(r, "step").unwrap_or_default())
        .bind(s(r, "validatedBy"))
        .bind(s(r, "createdAt"))
        .execute(pool).await?;
        count += 1;
    }
    Ok(count)
}

async fn upsert_pcb_component_catalog(pool: &SqlitePool, rows: &[serde_json::Value]) -> Result<usize, SyncError> {
    let mut count = 0;
    for r in rows {
        sqlx::query(
            "INSERT OR REPLACE INTO pcb_component_catalog (id, name, component_type, category, symbol, footprint, model3d, supplier, supplier_ref, created_at, updated_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
        )
        .bind(s(r, "id"))
        .bind(s(r, "name").unwrap_or_default())
        .bind(s(r, "componentType"))
        .bind(s(r, "category").unwrap_or_default())
        .bind(s(r, "symbol").unwrap_or_default())
        .bind(s(r, "footprint").unwrap_or_default())
        .bind(s(r, "model3d"))
        .bind(s(r, "supplier"))
        .bind(s(r, "supplierRef"))
        .bind(s(r, "createdAt"))
        .bind(s(r, "updatedAt"))
        .execute(pool).await?;
        count += 1;
    }
    Ok(count)
}

async fn upsert_pcb_component_prices(pool: &SqlitePool, rows: &[serde_json::Value]) -> Result<usize, SyncError> {
    let mut count = 0;
    for r in rows {
        sqlx::query(
            "INSERT OR REPLACE INTO pcb_component_prices (id, catalog_id, price, currency, supplier, stock_status, stock, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
        )
        .bind(s(r, "id"))
        .bind(s(r, "catalogId"))
        .bind(f(r, "price").unwrap_or(0.0))
        .bind(s(r, "currency").unwrap_or_else(|| "EUR".to_string()))
        .bind(s(r, "supplier"))
        .bind(s(r, "stockStatus"))
        .bind(i(r, "stock").unwrap_or(0))
        .bind(s(r, "updatedAt"))
        .execute(pool).await?;
        count += 1;
    }
    Ok(count)
}

/// S3 — reconstruction de l'index FTS5 des projets PCB (miroir read-only).
pub async fn rebuild_pcb_projects_fts(pool: &SqlitePool) -> Result<(), sqlx::Error> {
    sqlx::query("DELETE FROM pcb_projects_fts").execute(pool).await?;
    sqlx::query(
        "INSERT INTO pcb_projects_fts (project_id, name, description, initial_description)
         SELECT id, name, description, initial_description FROM pcb_projects",
    )
    .execute(pool)
    .await?;
    Ok(())
}

/// A7.1-b — reconstruction de l'index FTS5 (miroir read-only : DELETE + INSERT … SELECT).
pub async fn rebuild_components_fts(pool: &SqlitePool) -> Result<(), sqlx::Error> {
    sqlx::query("DELETE FROM components_fts").execute(pool).await?;
    sqlx::query(
        "INSERT INTO components_fts (component_id, mpn, manufacturer, description, category, package, footprint, symbol)
         SELECT id, mpn, manufacturer, description, category, package, footprint, symbol FROM components",
    )
    .execute(pool)
    .await?;
    Ok(())
}

fn max_updated_at_in(rows: &[serde_json::Value]) -> Option<String> {
    rows.iter()
        .filter_map(|r| s(r, "updatedAt"))
        .max()
        .map(|v| v)
}

#[cfg(test)]
mod tests {
    use super::*;

    async fn temp_pool(test_name: &str) -> (SqlitePool, std::path::PathBuf) {
        // Fichier unique par test (exécution parallèle) — évite le rejeu concurrent des migrations.
        let dir = std::env::temp_dir().join("partiva-sync-test");
        std::fs::create_dir_all(&dir).unwrap();
        let db_path = dir.join(format!("{test_name}-{}.db", std::process::id()));
        let _ = std::fs::remove_file(&db_path);
        let pool = crate::db::connect(&db_path).await.unwrap();
        (pool, db_path)
    }

    #[tokio::test]
    async fn metadata_row_created_for_new_table_and_updated() {
        let (pool, db_path) = temp_pool("metadata").await;
        ensure_metadata_row(&pool, "request", true).await.unwrap();
        update_metadata(&pool, "request", Some("2026-01-05".into()), 3)
            .await
            .unwrap();
        let row: (Option<String>, i64) =
            sqlx::query_as("SELECT last_sync_since, row_count FROM sync_metadata WHERE table_name = 'request'")
                .fetch_one(&pool)
                .await
                .unwrap();
        assert_eq!(row.0.as_deref(), Some("2026-01-05"));
        assert_eq!(row.1, 3);
        // mise à jour sans nouveau curseur : last_sync_since conservé
        update_metadata(&pool, "request", None, 0).await.unwrap();
        let row2: (Option<String>,) =
            sqlx::query_as("SELECT last_sync_since FROM sync_metadata WHERE table_name = 'request'")
                .fetch_one(&pool)
                .await
                .unwrap();
        assert_eq!(row2.0.as_deref(), Some("2026-01-05"));
        pool.close().await;
        let _ = std::fs::remove_file(&db_path);
    }

    #[tokio::test]
    async fn upsert_pcb_project_and_children_map_web_fields() {
        let (pool, db_path) = temp_pool("pcb_full").await;
        let project = serde_json::json!({
            "id": "p1",
            "name": "Carte test",
            "description": "Description validée",
            "initialDescription": "Idée initiale",
            "status": "manufacturing_ready",
            "cdcHash": "hash-1",
            "requestId": "r1",
            "createdAt": "2026-12-02T00:00:00.000Z",
            "updatedAt": "2026-12-02T00:01:00.000Z"
        });
        assert_eq!(upsert_pcb_projects(&pool, &[project]).await.unwrap(), 1);

        let requirement = serde_json::json!({
            "id": "req1",
            "projectId": "p1",
            "category": "usage",
            "key": "usage_type",
            "value": "prototype",
            "status": "confirmed",
            "createdAt": "2026-12-02T00:00:00.000Z",
            "updatedAt": "2026-12-02T00:01:00.000Z"
        });
        assert_eq!(upsert_pcb_requirements(&pool, &[requirement]).await.unwrap(), 1);

        let row: (String, String, String, String) = sqlx::query_as(
            "SELECT p.name, p.initial_description, r.category, r.value
             FROM pcb_projects p JOIN pcb_requirements r ON r.project_id = p.id WHERE p.id = 'p1'",
        )
        .fetch_one(&pool)
        .await
        .unwrap();
        assert_eq!(row.0, "Carte test");
        assert_eq!(row.1, "Idée initiale");
        assert_eq!(row.2, "usage");
        assert_eq!(row.3, "prototype");
        pool.close().await;
        let _ = std::fs::remove_file(&db_path);
    }

    #[tokio::test]
    async fn manifest_json_parses_to_contract() {
        let json = serde_json::json!({
            "version": 1,
            "sync_direction": "web_to_local",
            "tables": [
                {"name": "request", "model": "Request", "incremental": true, "pageSize": 500},
                {"name": "components", "model": "ComponentCatalog", "incremental": true, "pageSize": 500}
            ]
        });
        let m: ManifestResponse = serde_json::from_value(json).unwrap();
        assert_eq!(m.version, 1);
        assert_eq!(m.tables.len(), 2);
        assert!(m.tables[0].incremental);
        assert!(m.tables[1].incremental);
        assert_eq!(m.tables[0].page_size, 500);
    }
}
