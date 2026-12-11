// C:/Users/lamng/claude-agent-office/src/server.rs
// Rust / src/server.rs / rustc 1.98+ / 64-bit / cross-platform
// Loopback HTTP + SSE server, Studio Console security guards, API routes, and static asset serving.

use crate::cli_runner::CliRunner;
use crate::state::{OfficeHub, SseMessage};
use crate::terminal::TerminalManager;
use crate::usage_tracker::UsageTracker;
use crate::util::{constant_time_eq, random_hex, resolve_app_dir, server_port};
use crate::watcher::ClaudeWatcher;
use crate::watcher_agy::AgyWatcher;
use axum::body::Body;
use axum::extract::{DefaultBodyLimit, Query, State};
use axum::http::header::{CACHE_CONTROL, CONTENT_TYPE, COOKIE, HOST, ORIGIN, SET_COOKIE};
use axum::http::{HeaderMap, HeaderName, HeaderValue, StatusCode, Uri};
use axum::response::sse::{Event, KeepAlive, Sse};
use axum::response::{IntoResponse, Response};
use axum::routing::{get, post};
use axum::{Json, Router};
use futures_util::stream::{self, Stream};
use serde::Deserialize;
use serde_json::{json, Value};
use std::collections::HashSet;
use std::convert::Infallible;
use std::net::SocketAddr;
use std::path::{Component, Path, PathBuf};
use std::pin::Pin;
use std::sync::Arc;
use std::task::{Context, Poll};
use std::time::Duration;
use tokio::net::TcpListener;
use tokio::sync::{broadcast, mpsc};

const TERM_COOKIE_NAME: &str = "agent_office_term";

struct AppState {
    hub: Arc<OfficeHub>,
    usage: Arc<UsageTracker>,
    term: Arc<TerminalManager>,
    cli: Arc<CliRunner>,
    public_dir: PathBuf,
    term_token: String,
    allowed_hosts: HashSet<String>,
    allowed_origins: HashSet<String>,
}

pub async fn run_server() -> Result<(), Box<dyn std::error::Error>> {
    let port = server_port();
    let app_dir = resolve_app_dir();
    let public_dir = app_dir.join("public");
    let data_dir = app_dir.join("data");

    let hub = OfficeHub::new(data_dir);
    let usage = UsageTracker::new();
    let term = TerminalManager::new();
    let cli = CliRunner::new();

    // Start background watchers, usage tracker, and lifecycle sweeper
    ClaudeWatcher::spawn(Arc::clone(&hub));
    AgyWatcher::spawn(Arc::clone(&hub));
    hub.attach_usage_tracker(Arc::clone(&usage));
    usage.spawn(Arc::clone(&hub));

    let hub_sweep = Arc::clone(&hub);
    tokio::spawn(async move {
        let mut ticker = tokio::time::interval(Duration::from_millis(2500));
        ticker.tick().await;
        loop {
            ticker.tick().await;
            hub_sweep.sweep_lifecycle();
        }
    });

    let mut allowed_hosts = HashSet::new();
    allowed_hosts.insert(format!("127.0.0.1:{port}"));
    allowed_hosts.insert(format!("localhost:{port}"));

    let mut allowed_origins = HashSet::new();
    allowed_origins.insert(format!("http://127.0.0.1:{port}"));
    allowed_origins.insert(format!("http://localhost:{port}"));

    let state = Arc::new(AppState {
        hub,
        usage,
        term: Arc::clone(&term),
        cli: Arc::clone(&cli),
        public_dir,
        term_token: random_hex(32),
        allowed_hosts,
        allowed_origins,
    });

    let router = Router::new()
        .route("/api/state", get(get_state))
        .route("/api/usage", get(get_usage))
        .route("/api/events", get(get_events))
        .route("/api/aquarium", get(get_aquarium))
        .route("/api/aquarium/save", post(post_aquarium_save))
        .route("/api/hook", post(post_hook))
        .route("/api/worldline", post(post_worldline))
        .route("/api/demo/toggle", post(post_demo_toggle))
        .route("/api/demo/spawn", post(post_demo_spawn))
        .route("/api/clear-demo", post(post_clear_demo))
        .route("/api/term/session", post(post_term_session))
        .route("/api/term/stream", get(get_term_stream))
        .route("/api/term/input", post(post_term_input))
        .route("/api/term/clear", post(post_term_clear))
        .route("/api/term/restart", post(post_term_restart))
        .route("/api/cli/stream", get(get_cli_stream))
        .route("/api/cli/send", post(post_cli_send))
        .route("/api/cli/stop", post(post_cli_stop))
        .route("/api/cli/reset", post(post_cli_reset))
        .route("/api/cli/cwd", post(post_cli_cwd))
        .fallback(get(serve_static))
        .layer(DefaultBodyLimit::max(512 * 1024))
        .with_state(state);

    let addr = SocketAddr::from(([127, 0, 0, 1], port));
    let listener = TcpListener::bind(addr).await?;

    println!("\n  [Agent Virtual Office (Rust)] running at http://127.0.0.1:{port}");
    println!("  Watching Claude Code + Antigravity (CLI/App/IDE) + OpenCode sessions + hooks...\n");

    let term_shutdown = Arc::clone(&term);
    let cli_shutdown = Arc::clone(&cli);

    axum::serve(listener, router)
        .with_graceful_shutdown(async move {
            let _ = tokio::signal::ctrl_c().await;
            term_shutdown.close_all();
            cli_shutdown.stop_all();
        })
        .await?;

    term.close_all();
    cli.stop_all();
    Ok(())
}

fn with_security_headers(mut resp: Response, same_origin_frame: bool) -> Response {
    let h = resp.headers_mut();
    h.insert(
        HeaderName::from_static("x-content-type-options"),
        HeaderValue::from_static("nosniff"),
    );
    h.insert(
        HeaderName::from_static("x-frame-options"),
        HeaderValue::from_static(if same_origin_frame { "SAMEORIGIN" } else { "DENY" }),
    );
    h.insert(
        HeaderName::from_static("referrer-policy"),
        HeaderValue::from_static("no-referrer"),
    );
    resp
}

fn json_response(status: StatusCode, body: Value, no_store: bool, sec: bool) -> Response {
    let mut resp = (status, Json(body)).into_response();
    if no_store {
        resp.headers_mut()
            .insert(CACHE_CONTROL, HeaderValue::from_static("no-store"));
    }
    if sec {
        resp = with_security_headers(resp, false);
    }
    resp
}

fn parse_cookie<'a>(headers: &'a HeaderMap, name: &str) -> &'a str {
    let Some(raw) = headers.get(COOKIE).and_then(|v| v.to_str().ok()) else {
        return "";
    };
    for part in raw.split(';') {
        if let Some((k, v)) = part.split_once('=') {
            if k.trim() == name {
                return v.trim();
            }
        }
    }
    ""
}

fn is_authorized_terminal_request(state: &AppState, headers: &HeaderMap, require_origin: bool) -> bool {
    let host = headers
        .get(HOST)
        .and_then(|v| v.to_str().ok())
        .unwrap_or("")
        .to_ascii_lowercase();
    if !state.allowed_hosts.contains(&host) {
        return false;
    }

    let provided = parse_cookie(headers, TERM_COOKIE_NAME);
    if !constant_time_eq(provided.as_bytes(), state.term_token.as_bytes()) {
        return false;
    }

    if require_origin {
        let origin = headers
            .get(ORIGIN)
            .and_then(|v| v.to_str().ok())
            .unwrap_or("")
            .to_ascii_lowercase();
        if !state.allowed_origins.contains(&origin) {
            return false;
        }
        let xrw = headers
            .get("x-requested-with")
            .and_then(|v| v.to_str().ok())
            .unwrap_or("");
        if xrw != "AgentOfficeTerminal" {
            return false;
        }
    }
    true
}

fn forbidden_json() -> Response {
    json_response(
        StatusCode::FORBIDDEN,
        json!({ "ok": false, "error": "Forbidden" }),
        true,
        true,
    )
}

async fn get_state(State(state): State<Arc<AppState>>) -> Response {
    json_response(StatusCode::OK, json!(state.hub.get_snapshot()), true, false)
}

async fn get_usage(State(state): State<Arc<AppState>>) -> Response {
    json_response(StatusCode::OK, json!(state.usage.get_snapshot()), true, true)
}

struct ConnectedClientStream {
    hub: Arc<OfficeHub>,
    inner: Pin<Box<dyn Stream<Item = Result<Event, Infallible>> + Send>>,
}

impl Stream for ConnectedClientStream {
    type Item = Result<Event, Infallible>;

    fn poll_next(mut self: Pin<&mut Self>, cx: &mut Context<'_>) -> Poll<Option<Self::Item>> {
        self.inner.as_mut().poll_next(cx)
    }
}

impl Drop for ConnectedClientStream {
    fn drop(&mut self) {
        self.hub.client_disconnected();
    }
}

async fn get_events(State(state): State<Arc<AppState>>) -> impl IntoResponse {
    state.hub.client_connected();
    let rx = state.hub.subscribe_sse();

    let init_state = serde_json::to_string(&state.hub.get_snapshot()).unwrap_or_else(|_| "{}".to_string());
    let init_aquarium = serde_json::to_string(&state.hub.get_aquarium()).unwrap_or_else(|_| "{}".to_string());
    let init_usage = serde_json::to_string(&state.usage.get_snapshot()).unwrap_or_else(|_| "{}".to_string());

    let initial = stream::iter(vec![
        Ok::<Event, Infallible>(Event::default().event("state").data(init_state)),
        Ok(Event::default().event("aquarium").data(init_aquarium)),
        Ok(Event::default().event("usage").data(init_usage)),
    ]);

    let live = stream::unfold(rx, |mut rx| async move {
        loop {
            match rx.recv().await {
                Ok(msg) => {
                    let ev = Event::default().event(msg.event).data(msg.data);
                    return Some((Ok::<Event, Infallible>(ev), rx));
                }
                Err(broadcast::error::RecvError::Lagged(_)) => continue,
                Err(broadcast::error::RecvError::Closed) => return None,
            }
        }
    });

    let combined = futures_util::StreamExt::chain(initial, live);
    let guarded = ConnectedClientStream {
        hub: Arc::clone(&state.hub),
        inner: Box::pin(combined),
    };

    Sse::new(guarded).keep_alive(KeepAlive::new().interval(Duration::from_secs(15)).text("ping"))
}

async fn get_aquarium(State(state): State<Arc<AppState>>) -> Response {
    json_response(StatusCode::OK, json!(state.hub.get_aquarium()), true, false)
}

async fn post_aquarium_save(State(state): State<Arc<AppState>>, body: String) -> Response {
    let parsed: Value = serde_json::from_str(&body).unwrap_or_else(|_| json!({}));
    let saved = state.hub.save_aquarium(&parsed);
    json_response(StatusCode::OK, json!({ "ok": true, "state": saved }), false, false)
}

async fn post_hook(State(state): State<Arc<AppState>>, body: String) -> Response {
    let parsed: Value = serde_json::from_str(&body).unwrap_or_else(|_| json!({}));
    state.hub.handle_hook_payload(parsed);
    json_response(StatusCode::OK, json!({ "ok": true }), false, false)
}

async fn post_worldline(State(state): State<Arc<AppState>>, body: String) -> Response {
    let parsed: Value = serde_json::from_str(&body).unwrap_or_else(|_| json!({}));
    let target = parsed
        .get("worldline")
        .and_then(|v| v.as_str())
        .unwrap_or("toggle");
    let manual = parsed
        .get("manual")
        .and_then(|v| v.as_bool())
        .unwrap_or(true);
    let reason = parsed
        .get("reason")
        .and_then(|v| v.as_str())
        .unwrap_or("");
    let snap = state.hub.set_worldline(target, manual, reason);
    json_response(
        StatusCode::OK,
        json!({ "ok": true, "worldline": snap.worldline, "divergence": snap.divergence }),
        false,
        false,
    )
}

async fn post_demo_toggle(State(state): State<Arc<AppState>>) -> Response {
    let demo_running = state.hub.toggle_demo();
    json_response(StatusCode::OK, json!({ "demoRunning": demo_running }), false, false)
}

async fn post_demo_spawn(State(state): State<Arc<AppState>>) -> Response {
    let agent = state.hub.spawn_extra_demo_agent();
    json_response(StatusCode::OK, json!({ "ok": true, "agent": agent }), false, false)
}

async fn post_clear_demo(State(state): State<Arc<AppState>>) -> Response {
    state.hub.stop_demo(true);
    json_response(StatusCode::OK, json!({ "ok": true }), false, true)
}

async fn post_term_session(State(state): State<Arc<AppState>>, headers: HeaderMap, body: String) -> Response {
    if !is_authorized_terminal_request(&state, &headers, true) {
        return forbidden_json();
    }
    let parsed: Value = serde_json::from_str(&body).unwrap_or_else(|_| json!({}));
    let cwd = parsed.get("cwd").and_then(|v| v.as_str());
    let session = state.term.get_or_create_default(cwd);
    json_response(
        StatusCode::OK,
        json!({ "ok": true, "id": session.id, "cwd": session.cwd, "alive": session.alive }),
        true,
        true,
    )
}

#[derive(Deserialize)]
struct TermStreamQuery {
    id: Option<String>,
}

fn mpsc_to_sse(rx: mpsc::UnboundedReceiver<SseMessage>) -> Response {
    let stream = stream::unfold(rx, |mut rx| async move {
        let msg = rx.recv().await?;
        let ev = Event::default().event(msg.event).data(msg.data);
        Some((Ok::<Event, Infallible>(ev), rx))
    });
    let mut resp = Sse::new(stream)
        .keep_alive(KeepAlive::new().interval(Duration::from_secs(20)).text("ping"))
        .into_response();
    resp.headers_mut()
        .insert(CACHE_CONTROL, HeaderValue::from_static("no-cache, no-store"));
    with_security_headers(resp, false)
}

async fn get_term_stream(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
    Query(query): Query<TermStreamQuery>,
) -> Response {
    if !is_authorized_terminal_request(&state, &headers, false) {
        return forbidden_json();
    }
    let id = query.id.unwrap_or_default();
    if id.is_empty() || !state.term.has_session(&id) {
        return json_response(
            StatusCode::NOT_FOUND,
            json!({ "ok": false, "error": "Unknown session" }),
            false,
            true,
        );
    }
    match state.term.attach_client(&id) {
        Some(rx) => mpsc_to_sse(rx),
        None => json_response(
            StatusCode::NOT_FOUND,
            json!({ "ok": false, "error": "Unknown session" }),
            false,
            true,
        ),
    }
}

async fn post_term_input(State(state): State<Arc<AppState>>, headers: HeaderMap, body: String) -> Response {
    if !is_authorized_terminal_request(&state, &headers, true) {
        return forbidden_json();
    }
    let parsed: Value = serde_json::from_str(&body).unwrap_or_else(|_| json!({}));
    let id = parsed.get("id").and_then(|v| v.as_str()).unwrap_or("");
    let command = parsed.get("command").and_then(|v| v.as_str()).unwrap_or("");
    match state.term.send_command(id, command) {
        Ok(()) => json_response(StatusCode::OK, json!({ "ok": true }), true, true),
        Err(err) => json_response(
            StatusCode::BAD_REQUEST,
            json!({ "ok": false, "error": err }),
            true,
            true,
        ),
    }
}

async fn post_term_clear(State(state): State<Arc<AppState>>, headers: HeaderMap, body: String) -> Response {
    if !is_authorized_terminal_request(&state, &headers, true) {
        return forbidden_json();
    }
    let parsed: Value = serde_json::from_str(&body).unwrap_or_else(|_| json!({}));
    let id = parsed.get("id").and_then(|v| v.as_str()).unwrap_or("");
    let ok = state.term.clear_backlog(id);
    json_response(
        if ok { StatusCode::OK } else { StatusCode::NOT_FOUND },
        json!({ "ok": ok }),
        true,
        true,
    )
}

async fn post_term_restart(State(state): State<Arc<AppState>>, headers: HeaderMap, body: String) -> Response {
    if !is_authorized_terminal_request(&state, &headers, true) {
        return forbidden_json();
    }
    let parsed: Value = serde_json::from_str(&body).unwrap_or_else(|_| json!({}));
    let id = parsed.get("id").and_then(|v| v.as_str()).unwrap_or("");
    let session = state.term.restart_session(id);
    json_response(
        StatusCode::OK,
        json!({ "ok": true, "id": session.id, "cwd": session.cwd, "alive": session.alive }),
        true,
        true,
    )
}

async fn get_cli_stream(State(state): State<Arc<AppState>>, headers: HeaderMap) -> Response {
    if !is_authorized_terminal_request(&state, &headers, false) {
        return forbidden_json();
    }
    let rx = state.cli.attach_client();
    mpsc_to_sse(rx)
}

async fn post_cli_send(State(state): State<Arc<AppState>>, headers: HeaderMap, body: String) -> Response {
    if !is_authorized_terminal_request(&state, &headers, true) {
        return forbidden_json();
    }
    let parsed: Value = serde_json::from_str(&body).unwrap_or_else(|_| json!({}));
    let provider = parsed.get("provider").and_then(|v| v.as_str()).unwrap_or("agy");
    let prompt = parsed.get("prompt").and_then(|v| v.as_str()).unwrap_or("");
    let cwd = parsed.get("cwd").and_then(|v| v.as_str());
    let res = state.cli.send_prompt(provider, prompt, cwd);
    let ok = res.get("ok").and_then(|v| v.as_bool()).unwrap_or(false);
    json_response(
        if ok { StatusCode::OK } else { StatusCode::BAD_REQUEST },
        res,
        true,
        true,
    )
}

async fn post_cli_stop(State(state): State<Arc<AppState>>, headers: HeaderMap, body: String) -> Response {
    if !is_authorized_terminal_request(&state, &headers, true) {
        return forbidden_json();
    }
    let parsed: Value = serde_json::from_str(&body).unwrap_or_else(|_| json!({}));
    let provider = parsed.get("provider").and_then(|v| v.as_str()).unwrap_or("agy");
    let res = state.cli.stop(provider);
    json_response(StatusCode::OK, res, true, true)
}

async fn post_cli_reset(State(state): State<Arc<AppState>>, headers: HeaderMap, body: String) -> Response {
    if !is_authorized_terminal_request(&state, &headers, true) {
        return forbidden_json();
    }
    let parsed: Value = serde_json::from_str(&body).unwrap_or_else(|_| json!({}));
    let provider = parsed.get("provider").and_then(|v| v.as_str()).unwrap_or("agy");
    let res = state.cli.reset_conversation(provider);
    json_response(StatusCode::OK, res, true, true)
}

async fn post_cli_cwd(State(state): State<Arc<AppState>>, headers: HeaderMap, body: String) -> Response {
    if !is_authorized_terminal_request(&state, &headers, true) {
        return forbidden_json();
    }
    let parsed: Value = serde_json::from_str(&body).unwrap_or_else(|_| json!({}));
    let provider = parsed.get("provider").and_then(|v| v.as_str()).unwrap_or("agy");
    let cwd = parsed.get("cwd").and_then(|v| v.as_str()).unwrap_or("");
    let res = state.cli.set_cwd(provider, cwd);
    let ok = res.get("ok").and_then(|v| v.as_bool()).unwrap_or(false);
    json_response(
        if ok { StatusCode::OK } else { StatusCode::BAD_REQUEST },
        res,
        true,
        true,
    )
}

fn mime_for_path(path: &Path) -> &'static str {
    match path
        .extension()
        .and_then(|e| e.to_str())
        .map(|s| s.to_ascii_lowercase())
        .as_deref()
    {
        Some("html") => "text/html; charset=utf-8",
        Some("css") => "text/css; charset=utf-8",
        Some("js") | Some("mjs") => "application/javascript; charset=utf-8",
        Some("json") => "application/json; charset=utf-8",
        Some("png") => "image/png",
        Some("svg") => "image/svg+xml",
        Some("ico") => "image/x-icon",
        Some("woff2") => "font/woff2",
        Some("wav") => "audio/wav",
        Some("mp3") => "audio/mpeg",
        Some("ogg") => "audio/ogg",
        _ => "application/octet-stream",
    }
}

fn percent_decode(raw: &str) -> String {
    let bytes = raw.as_bytes();
    let mut out = Vec::with_capacity(bytes.len());
    let mut i = 0;
    while i < bytes.len() {
        if bytes[i] == b'%' && i + 2 < bytes.len() {
            if let (Some(hi), Some(lo)) = (hex_val(bytes[i + 1]), hex_val(bytes[i + 2])) {
                out.push((hi << 4) | lo);
                i += 3;
                continue;
            }
        }
        out.push(bytes[i]);
        i += 1;
    }
    String::from_utf8_lossy(&out).into_owned()
}

fn hex_val(b: u8) -> Option<u8> {
    match b {
        b'0'..=b'9' => Some(b - b'0'),
        b'a'..=b'f' => Some(b - b'a' + 10),
        b'A'..=b'F' => Some(b - b'A' + 10),
        _ => None,
    }
}

async fn serve_static(State(state): State<Arc<AppState>>, uri: Uri) -> Response {
    let raw_path = percent_decode(uri.path());
    let req_path = if raw_path == "/" { "/index.html" } else { raw_path.as_str() };

    let mut rel = PathBuf::new();
    for comp in Path::new(req_path).components() {
        match comp {
            Component::Normal(seg) => rel.push(seg),
            Component::CurDir | Component::RootDir => {}
            Component::ParentDir | Component::Prefix(_) => {
                return with_security_headers((StatusCode::FORBIDDEN, "Forbidden").into_response(), false);
            }
        }
    }

    let public_canon = match std::fs::canonicalize(&state.public_dir) {
        Ok(p) => p,
        Err(_) => return with_security_headers((StatusCode::NOT_FOUND, "Not found").into_response(), false),
    };

    let candidate = public_canon.join(&rel);
    let file_path = match std::fs::canonicalize(&candidate) {
        Ok(p) => p,
        Err(_) => return with_security_headers((StatusCode::NOT_FOUND, "Not found").into_response(), false),
    };

    if file_path != public_canon && !file_path.starts_with(&public_canon) {
        return with_security_headers((StatusCode::FORBIDDEN, "Forbidden").into_response(), false);
    }

    let bytes = match tokio::fs::read(&file_path).await {
        Ok(b) => b,
        Err(_) => return with_security_headers((StatusCode::NOT_FOUND, "Not found").into_response(), false),
    };

    let is_embedded_game = raw_path.starts_with("/games/");
    let mut resp = Response::builder()
        .status(StatusCode::OK)
        .header(CONTENT_TYPE, mime_for_path(&file_path))
        .header(CACHE_CONTROL, "no-cache")
        .body(Body::from(bytes))
        .unwrap_or_else(|_| (StatusCode::INTERNAL_SERVER_ERROR, "Error").into_response());

    if raw_path == "/" || raw_path == "/index.html" {
        let cookie = format!(
            "{TERM_COOKIE_NAME}={}; HttpOnly; SameSite=Strict; Path=/",
            state.term_token
        );
        if let Ok(val) = HeaderValue::from_str(&cookie) {
            resp.headers_mut().insert(SET_COOKIE, val);
        }
    }

    with_security_headers(resp, is_embedded_game)
}
