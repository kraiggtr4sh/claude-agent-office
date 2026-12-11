// C:/Users/lamng/claude-agent-office/src/hooks.rs
// Rust / src/hooks.rs / rustc 1.98+ / 64-bit / cross-platform
// Ultra-fast native hook emitters (emit, agy-emit, opencode-emit), auto-launcher, and Antigravity App launcher.

use crate::util::{
    home_dir, hook_port, http_get_json_sync, http_post_json_sync, mtime_ms, now_ms, resolve_app_dir,
};
use serde_json::{Map, Value};
use std::env;
use std::fs;
use std::io::{self, IsTerminal, Read, Write};
use std::path::{Path, PathBuf};
use std::process::{Command, Stdio};
use std::sync::mpsc;
use std::thread;
use std::time::Duration;

const LOCK_TTL_MS: u64 = 6000;

#[cfg(windows)]
use std::os::windows::process::CommandExt;
#[cfg(windows)]
const CREATE_NO_WINDOW: u32 = 0x0800_0000;
#[cfg(windows)]
const DETACHED_PROCESS: u32 = 0x0000_0008;

fn read_stdin_with_timeout(timeout_ms: u64) -> String {
    if io::stdin().is_terminal() {
        return String::new();
    }
    let (tx, rx) = mpsc::channel();
    thread::spawn(move || {
        let mut buf = String::new();
        let _ = io::stdin().read_to_string(&mut buf);
        let _ = tx.send(buf);
    });
    rx.recv_timeout(Duration::from_millis(timeout_ms))
        .unwrap_or_default()
}

fn parse_json_object(raw: &str) -> Map<String, Value> {
    let trimmed = raw.trim();
    if trimmed.is_empty() {
        return Map::new();
    }
    match serde_json::from_str::<Value>(trimmed) {
        Ok(Value::Object(map)) => map,
        _ => Map::new(),
    }
}

/// Claude Code async hook emitter (replaces hooks/emit.mjs).
pub fn run_emit(event_arg: Option<&str>) {
    let port = hook_port();
    let raw = read_stdin_with_timeout(300);
    let mut payload = parse_json_object(&raw);

    let event_name = event_arg
        .filter(|s| !s.is_empty())
        .map(|s| s.to_string())
        .or_else(|| {
            payload
                .get("hook_event_name")
                .and_then(|v| v.as_str())
                .map(|s| s.to_string())
        })
        .unwrap_or_else(|| "Unknown".to_string());

    payload.insert("hookEvent".to_string(), Value::String(event_name));
    payload.insert("receivedAt".to_string(), Value::from(now_ms()));

    let _ = http_post_json_sync(port, "/api/hook", &Value::Object(payload), 450);
}

/// Antigravity synchronous hook emitter (replaces hooks/agy-emit.mjs).
/// Always writes `{}` to stdout and returns cleanly so agy is never blocked.
pub fn run_agy_emit(event_arg: Option<&str>) {
    let port = hook_port();
    let raw = read_stdin_with_timeout(1500);
    let mut payload = parse_json_object(&raw);

    let event_name = event_arg
        .filter(|s| !s.is_empty())
        .map(|s| s.to_string())
        .or_else(|| {
            payload
                .get("hookEventName")
                .and_then(|v| v.as_str())
                .map(|s| s.to_string())
        })
        .unwrap_or_else(|| "Unknown".to_string());

    payload.insert("hookEvent".to_string(), Value::String(event_name));
    payload.insert("receivedAt".to_string(), Value::from(now_ms()));

    let _ = http_post_json_sync(port, "/api/hook", &Value::Object(payload), 400);

    let mut out = io::stdout().lock();
    let _ = out.write_all(b"{}");
    let _ = out.flush();
}

/// OpenCode plugin emitter. Always writes `{}` to stdout and returns cleanly.
pub fn run_opencode_emit(event_arg: Option<&str>) {
    let port = hook_port();
    let raw = read_stdin_with_timeout(1500);
    let mut payload = parse_json_object(&raw);

    let event_name = event_arg
        .filter(|s| !s.is_empty())
        .map(|s| s.to_string())
        .or_else(|| {
            payload
                .get("hookEvent")
                .and_then(|v| v.as_str())
                .map(|s| s.to_string())
        })
        .unwrap_or_else(|| "Unknown".to_string());

    payload.insert("hookEvent".to_string(), Value::String(event_name));
    payload.insert("provider".to_string(), Value::String("opencode".to_string()));
    payload.insert("receivedAt".to_string(), Value::from(now_ms()));

    let _ = http_post_json_sync(port, "/api/hook", &Value::Object(payload), 400);

    let mut out = io::stdout().lock();
    let _ = out.write_all(b"{}");
    let _ = out.flush();
}

fn lock_file_path() -> PathBuf {
    env::temp_dir().join("claude-agent-office-launch.lock")
}

fn try_acquire_launch_lock() -> bool {
    let lock = lock_file_path();
    if let Ok(meta) = fs::metadata(&lock) {
        if now_ms().saturating_sub(mtime_ms(&meta)) < LOCK_TTL_MS {
            return false;
        }
    }
    let _ = fs::write(&lock, now_ms().to_string());
    true
}

pub fn resolve_server_binary() -> PathBuf {
    if let Ok(exe) = env::current_exe() {
        let stem = exe
            .file_stem()
            .and_then(|s| s.to_str())
            .unwrap_or("")
            .to_ascii_lowercase();
        if stem == "agent-office" {
            return exe;
        }
        if let Some(dir) = exe.parent() {
            let sibling = dir.join(if cfg!(windows) {
                "agent-office.exe"
            } else {
                "agent-office"
            });
            if sibling.is_file() {
                return sibling;
            }
        }
    }
    let app_dir = resolve_app_dir();
    let release = app_dir
        .join("target")
        .join("release")
        .join(if cfg!(windows) {
            "agent-office.exe"
        } else {
            "agent-office"
        });
    if release.is_file() {
        return release;
    }
    env::current_exe().unwrap_or_else(|_| PathBuf::from("agent-office"))
}

fn start_server_detached() {
    let bin = resolve_server_binary();
    let app_dir = resolve_app_dir();
    let mut cmd = Command::new(bin);
    cmd.arg("serve")
        .current_dir(app_dir)
        .stdin(Stdio::null())
        .stdout(Stdio::null())
        .stderr(Stdio::null());

    #[cfg(windows)]
    {
        cmd.creation_flags(CREATE_NO_WINDOW | DETACHED_PROCESS);
    }

    let _ = cmd.spawn();
}

pub fn open_office_window(base_url: &str) {
    let app_flag = format!("--app={base_url}");
    let app_args = [app_flag.as_str(), "--window-size=1180,760"];

    #[cfg(windows)]
    {
        let candidates = [
            "C:/Program Files/Google/Chrome/Application/chrome.exe",
            "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
            "C:/Program Files/Microsoft/Edge/Application/msedge.exe",
            "C:/Program Files (x86)/Google/Chrome/Application/chrome.exe",
        ];
        if let Some(browser) = candidates.iter().find(|p| Path::new(p).is_file()) {
            let _ = Command::new(browser)
                .args(app_args)
                .stdin(Stdio::null())
                .stdout(Stdio::null())
                .stderr(Stdio::null())
                .creation_flags(DETACHED_PROCESS)
                .spawn();
        } else {
            let _ = Command::new("cmd.exe")
                .args(["/c", "start", "", base_url])
                .stdin(Stdio::null())
                .stdout(Stdio::null())
                .stderr(Stdio::null())
                .creation_flags(CREATE_NO_WINDOW | DETACHED_PROCESS)
                .spawn();
        }
    }

    #[cfg(target_os = "macos")]
    {
        let candidates = [
            "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
            "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge",
            "/Applications/Brave Browser.app/Contents/MacOS/Brave Browser",
            "/Applications/Chromium.app/Contents/MacOS/Chromium",
        ];
        if let Some(browser) = candidates.iter().find(|p| Path::new(p).is_file()) {
            let _ = Command::new(browser)
                .args(app_args)
                .stdin(Stdio::null())
                .stdout(Stdio::null())
                .stderr(Stdio::null())
                .spawn();
        } else {
            let _ = Command::new("open")
                .arg(base_url)
                .stdin(Stdio::null())
                .stdout(Stdio::null())
                .stderr(Stdio::null())
                .spawn();
        }
    }

    #[cfg(all(unix, not(target_os = "macos")))]
    {
        let candidates = [
            "/usr/bin/google-chrome",
            "/usr/bin/google-chrome-stable",
            "/usr/bin/chromium",
            "/usr/bin/chromium-browser",
            "/usr/bin/microsoft-edge",
            "/usr/bin/brave-browser",
        ];
        if let Some(browser) = candidates.iter().find(|p| Path::new(p).is_file()) {
            let _ = Command::new(browser)
                .args(app_args)
                .stdin(Stdio::null())
                .stdout(Stdio::null())
                .stderr(Stdio::null())
                .spawn();
        } else {
            let _ = Command::new("xdg-open")
                .arg(base_url)
                .stdin(Stdio::null())
                .stdout(Stdio::null())
                .stderr(Stdio::null())
                .spawn();
        }
    }
}

fn wait_for_server(port: u16, max_attempts: usize, interval_ms: u64) -> Option<Value> {
    for _ in 0..max_attempts {
        if let Some(st) = http_get_json_sync(port, "/api/state", 400) {
            return Some(st);
        }
        thread::sleep(Duration::from_millis(interval_ms));
    }
    None
}

fn connected_clients(state: &Value) -> u64 {
    state
        .get("connectedClients")
        .and_then(|v| v.as_u64())
        .unwrap_or(0)
}

/// Auto-launcher (replaces hooks/auto-launch.mjs).
pub fn run_auto_launch(agy_mode: bool, skip_session_event: bool) {
    let port = hook_port();
    let base_url = format!("http://127.0.0.1:{port}");

    let payload = if skip_session_event {
        Map::new()
    } else {
        let raw = read_stdin_with_timeout(if agy_mode { 1500 } else { 250 });
        parse_json_object(&raw)
    };

    let auto_open_disabled = env::var("AGENT_OFFICE_NO_AUTOOPEN").ok().as_deref() == Some("1");
    let mut state = http_get_json_sync(port, "/api/state", 400);

    if !auto_open_disabled {
        if state.is_none() {
            if try_acquire_launch_lock() {
                start_server_detached();
                state = wait_for_server(port, 18, 150);
                if let Some(ref st) = state {
                    if connected_clients(st) == 0 {
                        open_office_window(&base_url);
                    }
                }
            } else {
                state = wait_for_server(port, 18, 150);
            }
        } else if let Some(ref st) = state {
            if connected_clients(st) == 0 && try_acquire_launch_lock() {
                open_office_window(&base_url);
            }
        }
    }

    if state.is_some() && !skip_session_event {
        let mut body = payload;
        body.insert("hookEvent".to_string(), Value::String("SessionStart".to_string()));
        body.insert("receivedAt".to_string(), Value::from(now_ms()));
        let _ = http_post_json_sync(port, "/api/hook", &Value::Object(body), 450);
    }

    if agy_mode {
        let mut out = io::stdout().lock();
        let _ = out.write_all(b"{}");
        let _ = out.flush();
    }
}

/// Launches the Antigravity 2.0 desktop app alongside Agent Virtual Office (Rust).
pub fn run_launch_agy_app(extra_args: &[String]) {
    // Launch office server + window first in background thread so Antigravity App starts immediately
    let office_thread = thread::spawn(|| {
        run_auto_launch(false, true);
    });

    let app_exe = home_dir()
        .join("AppData")
        .join("Local")
        .join("Programs")
        .join("antigravity")
        .join("Antigravity.exe");

    if app_exe.is_file() {
        let mut cmd = Command::new(&app_exe);
        cmd.args(extra_args)
            .stdin(Stdio::null())
            .stdout(Stdio::null())
            .stderr(Stdio::null());
        #[cfg(windows)]
        {
            cmd.creation_flags(DETACHED_PROCESS);
        }
        let _ = cmd.spawn();
    }

    let _ = office_thread.join();
}
