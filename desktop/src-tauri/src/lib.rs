use sqlx::SqlitePool;
use std::sync::Mutex;
use tauri::{Manager, RunEvent};
use tauri_plugin_shell::process::{CommandChild, CommandEvent};
use tauri_plugin_shell::ShellExt;

pub mod auth;
pub mod components;
pub mod config;
pub mod db;
pub mod logging;
pub mod pcb_search;
pub mod requests;
pub mod sync;

pub struct AppState {
  pool: SqlitePool,
  http: reqwest::Client,
}

/// B5 (V8-D-14) — port du sidecar : fixe (3210), repli 3211→3220 si occupé.
fn pick_sidecar_port() -> u16 {
  for port in 3210u16..=3220 {
    if std::net::TcpListener::bind(("127.0.0.1", port)).is_ok() {
      return port;
    }
  }
  3210
}

/// C2 (V8-D-14, 2026-11-17) — `resource_dir()` renvoie un chemin verbatim
/// (`\\?\F:\…`) que Node résout mal (`EISDIR: lstat 'F:'`). On retire le préfixe.
fn strip_verbatim_prefix(path: &std::path::Path) -> std::path::PathBuf {
  let raw = path.to_string_lossy();
  match raw.strip_prefix("\\\\?\\") {
    Some(rest) => std::path::PathBuf::from(rest),
    None => path.to_path_buf(),
  }
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
  let app = tauri::Builder::default()
    .plugin(logging::build_logger())
    .plugin(tauri_plugin_shell::init())
    .setup(|app| {
      // P2.2-b3 — le logger structuré est enregistré au niveau du Builder
      // (`logging::build_logger()`), aucune seconde registration ici.
      // BDD locale SQLite initialisée au démarrage
      let pool = tauri::async_runtime::block_on(db::init_local_db())
        .expect("[PartIVA Desktop] Échec init BDD locale");
      app.manage(AppState {
        pool: pool.clone(),
        http: reqwest::Client::new(),
      });
      app.manage(pool);

      // Mode développement (`tauri dev`) : le serveur Next.js est lancé par
      // `beforeDevCommand` (desktop/scripts/dev-server.cjs) sur le port 3100.
      // Aucun sidecar n'est démarré : la webview navigue directement vers le
      // serveur de développement (rechargement à chaud, pas de build standalone).
      if tauri::is_dev() {
        let app_handle = app.handle().clone();
        tauri::async_runtime::spawn(async move {
          if let Some(splash) = app_handle.get_webview_window("splash") {
            let _ = splash.close();
          }
          if let Some(main) = app_handle.get_webview_window("main") {
            if let Ok(url) = tauri::Url::parse("http://localhost:3100/") {
              let _ = main.navigate(url);
            }
            let _ = main.show();
            let _ = main.maximize();
            let _ = main.set_focus();
          }
        });
        log::info!(
          target: "dev",
          "mode développement : sidecar désactivé, webview → http://localhost:3100/"
        );
        return Ok(());
      }

      // B3 (V8-D-14) — spawn du sidecar Node (API plugin shell, Tauri 2).
      // T3.6 (V8-D-14) — résolution du dossier serveur via `current_exe()`
      // (fonctionne en mode installé MSI/NSIS, pas seulement depuis target/release/).
      let exe_dir = std::env::current_exe()?.parent().unwrap().to_path_buf();
      let server_dir = strip_verbatim_prefix(&exe_dir.join("resources").join("server"));
      // Repli si les resources ne sont pas placées dans un sous-dossier `resources/`.
      let server_dir = if server_dir.exists() {
        server_dir
      } else {
        strip_verbatim_prefix(&exe_dir.join("server"))
      };
      log::info!(target: "sidecar", "server_dir={}", server_dir.display());
      let sidecar_port = pick_sidecar_port();
      // T4.0 (V8-D-14) — config DB (env → db.toml). Aucune URL → pas d'injection
      // DATABASE_URL (Better Auth/Prisma est Postgres-only ; le catalogue reste SQLite via Rust).
      let db_cfg = config::resolve_db_config_full();
      let needs_setup = db_cfg.is_none();
      // T4.1 (V8-D-14) — diagnostic : DATABASE_URL injectée ou non (sans secret).
      match &db_cfg {
        Some(cfg) => log::info!(
          target: "config",
          "db_cfg=Some source={} url_len={} → DATABASE_URL injectée",
          cfg.source,
          cfg.database_url.len()
        ),
        None => log::warn!(
          target: "config",
          "db_cfg=None → DATABASE_URL NON injectée (écran de configuration)"
        ),
      }
      log::info!(target: "config", "needs_setup={}", needs_setup);
      match app.shell().sidecar("node") {
        Ok(cmd) => {
          let cmd = cmd
            .args([server_dir.join("server.js").to_string_lossy().to_string()])
            .current_dir(&server_dir)
            .env("PORT", sidecar_port.to_string())
            .env("HOSTNAME", "127.0.0.1")
            .env("BETTER_AUTH_URL", format!("http://127.0.0.1:{}", sidecar_port))
            .env("PARTIVA_DESKTOP", "1")
            .kill_on_drop(true);
          // DATABASE_URL injectée UNIQUEMENT si une URL Postgres est configurée
          // (sinon le sidecar démarre sans DB → écran de configuration).
          let cmd = match &db_cfg {
            Some(cfg) => cmd.env("DATABASE_URL", cfg.database_url.clone()),
            None => cmd,
          };
          // Secret stable dans tous les cas (évite le secret par défaut de Better Auth).
          let cmd = match db_cfg.as_ref().and_then(|c| c.better_auth_secret.clone()) {
            Some(secret) => cmd.env("BETTER_AUTH_SECRET", secret),
            None => cmd.env("BETTER_AUTH_SECRET", "partiva-desktop-local-secret-32-chars-min"),
          };
          // Clés LLM optionnelles (env ou db.toml) — nécessaires aux fonctions PCB/IA.
          let cmd = if let Some(cfg) = &db_cfg {
            let mut c = cmd;
            for (k, v) in &cfg.extra_env {
              c = c.env(k, v);
            }
            c
          } else {
            cmd
          };
          // T3.8 (V8-D-14) — trace du port injecté avant spawn.
          log::info!(target: "sidecar", "spawn: PORT={} HOSTNAME=127.0.0.1", sidecar_port);
          match cmd.spawn() {
            Ok((mut rx, child)) => {
              log::info!(target: "sidecar", "démarré port={}", sidecar_port);
              app.manage(Mutex::new(Some(child)));
              tauri::async_runtime::spawn(async move {
                while let Some(event) = rx.recv().await {
                  match event {
                    CommandEvent::Stdout(bytes) => {
                      let line = String::from_utf8_lossy(&bytes);
                      log::info!(target: "sidecar:node", "{}", line.trim());
                    }
                    CommandEvent::Stderr(bytes) => {
                      let line = String::from_utf8_lossy(&bytes);
                      log::warn!(target: "sidecar:node", "{}", line.trim());
                    }
                    CommandEvent::Error(err) => log::error!(target: "sidecar", "error={}", err),
                    CommandEvent::Terminated(payload) => {
                      log::info!(target: "sidecar", "terminé code={:?}", payload.code)
                    }
                    _ => {}
                  }
                }
              });
            }
            Err(err) => log::error!("[SIDECAR] échec du spawn : {err}"),
          }
        }
        Err(err) => log::error!("[SIDECAR] sidecar introuvable : {err}"),
      }

      // B3 (V8-D-14) — afficher la fenêtre principale APRÈS readiness du sidecar
      // (30 s max, healthcheck HTTP /api/health toutes les 150 ms). Échec → écran d'erreur.
      let app_handle = app.handle().clone();
      tauri::async_runtime::spawn(async move {
        let start = std::time::Instant::now();
        let deadline = start + std::time::Duration::from_secs(30);
        let health_url = format!("http://127.0.0.1:{}/api/health", sidecar_port);
        let client = reqwest::Client::builder()
          .timeout(std::time::Duration::from_millis(800))
          .build()
          .unwrap_or_else(|_| reqwest::Client::new());
        let mut ready = false;
        while std::time::Instant::now() < deadline {
          // T3.8 (V8-D-14) — healthcheck HTTP réel (et non simple ouverture TCP) :
          // le port peut être ouvert avant que Next.js ne soit prêt à répondre.
          if let Ok(resp) = client.get(&health_url).send().await {
            if resp.status().is_success() {
              ready = true;
              break;
            }
          }
          tokio::time::sleep(std::time::Duration::from_millis(150)).await;
        }

        if let Some(splash) = app_handle.get_webview_window("splash") {
          let _ = splash.close();
        }
        if let Some(main) = app_handle.get_webview_window("main") {
          let _ = main.show();
          let _ = main.maximize();
          let _ = main.set_focus();
          if ready {
            log::info!(target: "sidecar", "readiness OK elapsed_ms={}", start.elapsed().as_millis());
            if needs_setup {
              log::warn!(target: "config", "aucune config DB explicite — écran de configuration");
              let _ = main.eval(config::CONFIG_SCREEN_HTML);
            } else {
              // T3.8 (V8-D-14) — navigation du webview vers le sidecar (critère D3).
              // Sans cela, la fenêtre reste sur la page statique `index.html`
              // (« Démarrage du serveur local… ») qui bascule au bout de 30 s sur
              // « Le serveur local n'a pas répondu ». Le port 3210 répond bien (200).
              let url = format!("http://127.0.0.1:{}/", sidecar_port);
              let _ = main.eval(&format!("window.location.href = '{}';", url));
              log::info!(target: "sidecar", "navigation webview vers {}", url);
            }
          } else {
            log::warn!(target: "sidecar", "readiness timeout timeout_s=30 (écran d'erreur affiché)");
            let _ = main.eval(
              r#"document.body.innerHTML = '<div style="display:flex;height:100vh;align-items:center;justify-content:center;font-family:system-ui;background:#0f172a;color:#f8fafc;text-align:center"><div><h1 style="font-size:1.1rem;margin:0 0 8px">PartIVA Desktop</h1><p style="font-size:.85rem;opacity:.8;margin:0">Le serveur local n&rsquo;a pas r&eacute;pondu dans le d&eacute;lai imparti (30 s).</p><p style="font-size:.75rem;opacity:.6;margin:8px 0 0">Fermez puis relancez l&rsquo;application.</p></div></div>';"#,
            );
          }
        }
      });

      Ok(())
    })
    .invoke_handler(tauri::generate_handler![
      sync_now,
      login,
      save_token,
      load_token,
      logout,
      get_dashboard,
      get_audit_logs,
      get_demandes_file,
      search_components,
      find_similar_projects,
      upsert_pcb_project_index,
      find_reusable_bricks,
      save_brick_drafts,
      list_brick_drafts,
      read_rag_tree,
      read_vector_tree
    ])
    .build(tauri::generate_context!())
    .expect("error while building tauri application");

  app.run(|app_handle, event| {
    if let RunEvent::Exit = event {
      if let Some(state) = app_handle.try_state::<Mutex<Option<CommandChild>>>() {
        if let Ok(mut guard) = state.lock() {
          if let Some(child) = guard.take() {
            let _ = child.kill();
          }
        }
      }
    }
  });
}

/// E8P-S05/S06 — synchronisation manuelle et au démarrage (D-E8P-S01-3 = A).
/// Token : keyring (login interactif, D-E8P-S06-2) puis repli PARTIVA_SYNC_TOKEN (dev).
/// Jamais logué (Sécurité #7).
#[tauri::command]
async fn sync_now(state: tauri::State<'_, AppState>) -> Result<sync::SyncSummary, String> {
  let token = auth::resolve_token().map_err(|e| e.to_string())?;
  sync::sync_all(&state.pool, &state.http, &token, sync::SYNC_BASE_URL)
    .await
    .map_err(|e| e.to_string())
}

/// E8P-S06 — login interactif : appel BetterAuth (production) + stockage keyring.
/// T4.0 (V8-D-14) — plus de repli local : l'auth est réelle (Better Auth/Postgres).
/// NB : en mode sidecar, l'UI passe par `fetch('/api/auth/sign-in/email')` (cookie
/// navigateur) ; cette commande Rust reste disponible (sync keyring).
#[tauri::command]
async fn login(
  state: tauri::State<'_, AppState>,
  email: String,
  password: String,
) -> Result<(), String> {
  auth::login(&state.http, &email, &password, auth::AUTH_BASE_URL).await
}

#[tauri::command]
fn save_token(token: String) -> Result<(), String> {
  auth::save_token(&token)
}

#[tauri::command]
fn load_token() -> Result<Option<String>, String> {
  auth::load_token()
}

#[tauri::command]
fn logout() -> Result<(), String> {
  auth::logout()
}

#[tauri::command]
async fn get_dashboard() -> Result<serde_json::Value, String> {
  Ok(serde_json::json!({ "requests": [] }))
}

#[tauri::command]
async fn get_audit_logs() -> Result<Vec<serde_json::Value>, String> {
  Ok(vec![])
}

#[tauri::command]
async fn get_demandes_file(
    state: tauri::State<'_, AppState>,
) -> Result<serde_json::Value, String> {
    requests::get_demandes_file(&state.pool)
        .await
        .map_err(|e| format!("DB error: {}", e))
}

/// A7.1-c — recherche de composants (FTS5 BM25, repli LIKE).
#[tauri::command]
async fn search_components(
  state: tauri::State<'_, AppState>,
  query: String,
  limit: Option<i64>,
) -> Result<Vec<components::ComponentRow>, String> {
  let limit = limit.unwrap_or(20).clamp(1, 100);
  components::search_components(&state.pool, &query, limit)
    .await
    .map_err(|e| e.to_string())
}

/// S3 — projets PCB similaires (FTS5 local, à partir du CDC compilé).
#[tauri::command]
async fn find_similar_projects(
  state: tauri::State<'_, AppState>,
  query: String,
  limit: Option<i64>,
) -> Result<Vec<pcb_search::SimilarProject>, String> {
  let limit = limit.unwrap_or(5).clamp(1, 20);
  pcb_search::find_similar(&state.pool, &query, limit)
    .await
    .map_err(|e| e.to_string())
}

/// S3.0 — indexe/met à jour un projet PCB local + reconstruit FTS (non bloquant côté UI).
#[tauri::command]
async fn upsert_pcb_project_index(
  state: tauri::State<'_, AppState>,
  project: pcb_search::ProjectIndexInput,
) -> Result<serde_json::Value, String> {
  pcb_search::upsert_project_index(&state.pool, project)
    .await
    .map(|id| serde_json::json!({ "ok": true, "projectId": id }))
    .map_err(|e| e.to_string())
}

/// S3.2 — recherche candidats (similaires globaux / briques réutilisables) en local.
#[tauri::command]
async fn find_reusable_bricks(
  state: tauri::State<'_, AppState>,
  query: String,
  exclude_project_id: Option<String>,
  limit: Option<i64>,
) -> Result<Vec<pcb_search::BrickCandidate>, String> {
  let limit = limit.unwrap_or(10).clamp(1, 20);
  pcb_search::find_reusable_bricks(&state.pool, &query, exclude_project_id.as_deref(), limit)
    .await
    .map_err(|e| e.to_string())
}

/// S3.1 — sauvegarde des brouillons de briques (local).
#[tauri::command]
async fn save_brick_drafts(
  state: tauri::State<'_, AppState>,
  project_id: String,
  drafts: Vec<pcb_search::BrickDraft>,
) -> Result<serde_json::Value, String> {
  pcb_search::save_brick_drafts(&state.pool, &project_id, drafts)
    .await
    .map(|count| serde_json::json!({ "ok": true, "count": count }))
    .map_err(|e| e.to_string())
}

/// S3.1 — liste des brouillons de briques (local).
#[tauri::command]
async fn list_brick_drafts(
  state: tauri::State<'_, AppState>,
  project_id: String,
) -> Result<Vec<pcb_search::BrickDraft>, String> {
  pcb_search::list_brick_drafts(&state.pool, &project_id)
    .await
    .map_err(|e| e.to_string())
}

/// BDD page — lit l'arborescence rag_data/ et la retourne en JSON.
#[tauri::command]
fn read_rag_tree() -> Result<serde_json::Value, String> {
  let base = std::env::current_dir()
    .map_err(|e| e.to_string())?
    .join("rag_data");
  let tree = build_rag_tree(&base, &base)?;
  Ok(serde_json::json!({ "success": true, "tree": tree }))
}

fn build_rag_tree(base: &std::path::Path, dir: &std::path::Path) -> Result<Vec<serde_json::Value>, String> {
  let mut entries = Vec::new();
  if !dir.exists() {
    return Ok(entries);
  }
  let mut items: Vec<_> = std::fs::read_dir(dir)
    .map_err(|e| e.to_string())?
    .filter_map(|e| e.ok())
    .collect();
  items.sort_by_key(|e| e.file_name());
  for item in items {
    let path = item.path();
    let name = item.file_name().to_string_lossy().to_string();
    let rel = path.strip_prefix(base).unwrap_or(&path).to_string_lossy().replace('\\', "/");
    if path.is_dir() {
      let children = build_rag_tree(base, &path)?;
      entries.push(serde_json::json!({
        "name": name, "type": "folder", "path": rel, "children": children
      }));
    } else {
      entries.push(serde_json::json!({
        "name": name, "type": "file", "path": rel
      }));
    }
  }
  Ok(entries)
}

/// BDD page — lit l'arborescence vector/ et la retourne en JSON.
#[tauri::command]
fn read_vector_tree() -> Result<serde_json::Value, String> {
  let base = std::env::current_dir()
    .map_err(|e| e.to_string())?
    .join("vector");
  let tree = build_rag_tree(&base, &base)?;
  Ok(serde_json::json!({ "success": true, "tree": tree }))
}