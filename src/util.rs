// C:/Users/lamng/claude-agent-office/src/util.rs
// Rust / src/util.rs / rustc 1.98+ / 64-bit / cross-platform (Windows, macOS, Linux)
// Shared filesystem, time, string sanitization, constant-time auth, and minimal HTTP/1.1 client utilities.

use chrono::DateTime;
use rand::RngCore;
use serde_json::Value;
use std::env;
use std::io::{Read, Write};
use std::net::{SocketAddr, TcpStream};
use std::path::{Path, PathBuf};
use std::time::{Duration, SystemTime, UNIX_EPOCH};

pub fn now_ms() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_millis() as u64)
        .unwrap_or(0)
}

pub fn mtime_ms(meta: &std::fs::Metadata) -> u64 {
    meta.modified()
        .ok()
        .and_then(|t| t.duration_since(UNIX_EPOCH).ok())
        .map(|d| d.as_millis() as u64)
        .unwrap_or(0)
}

pub fn parse_iso_ms(s: &str) -> Option<u64> {
    DateTime::parse_from_rfc3339(s)
        .ok()
        .map(|dt| dt.timestamp_millis().max(0) as u64)
}

pub fn home_dir() -> PathBuf {
    #[cfg(windows)]
    {
        if let Ok(v) = env::var("USERPROFILE") {
            if !v.is_empty() {
                return PathBuf::from(v);
            }
        }
        if let (Ok(d), Ok(p)) = (env::var("HOMEDRIVE"), env::var("HOMEPATH")) {
            let combined = format!("{d}{p}");
            if !combined.is_empty() {
                return PathBuf::from(combined);
            }
        }
    }
    #[cfg(not(windows))]
    {
        if let Ok(v) = env::var("HOME") {
            if !v.is_empty() {
                return PathBuf::from(v);
            }
        }
    }
    env::current_dir().unwrap_or_else(|_| PathBuf::from("."))
}

/// Resolves the root directory of Agent Virtual Office (containing `public/`).
pub fn resolve_app_dir() -> PathBuf {
    if let Ok(explicit) = env::var("AGENT_OFFICE_DIR") {
        let p = PathBuf::from(explicit);
        if p.join("public").is_dir() {
            return p;
        }
    }

    if let Ok(exe) = env::current_exe() {
        let mut cur = exe.parent().map(|p| p.to_path_buf());
        for _ in 0..5 {
            if let Some(dir) = cur {
                if dir.join("public").is_dir() {
                    return dir;
                }
                cur = dir.parent().map(|p| p.to_path_buf());
            } else {
                break;
            }
        }
    }

    if let Ok(cwd) = env::current_dir() {
        if cwd.join("public").is_dir() {
            return cwd;
        }
    }

    env::current_exe()
        .ok()
        .and_then(|p| p.parent().map(|d| d.to_path_buf()))
        .unwrap_or_else(|| PathBuf::from("."))
}

pub fn server_port() -> u16 {
    env::var("PORT")
        .ok()
        .and_then(|s| s.parse::<u16>().ok())
        .filter(|&p| p > 0)
        .unwrap_or(3847)
}

pub fn hook_port() -> u16 {
    env::var("AGENT_OFFICE_PORT")
        .or_else(|_| env::var("PORT"))
        .ok()
        .and_then(|s| s.parse::<u16>().ok())
        .filter(|&p| p > 0)
        .unwrap_or(3847)
}

pub fn random_hex(num_bytes: usize) -> String {
    let mut buf = vec![0u8; num_bytes];
    rand::thread_rng().fill_bytes(&mut buf);
    let mut out = String::with_capacity(num_bytes * 2);
    for b in buf {
        out.push_str(&format!("{b:02x}"));
    }
    out
}

pub fn constant_time_eq(a: &[u8], b: &[u8]) -> bool {
    if a.len() != b.len() {
        return false;
    }
    let mut diff = 0u8;
    for (&x, &y) in a.iter().zip(b.iter()) {
        diff |= x ^ y;
    }
    diff == 0
}

pub fn truncate_chars(s: &str, max_chars: usize) -> String {
    s.chars().take(max_chars).collect()
}

pub fn path_basename(raw: &str) -> String {
    let normalized = raw.trim().replace('\\', "/");
    let trimmed = normalized.trim_end_matches('/');
    if trimmed.is_empty() {
        return String::new();
    }
    trimmed
        .rsplit('/')
        .next()
        .unwrap_or(trimmed)
        .to_string()
}

pub fn extract_url_host(raw: &str) -> Option<String> {
    let trimmed = raw.trim();
    let after_scheme = trimmed
        .strip_prefix("https://")
        .or_else(|| trimmed.strip_prefix("http://"))?;
    let authority = after_scheme.split('/').next()?;
    let host_port = authority.rsplit('@').next()?;
    let host = if host_port.starts_with('[') {
        host_port.split(']').next().map(|s| format!("{s}]"))?
    } else {
        host_port.split(':').next()?.to_string()
    };
    if host.is_empty() {
        None
    } else {
        Some(host)
    }
}

/// Strip ANSI CSI and OSC escape sequences and normalize line endings.
pub fn strip_ansi(input: &str, normalize_newlines: bool) -> String {
    let bytes = input.as_bytes();
    let mut out = Vec::with_capacity(bytes.len());
    let mut i = 0;
    while i < bytes.len() {
        if bytes[i] == 0x1b && i + 1 < bytes.len() {
            match bytes[i + 1] {
                b'[' => {
                    // CSI: ESC [ [0-9;?]* [ -/]* [@-~]
                    i += 2;
                    while i < bytes.len() && (matches!(bytes[i], b'0'..=b'9' | b';' | b'?')) {
                        i += 1;
                    }
                    while i < bytes.len() && (0x20..=0x2f).contains(&bytes[i]) {
                        i += 1;
                    }
                    if i < bytes.len() && (0x40..=0x7e).contains(&bytes[i]) {
                        i += 1;
                    }
                    continue;
                }
                b']' => {
                    // OSC: ESC ] ... (BEL or ESC \)
                    i += 2;
                    while i < bytes.len() {
                        if bytes[i] == 0x07 {
                            i += 1;
                            break;
                        }
                        if bytes[i] == 0x1b && i + 1 < bytes.len() && bytes[i + 1] == b'\\' {
                            i += 2;
                            break;
                        }
                        i += 1;
                    }
                    continue;
                }
                _ => {}
            }
        }
        if normalize_newlines && bytes[i] == b'\r' {
            if i + 1 < bytes.len() && bytes[i + 1] == b'\n' {
                i += 1;
            }
            out.push(b'\n');
            i += 1;
            continue;
        }
        out.push(bytes[i]);
        i += 1;
    }
    String::from_utf8_lossy(&out).into_owned()
}

pub fn summarize_tool_input(tool_name: &str, input: Option<&Value>, watcher_style: bool) -> String {
    let fallback = if watcher_style {
        tool_name.to_string()
    } else if tool_name.is_empty() {
        "Working".to_string()
    } else {
        tool_name.to_string()
    };

    let Some(obj) = input.and_then(|v| v.as_object()) else {
        return fallback;
    };

    if let Some(fp) = obj.get("file_path").and_then(value_to_nonempty_string) {
        return format!("{tool_name} {}", path_basename(&fp));
    }
    if let Some(cmd_val) = obj.get("command").and_then(value_to_nonempty_string) {
        let cmd = cmd_val.trim().lines().next().unwrap_or("");
        let limit = if watcher_style { 26 } else { 24 };
        let short = truncate_chars(cmd, limit);
        let ellipsis = if cmd.chars().count() > limit { "…" } else { "" };
        return format!("$ {short}{ellipsis}");
    }
    if let Some(pat) = obj.get("pattern").and_then(value_to_nonempty_string) {
        let limit = if watcher_style { 20 } else { 18 };
        return format!("{tool_name} \"{}\"", truncate_chars(&pat, limit));
    }
    if let Some(desc) = obj.get("description").and_then(value_to_nonempty_string) {
        let limit = if watcher_style { 28 } else { 26 };
        return truncate_chars(&desc, limit);
    }
    if watcher_style {
        if let Some(url) = obj.get("url").and_then(value_to_nonempty_string) {
            return match extract_url_host(&url) {
                Some(h) => format!("Web {h}"),
                None => "WebFetch".to_string(),
            };
        }
        if let Some(q) = obj.get("query").and_then(value_to_nonempty_string) {
            return format!("Search \"{}\"", truncate_chars(&q, 18));
        }
        if let Some(sk) = obj.get("skill").and_then(value_to_nonempty_string) {
            return format!("Skill /{sk}");
        }
    } else {
        if let Some(q) = obj.get("query").and_then(value_to_nonempty_string) {
            return format!("Search \"{}\"", truncate_chars(&q, 16));
        }
        if let Some(url) = obj.get("url").and_then(value_to_nonempty_string) {
            return match extract_url_host(&url) {
                Some(h) => format!("Fetch {h}"),
                None => "WebFetch".to_string(),
            };
        }
    }

    fallback
}

pub fn value_to_nonempty_string(v: &Value) -> Option<String> {
    match v {
        Value::String(s) if !s.is_empty() => Some(s.clone()),
        Value::Number(n) => Some(n.to_string()),
        Value::Bool(b) => Some(b.to_string()),
        _ => None,
    }
}

/// Resolve a requested working directory safely within `home_dir()`.
pub fn resolve_safe_cwd(requested: Option<&str>) -> PathBuf {
    let home = home_dir();
    let home_canon = std::fs::canonicalize(&home).unwrap_or_else(|_| home.clone());

    let Some(req) = requested.map(|s| s.trim()).filter(|s| !s.is_empty()) else {
        return home_canon;
    };

    let candidate = Path::new(req);
    let resolved = if candidate.is_absolute() {
        candidate.to_path_buf()
    } else {
        home_canon.join(candidate)
    };

    if let Ok(canon) = std::fs::canonicalize(&resolved) {
        if canon.is_dir() && (canon == home_canon || canon.starts_with(&home_canon)) {
            return canon;
        }
    }
    home_canon
}

/// Synchronous, zero-overhead HTTP/1.1 GET returning JSON body (Connection: close).
pub fn http_get_json_sync(port: u16, path: &str, timeout_ms: u64) -> Option<Value> {
    let addr: SocketAddr = ([127, 0, 0, 1], port).into();
    let timeout = Duration::from_millis(timeout_ms);
    let mut stream = TcpStream::connect_timeout(&addr, timeout).ok()?;
    let _ = stream.set_read_timeout(Some(timeout));
    let _ = stream.set_write_timeout(Some(timeout));

    let req = format!(
        "GET {path} HTTP/1.1\r\nHost: 127.0.0.1:{port}\r\nConnection: close\r\n\r\n"
    );
    stream.write_all(req.as_bytes()).ok()?;

    let mut resp = Vec::new();
    let _ = stream.read_to_end(&mut resp);
    let raw = String::from_utf8_lossy(&resp);
    let (headers, body) = raw.split_once("\r\n\r\n")?;
    let status_line = headers.lines().next()?;
    if !status_line.contains(" 200 ") {
        return None;
    }
    let decoded = if headers.to_ascii_lowercase().contains("transfer-encoding: chunked") {
        decode_chunked_body(body)
    } else {
        body.to_string()
    };
    serde_json::from_str(&decoded).ok()
}

/// Synchronous, zero-overhead HTTP/1.1 POST JSON (Connection: close).
pub fn http_post_json_sync(port: u16, path: &str, payload: &Value, timeout_ms: u64) -> bool {
    let addr: SocketAddr = ([127, 0, 0, 1], port).into();
    let timeout = Duration::from_millis(timeout_ms);
    let Ok(mut stream) = TcpStream::connect_timeout(&addr, timeout) else {
        return false;
    };
    let _ = stream.set_read_timeout(Some(timeout));
    let _ = stream.set_write_timeout(Some(timeout));

    let Ok(body) = serde_json::to_string(payload) else {
        return false;
    };
    let req = format!(
        "POST {path} HTTP/1.1\r\nHost: 127.0.0.1:{port}\r\nContent-Type: application/json\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{body}",
        body.len()
    );
    if stream.write_all(req.as_bytes()).is_err() {
        return false;
    }
    let mut drain = [0u8; 256];
    let _ = stream.read(&mut drain);
    true
}

fn decode_chunked_body(raw: &str) -> String {
    let mut out = String::new();
    let mut rest = raw;
    loop {
        let Some((len_line, after_len)) = rest.split_once("\r\n") else {
            break;
        };
        let len_hex = len_line.split(';').next().unwrap_or("").trim();
        let Ok(chunk_len) = usize::from_str_radix(len_hex, 16) else {
            break;
        };
        if chunk_len == 0 {
            break;
        }
        if after_len.len() < chunk_len {
            out.push_str(after_len);
            break;
        }
        out.push_str(&after_len[..chunk_len]);
        rest = after_len[chunk_len..].strip_prefix("\r\n").unwrap_or("");
    }
    out
}

pub fn to_posix_path(p: &Path) -> String {
    let s = p.to_string_lossy().replace('\\', "/");
    s.strip_prefix("//?/").unwrap_or(&s).to_string()
}

pub fn hash_str_js(s: &str) -> usize {
    let mut h: i32 = 0;
    for code_unit in s.encode_utf16() {
        h = (h.wrapping_shl(5)).wrapping_sub(h).wrapping_add(code_unit as i32);
    }
    h.wrapping_abs() as usize
}
