// Phase S3 — recherche de projets PCB similaires dans la BDD locale (FTS5).
// Le score BM25 est rendu positif (plus grand = plus pertinent).
use serde::Serialize;
use sqlx::SqlitePool;

#[derive(Debug, Serialize)]
pub struct SimilarProject {
    pub id: String,
    pub name: String,
    pub description: Option<String>,
    pub score: f64,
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
}
