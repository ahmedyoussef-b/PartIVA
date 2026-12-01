// Test d'intégration sync bout-en-bout : wiremock simule /api/desktop/sync/*,
// SQLite temporaire via tempfile. Refonte PCB-only : seules `request` et
// `components` sont synchronisées.

use app_lib::sync;
use reqwest::Client;
use std::path::Path;

const MANIFEST: &str = r#"{
  "version": 1,
  "sync_direction": "web_to_local",
  "tables": [
    {"name": "request", "model": "Request", "incremental": true, "pageSize": 500},
    {"name": "components", "model": "ComponentCatalog", "incremental": true, "pageSize": 500}
  ]
}"#;

const REQUESTS_PAGE: &str = r#"{
  "table": "request",
  "count": 1,
  "since": null,
  "skip": 0,
  "data": [
    {"id": "r1", "clientId": "u1", "machineRef": null,
     "partDescription": "Carte de commande moteur", "partFunction": "PWM",
     "suspectedMaterial": "FR4", "quantity": 2, "urgency": "MEDIUM", "status": "PENDING",
     "photos": [], "createdAt": "2026-01-01T00:00:00.000Z", "updatedAt": "2026-01-02T00:00:00.000Z"}
  ]
}"#;

const COMPONENTS_PAGE: &str = r#"{
  "table": "components",
  "count": 1,
  "since": null,
  "skip": 0,
  "data": [
    {"id": "c1", "name": "STM32G031", "category": "ic", "symbol": "Symbol(IC)",
     "footprint": "QFN-8", "model3d": null, "supplier": "ST", "supplierRef": "STM32G031K8T6",
     "createdAt": "2026-01-01T00:00:00.000Z", "updatedAt": "2026-01-02T00:00:00.000Z",
     "prices": [{"price": 1.25, "currency": "EUR"}]}
  ]
}"#;

async fn seed_pool(dir: &Path) -> sqlx::SqlitePool {
    let db_path = dir.join("sync-integration.db");
    app_lib::db::connect(&db_path).await.unwrap()
}

#[tokio::test]
async fn sync_all_upserts_from_mock_and_tracks_metadata() {
    use wiremock::matchers::{method, path, query_param};
    use wiremock::{Mock, MockServer, ResponseTemplate};

    let server = MockServer::start().await;
    let base = server.uri();

    Mock::given(method("GET"))
        .and(path("/manifest"))
        .respond_with(ResponseTemplate::new(200).set_body_raw(MANIFEST, "application/json"))
        .mount(&server)
        .await;
    Mock::given(method("GET"))
        .and(path("/pull"))
        .and(query_param("table", "request"))
        .respond_with(ResponseTemplate::new(200).set_body_raw(REQUESTS_PAGE, "application/json"))
        .mount(&server)
        .await;
    Mock::given(method("GET"))
        .and(path("/pull"))
        .and(query_param("table", "components"))
        .respond_with(ResponseTemplate::new(200).set_body_raw(COMPONENTS_PAGE, "application/json"))
        .mount(&server)
        .await;

    let dir = tempfile::tempdir().unwrap();
    let pool = seed_pool(dir.path()).await;

    let http = Client::new();
    let summary = sync::sync_all(&pool, &http, "tok", &base).await.unwrap();
    assert_eq!(summary.tables_synced, 2);
    assert_eq!(summary.rows_total, 2, "1 request + 1 composant");

    let request_count: (i64,) = sqlx::query_as("SELECT COUNT(*) FROM request")
        .fetch_one(&pool)
        .await
        .unwrap();
    assert_eq!(request_count.0, 1);
    let description: (String,) =
        sqlx::query_as("SELECT part_description FROM request WHERE id = 'r1'")
            .fetch_one(&pool)
            .await
            .unwrap();
    assert_eq!(description.0, "Carte de commande moteur");

    let mpn: (String,) = sqlx::query_as("SELECT mpn FROM components WHERE id = 'c1'")
        .fetch_one(&pool)
        .await
        .unwrap();
    assert_eq!(mpn.0, "STM32G031K8T6");

    let since: (Option<String>,) =
        sqlx::query_as("SELECT last_sync_since FROM sync_metadata WHERE table_name = 'request'")
            .fetch_one(&pool)
            .await
            .unwrap();
    assert_eq!(since.0.as_deref(), Some("2026-01-02T00:00:00.000Z"));

    // second passage : idempotence (upsert par id) + curseur `since` transmis au mock
    sync::sync_all(&pool, &http, "tok", &base).await.unwrap();
    let request_again: (i64,) = sqlx::query_as("SELECT COUNT(*) FROM request")
        .fetch_one(&pool)
        .await
        .unwrap();
    assert_eq!(request_again.0, 1, "upsert idempotent — pas de duplication");

    let pulls_with_since = server
        .received_requests()
        .await
        .unwrap()
        .iter()
        .filter(|r| {
            r.url.as_str().contains("table=request") && r.url.as_str().contains("since=")
        })
        .count();
    assert!(pulls_with_since > 0, "le second pull doit envoyer since");
}
