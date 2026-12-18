// Phase S3 — recherche de projets PCB similaires dans la BDD locale (FTS5).
// Le score BM25 est rendu positif (plus grand = plus pertinent).
use serde::{Deserialize, Serialize};
use sqlx::SqlitePool;

#[derive(Debug, Serialize)]
pub struct SimilarProject {
    pub id: String,
    pub name: String,
    pub description: Option<String>,
    pub score: f64,
}

#[derive(Debug, Deserialize)]
pub struct ProjectIndexInput {
    pub id: String,
    pub name: String,
    pub description: Option<String>,
    pub initial_description: Option<String>,
    pub status: Option<String>,
    pub created_at: Option<String>,
    pub updated_at: Option<String>,
}

#[derive(Debug, Serialize, Clone)]
pub struct BrickCandidate {
    pub id: String,
    pub name: String,
    pub description: Option<String>,
    pub score: f64,
    pub match_type: String, // "similar_global" | "reusable_part"
    pub matched_signals: Vec<String>,
}

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct BrickDraft {
    pub id: String,
    pub project_id: String,
    pub source_project_id: String,
    pub match_type: Option<String>,
    pub compartment: String,
    pub name: String,
    pub description: Option<String>,
    pub matched_signals: Option<Vec<String>>,
    pub score: Option<f64>,
    pub status: String,
    pub mapping: Option<serde_json::Value>,
    pub conflicts: Option<serde_json::Value>,
    pub evidence: Option<serde_json::Value>,
    pub created_at: Option<String>,
    pub updated_at: Option<String>,
}

/// Nettoie la requête avant de la passer au moteur FTS5 : on garde uniquement
/// les mots, séparés par OR (aucune syntaxe FTS injectable).
fn fts_query(query: &str) -> String {
    query
        .split(|c: char| !c.is_alphanumeric())
        .filter(|word| word.len() >= 2)
        .take(8)
        .collect::<Vec<_>>()
        .join(" OR ")
}

pub async fn upsert_project_index(
    pool: &SqlitePool,
    input: ProjectIndexInput,
) -> Result<String, sqlx::Error> {
    let now = chrono::Utc::now().to_rfc3339();
    let status = input.status.unwrap_or_else(|| "draft".to_string());
    let created_at = input.created_at.unwrap_or_else(|| now.clone());
    let updated_at = input.updated_at.unwrap_or_else(|| now.clone());
    sqlx::query(
        "INSERT INTO pcb_projects (id, name, description, initial_description, status, cad_file_url, cad_file_name, kicad_file_path, sourcing_cache, cdc_hash, request_id, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, NULL, NULL, NULL, NULL, NULL, NULL, ?, ?)
         ON CONFLICT(id) DO UPDATE SET
           name = excluded.name,
           description = excluded.description,
           initial_description = excluded.initial_description,
           status = excluded.status,
           updated_at = excluded.updated_at",
    )
    .bind(&input.id)
    .bind(&input.name)
    .bind(&input.description)
    .bind(&input.initial_description)
    .bind(&status)
    .bind(&created_at)
    .bind(&updated_at)
    .execute(pool)
    .await?;

    crate::sync::rebuild_pcb_projects_fts(pool).await?;
    Ok(input.id)
}

fn extract_signals(query: &str) -> Vec<String> {
    let lower = query.to_lowercase();
    let mut out: Vec<String> = Vec::new();
    let push = |out: &mut Vec<String>, s: &str| {
        if !out.iter().any(|x| x == s) { out.push(s.to_string()); }
    };
    for token in ["usb", "uart", "spi", "i2c", "can", "wifi", "ble", "rs485", "pwm"] {
        if lower.contains(token) { push(&mut out, token); }
    }
    for token in ["alimentation", "power", "capteur", "sensor", "moteur", "motor", "led", "relais", "relay", "afficheur", "display", "buzzer", "adc", "dac", "timer", "horloge"] {
        if lower.contains(token) { push(&mut out, token); }
    }
    // voltage patterns like 5v, 3.3v, 12v
    let mut buf = String::new();
    let chars: Vec<char> = lower.chars().collect();
    let mut i = 0;
    while i < chars.len() {
        let c = chars[i];
        if c.is_ascii_digit() || c == '.' {
            buf.push(c);
            i += 1;
            continue;
        }
        if (c == 'v' || c == 'a') && !buf.is_empty() {
            let v = format!("{}{}", buf, c);
            if v.len() <= 8 { push(&mut out, &v); }
        }
        buf.clear();
        i += 1;
    }
    // component refs / known IC tokens
    for token in lower.split(|c: char| !c.is_alphanumeric() && c != '_') {
        if token.len() < 3 { continue; }
        let is_ref = token.starts_with("ne555") || token.starts_with("stm32") || token.starts_with("esp32") || token.starts_with("atmega") || token.starts_with("lm") || token.starts_with("ams1117") || token.starts_with("rp2040");
        if is_ref { push(&mut out, token); }
    }
    out.truncate(16);
    out
}

fn signal_in_text(signal: &str, text: &str) -> bool {
    text.to_lowercase().contains(&signal.to_lowercase())
}

pub async fn find_reusable_bricks(
    pool: &SqlitePool,
    query: &str,
    exclude_project_id: Option<&str>,
    limit: i64,
) -> Result<Vec<BrickCandidate>, sqlx::Error> {
    let limit = limit.clamp(1, 20);
    let global = find_similar(pool, query, 20).await.unwrap_or_default();
    let signals = extract_signals(query);

    // Fetch project metadata + requirements/components text for scoring partial matches.
    let projects = sqlx::query_as::<_, (String, String, Option<String>, Option<String>)>(
        "SELECT id, name, description, initial_description FROM pcb_projects ORDER BY updated_at DESC LIMIT 100",
    )
    .fetch_all(pool)
    .await
    .unwrap_or_default();

    let mut out: Vec<BrickCandidate> = Vec::new();

    for (id, name, description, initial_description) in projects {
        if exclude_project_id.map(|x| x == id).unwrap_or(false) { continue; }
        let hay = format!(
            "{}\n{}\n{}",
            name,
            description.clone().unwrap_or_default(),
            initial_description.clone().unwrap_or_default()
        );
        let mut matched: Vec<String> = Vec::new();
        let mut score = 0.0f64;

        if let Some(g) = global.iter().find(|p| p.id == id) {
            score += g.score.max(0.0) * 2.0;
            matched.push("similarité CDC (FTS)".to_string());
        }

        // structured signals
        for sig in &signals {
            if signal_in_text(sig, &hay) {
                score += 1.5;
                matched.push(sig.clone());
            }
        }

        // requirements/categories
        let req_rows = sqlx::query_as::<_, (String, String, String)>(
            "SELECT category, key, value FROM pcb_requirements WHERE project_id = ? LIMIT 200",
        )
        .bind(&id)
        .fetch_all(pool)
        .await
        .unwrap_or_default();
        for (cat, key, value) in &req_rows {
            let t = format!("{} {} {}", cat, key, value).to_lowercase();
            for sig in &signals {
                if t.contains(sig) && !matched.iter().any(|m| m == sig) {
                    score += 1.0;
                    matched.push(sig.clone());
                }
            }
        }

        // components
        let comp_rows = sqlx::query_as::<_, (String, String)>(
            "SELECT reference, name FROM pcb_components WHERE project_id = ? LIMIT 200",
        )
        .bind(&id)
        .fetch_all(pool)
        .await
        .unwrap_or_default();
        for (reference, comp_name) in &comp_rows {
            let t = format!("{} {}", reference, comp_name).to_lowercase();
            for sig in &signals {
                if t.contains(sig) && !matched.iter().any(|m| m == sig) {
                    score += 2.0;
                    matched.push(format!("composant:{}", sig));
                }
            }
        }

        if score <= 0.0 || matched.is_empty() { continue; }

        // heuristic: global when FTS strong and many signals; else reusable part
        let has_fts = matched.iter().any(|m| m == "similarité CDC (FTS)");
        let match_type = if has_fts && matched.len() >= 4 { "similar_global" } else { "reusable_part" };
        matched.sort();
        matched.dedup();
        out.push(BrickCandidate { id, name, description, score, match_type: match_type.to_string(), matched_signals: matched });
    }

    out.sort_by(|a, b| b.score.partial_cmp(&a.score).unwrap_or(std::cmp::Ordering::Equal));
    out.truncate(limit as usize);
    Ok(out)
}

pub async fn save_brick_drafts(
    pool: &SqlitePool,
    project_id: &str,
    drafts: Vec<BrickDraft>,
) -> Result<usize, sqlx::Error> {
    let now = chrono::Utc::now().to_rfc3339();
    let mut count = 0usize;
    for mut d in drafts {
        if d.source_project_id.trim().is_empty() || d.name.trim().is_empty() { continue; }
        if d.id.trim().is_empty() {
            d.id = format!("bd_{}_{}", chrono::Utc::now().timestamp_nanos_opt().unwrap_or_default(), count);
        }
        let status = if d.status.trim().is_empty() { "proposed".to_string() } else { d.status.clone() };
        let signals = d.matched_signals.as_ref().map(|v| serde_json::to_string(v).unwrap_or_else(|_| "[]".to_string()));
        let mapping = d.mapping.as_ref().map(|v| v.to_string());
        let conflicts = d.conflicts.as_ref().map(|v| v.to_string());
        let evidence = d.evidence.as_ref().map(|v| v.to_string());
        sqlx::query(
            "INSERT INTO pcb_brick_drafts (id, project_id, source_project_id, match_type, compartment, name, description, matched_signals, score, status, mapping, conflicts, evidence, created_at, updated_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
             ON CONFLICT(id) DO UPDATE SET
               compartment=excluded.compartment,
               match_type=excluded.match_type,
               name=excluded.name,
               description=excluded.description,
               matched_signals=excluded.matched_signals,
               score=excluded.score,
               status=excluded.status,
               mapping=excluded.mapping,
               conflicts=excluded.conflicts,
               evidence=excluded.evidence,
               updated_at=excluded.updated_at",
        )
        .bind(&d.id)
        .bind(project_id)
        .bind(&d.source_project_id)
        .bind(&d.match_type)
        .bind(&d.compartment)
        .bind(&d.name)
        .bind(&d.description)
        .bind(&signals)
        .bind(d.score)
        .bind(&status)
        .bind(&mapping)
        .bind(&conflicts)
        .bind(&evidence)
        .bind(d.created_at.clone().unwrap_or_else(|| now.clone()))
        .bind(&now)
        .execute(pool)
        .await?;
        count += 1;
    }
    Ok(count)
}

pub async fn list_brick_drafts(pool: &SqlitePool, project_id: &str) -> Result<Vec<BrickDraft>, sqlx::Error> {
    let rows = sqlx::query_as::<_, (String, String, String, Option<String>, String, String, Option<String>, Option<String>, Option<f64>, String, Option<String>, Option<String>, Option<String>, Option<String>, Option<String>)>(
        "SELECT id, project_id, source_project_id, match_type, compartment, name, description, matched_signals, score, status, mapping, conflicts, evidence, created_at, updated_at
         FROM pcb_brick_drafts WHERE project_id = ? ORDER BY updated_at DESC",
    )
    .bind(project_id)
    .fetch_all(pool)
    .await?;

    let out = rows.into_iter().map(|(id, project_id, source_project_id, match_type, compartment, name, description, matched_signals, score, status, mapping, conflicts, evidence, created_at, updated_at)| {
        let parse_json = |s: Option<String>| s.and_then(|v| serde_json::from_str::<serde_json::Value>(&v).ok());
        let parse_vec = |s: Option<String>| s.and_then(|v| serde_json::from_str::<Vec<String>>(&v).ok());
        BrickDraft {
            id, project_id, source_project_id, match_type, compartment, name, description,
            matched_signals: parse_vec(matched_signals), score, status,
            mapping: parse_json(mapping), conflicts: parse_json(conflicts), evidence: parse_json(evidence),
            created_at, updated_at,
        }
    }).collect();
    Ok(out)
}

pub async fn find_similar(
    pool: &SqlitePool,
    query: &str,
    limit: i64,
) -> Result<Vec<SimilarProject>, sqlx::Error> {
    let terms = fts_query(query);
    if terms.is_empty() {
        return Ok(Vec::new());
    }

    let rows = sqlx::query_as::<_, (String, String, Option<String>, f64)>(
        "SELECT f.project_id, p.name, p.description, -bm25(pcb_projects_fts) AS score
         FROM pcb_projects_fts f
         JOIN pcb_projects p ON p.id = f.project_id
         WHERE pcb_projects_fts MATCH ?
         ORDER BY score DESC
         LIMIT ?",
    )
    .bind(&terms)
    .bind(limit)
    .fetch_all(pool)
    .await;

    let rows = match rows {
        Ok(rows) => rows,
        Err(_) => {
            // Repli si l'index est absent ou la requête FTS invalide.
            sqlx::query_as::<_, (String, String, Option<String>, f64)>(
                "SELECT id, name, description, 0.0 AS score FROM pcb_projects
                 WHERE lower(name) LIKE ? OR lower(COALESCE(description, '')) LIKE ?
                 ORDER BY name LIMIT ?",
            )
            .bind(format!("%{}%", query.to_lowercase()))
            .bind(format!("%{}%", query.to_lowercase()))
            .bind(limit)
            .fetch_all(pool)
            .await?
        }
    };

    Ok(rows
        .into_iter()
        .map(|(id, name, description, score)| SimilarProject {
            id,
            name,
            description,
            score,
        })
        .collect())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[tokio::test]
    async fn finds_similar_project_from_local_fts() {
        let dir = std::env::temp_dir().join("partiva-pcb-search-test");
        std::fs::create_dir_all(&dir).unwrap();
        let db_path = dir.join(format!("search-{}.db", std::process::id()));
        let _ = std::fs::remove_file(&db_path);
        let pool = crate::db::connect(&db_path).await.unwrap();

        sqlx::query(
            "INSERT INTO pcb_projects (id, name, description, status, created_at, updated_at)
             VALUES ('p1', 'Commande moteur 24V', 'Variateur pour convoyeur', 'draft', '2026-12-02T00:00:00Z', '2026-12-02T00:00:00Z')",
        )
        .execute(&pool)
        .await
        .unwrap();
        crate::sync::rebuild_pcb_projects_fts(&pool).await.unwrap();

        let found = find_similar(&pool, "commande moteur", 5).await.unwrap();
        assert_eq!(found.len(), 1);
        assert_eq!(found[0].id, "p1");
        assert!(found[0].score > 0.0);

        pool.close().await;
        let _ = std::fs::remove_file(&db_path);
    }

    #[tokio::test]
    async fn upsert_project_index_makes_project_searchable() {
        let dir = std::env::temp_dir().join("partiva-pcb-search-test");
        std::fs::create_dir_all(&dir).unwrap();
        let db_path = dir.join(format!("upsert-{}.db", std::process::id()));
        let _ = std::fs::remove_file(&db_path);
        let pool = crate::db::connect(&db_path).await.unwrap();

        let id = upsert_project_index(
            &pool,
            ProjectIndexInput {
                id: "p2".to_string(),
                name: "Alimentation 5V USB".to_string(),
                description: Some("Carte alim 5V pour capteur".to_string()),
                initial_description: Some("Alim 5V USB".to_string()),
                status: Some("draft".to_string()),
                created_at: None,
                updated_at: None,
            },
        )
        .await
        .unwrap();
        assert_eq!(id, "p2");

        let found = find_similar(&pool, "alimentation 5V USB", 5).await.unwrap();
        assert!(found.iter().any(|p| p.id == "p2"));

        pool.close().await;
        let _ = std::fs::remove_file(&db_path);
    }
}
