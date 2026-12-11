// C:/Users/lamng/claude-agent-office/src/cli_runner.rs
// Rust / src/cli_runner.rs / rustc 1.98+ / 64-bit / cross-platform
// Built-in streaming AGY, Claude & OpenCode CLI runner using strict allow-listed native executables (no shell).

use crate::state::SseMessage;
use crate::util::{home_dir, now_ms, random_hex, resolve_safe_cwd, strip_ansi, truncate_chars};
use serde::Serialize;
use serde_json::{json, Value};
use std::collections::{HashSet, VecDeque};
use std::path::PathBuf;
use std::process::Stdio;
use std::sync::{Arc, Mutex};
use tokio::io::{AsyncBufReadExt, AsyncReadExt, BufReader};
use tokio::process::Command;
use tokio::sync::{mpsc, oneshot};

const MAX_PROMPT_LEN: usize = 16_000;
const MAX_EVENTS: usize = 200;

#[cfg(windows)]
const CREATE_NO_WINDOW: u32 = 0x0800_0000;

fn resolve_binary(provider: &str) -> Option<PathBuf> {
    let home = home_dir();
    let candidates: Vec<PathBuf> = match provider {
        "agy" => {
            #[cfg(windows)]
            {
                vec![
                    home.join("AppData").join("Local").join("agy").join("bin").join("agy.exe"),
                    home.join(".local").join("bin").join("agy.exe"),
                ]
            }
            #[cfg(not(windows))]
            {
                vec![
                    home.join(".local").join("bin").join("agy"),
                    PathBuf::from("/usr/local/bin/agy"),
                    PathBuf::from("/opt/homebrew/bin/agy"),
                ]
            }
        }
        "claude" => {
            #[cfg(windows)]
            {
                vec![
                    home.join(".local").join("bin").join("claude.exe"),
                    home.join("AppData")
                        .join("Roaming")
                        .join("npm")
                        .join("node_modules")
                        .join("@anthropic-ai")
                        .join("claude-code")
                        .join("bin")
                        .join("claude.exe"),
                ]
            }
            #[cfg(not(windows))]
            {
                vec![
                    home.join(".local").join("bin").join("claude"),
                    PathBuf::from("/usr/local/bin/claude"),
                    PathBuf::from("/opt/homebrew/bin/claude"),
                ]
            }
        }
        "opencode" => {
            #[cfg(windows)]
            {
                vec![
                    home.join("AppData")
                        .join("Roaming")
                        .join("npm")
                        .join("node_modules")
                        .join("@opencode")
                        .join("cli")
                        .join("bin")
                        .join("opencode.exe"),
                    home.join(".opencode").join("bin").join("opencode.exe"),
                    home.join(".local").join("bin").join("opencode.exe"),
                ]
            }
            #[cfg(not(windows))]
            {
                vec![
                    home.join(".opencode").join("bin").join("opencode"),
                    home.join(".local").join("bin").join("opencode"),
                    PathBuf::from("/usr/local/bin/opencode"),
                    PathBuf::from("/opt/homebrew/bin/opencode"),
                ]
            }
        }
        _ => Vec::new(),
    };

    candidates.into_iter().find(|p| p.is_file())
}

fn summarize_tool_call(tool_name: &str, params: Option<&Value>) -> String {
    let name = if tool_name.is_empty() { "tool" } else { tool_name };
    let Some(obj) = params.and_then(|v| v.as_object()) else {
        return name.to_string();
    };
    let keys = [
        "toolSummary",
        "CommandLine",
        "Path",
        "AbsolutePath",
        "TargetFile",
        "query",
        "Url",
        "url",
        "Role",
    ];
    for k in keys {
        if let Some(raw) = obj.get(k).and_then(|v| v.as_str()).filter(|s| !s.is_empty()) {
            let first = raw.trim().lines().next().unwrap_or("");
            if first.is_empty() {
                continue;
            }
            let short = if first.chars().count() > 56 {
                format!("{}...", truncate_chars(first, 56))
            } else {
                first.to_string()
            };
            return format!("{name}: {short}");
        }
    }
    name.to_string()
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct CliEventItem {
    pub kind: String,
    pub text: String,
    pub provider: String,
    pub ts: u64,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub msg_id: Option<String>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ProviderSummary {
    pub provider: String,
    pub conversation_id: Option<String>,
    pub cwd: String,
    pub running: bool,
    pub binary_available: bool,
    pub events: Vec<CliEventItem>,
}

struct ProviderState {
    provider: String,
    conversation_id: Option<String>,
    cwd: String,
    running: bool,
    kill_tx: Option<oneshot::Sender<()>>,
    events: VecDeque<CliEventItem>,
}

impl ProviderState {
    fn new(provider: &str) -> Self {
        let cwd = resolve_safe_cwd(None);
        let cwd_str = cwd
            .to_string_lossy()
            .strip_prefix(r"\\?\")
            .unwrap_or(&cwd.to_string_lossy())
            .to_string();
        Self {
            provider: provider.to_string(),
            conversation_id: None,
            cwd: cwd_str,
            running: false,
            kill_tx: None,
            events: VecDeque::new(),
        }
    }

    fn summary(&self) -> ProviderSummary {
        ProviderSummary {
            provider: self.provider.clone(),
            conversation_id: self.conversation_id.clone(),
            cwd: self.cwd.clone(),
            running: self.running,
            binary_available: resolve_binary(&self.provider).is_some(),
            events: self.events.iter().cloned().collect(),
        }
    }
}

struct CliInner {
    clients: Vec<mpsc::UnboundedSender<SseMessage>>,
    agy: ProviderState,
    claude: ProviderState,
    opencode: ProviderState,
}

impl CliInner {
    fn provider_mut(&mut self, key: &str) -> Option<&mut ProviderState> {
        match key {
            "agy" => Some(&mut self.agy),
            "claude" => Some(&mut self.claude),
            "opencode" => Some(&mut self.opencode),
            _ => None,
        }
    }

    fn broadcast(&mut self, event: &str, data: Value) {
        let msg = SseMessage {
            event: event.to_string(),
            data: data.to_string(),
        };
        self.clients.retain(|tx| tx.send(msg.clone()).is_ok());
    }

    fn record_event(&mut self, key: &str, kind: &str, text: String) {
        let item = CliEventItem {
            kind: kind.to_string(),
            text,
            provider: key.to_string(),
            ts: now_ms(),
            msg_id: None,
        };
        if let Some(st) = self.provider_mut(key) {
            st.events.push_back(item.clone());
            while st.events.len() > MAX_EVENTS {
                st.events.pop_front();
            }
        }
        self.broadcast("cli_event", json!(item));
    }

    fn broadcast_meta(&mut self, key: &str) {
        let payload = match self.provider_mut(key) {
            Some(st) => json!({
                "provider": st.provider,
                "conversationId": st.conversation_id,
                "cwd": st.cwd,
                "running": st.running,
            }),
            None => return,
        };
        self.broadcast("meta", payload);
    }
}

pub struct CliRunner {
    inner: Mutex<CliInner>,
}

impl CliRunner {
    pub fn new() -> Arc<Self> {
        Arc::new(Self {
            inner: Mutex::new(CliInner {
                clients: Vec::new(),
                agy: ProviderState::new("agy"),
                claude: ProviderState::new("claude"),
                opencode: ProviderState::new("opencode"),
            }),
        })
    }

    pub fn attach_client(&self) -> mpsc::UnboundedReceiver<SseMessage> {
        let mut inner = self.inner.lock().unwrap();
        let (tx, rx) = mpsc::unbounded_channel();
        let snapshot = json!({
            "agy": inner.agy.summary(),
            "claude": inner.claude.summary(),
            "opencode": inner.opencode.summary(),
        });
        let _ = tx.send(SseMessage {
            event: "init".to_string(),
            data: snapshot.to_string(),
        });
        inner.clients.push(tx);
        rx
    }

    pub fn set_cwd(&self, provider: &str, requested_cwd: &str) -> Value {
        let mut inner = self.inner.lock().unwrap();
        if inner.provider_mut(provider).is_none() {
            return json!({ "ok": false, "error": "Unknown provider" });
        }
        let safe = resolve_safe_cwd(Some(requested_cwd));
        let next = safe
            .to_string_lossy()
            .strip_prefix(r"\\?\")
            .unwrap_or(&safe.to_string_lossy())
            .to_string();
        if let Some(st) = inner.provider_mut(provider) {
            st.cwd = next.clone();
        }
        inner.broadcast_meta(provider);
        json!({ "ok": true, "cwd": next })
    }

    pub fn stop(&self, provider: &str) -> Value {
        let mut inner = self.inner.lock().unwrap();
        let Some(st) = inner.provider_mut(provider) else {
            return json!({ "ok": false });
        };
        if let Some(ktx) = st.kill_tx.take() {
            let _ = ktx.send(());
        }
        let was_running = st.running;
        if was_running {
            st.running = false;
            inner.record_event(provider, "status", "Stopped by user.".to_string());
            inner.broadcast_meta(provider);
        }
        json!({ "ok": true })
    }

    pub fn stop_all(&self) {
        self.stop("agy");
        self.stop("claude");
        self.stop("opencode");
    }

    pub fn reset_conversation(&self, provider: &str) -> Value {
        self.stop(provider);
        let mut inner = self.inner.lock().unwrap();
        let Some(st) = inner.provider_mut(provider) else {
            return json!({ "ok": false, "error": "Unknown provider" });
        };
        st.conversation_id = None;
        st.events.clear();
        let cwd = st.cwd.clone();
        inner.broadcast("reset", json!({ "provider": provider, "cwd": cwd }));
        json!({ "ok": true })
    }

    pub fn send_prompt(self: &Arc<Self>, provider: &str, prompt: &str, requested_cwd: Option<&str>) -> Value {
        let key = match provider {
            "claude" => "claude",
            "opencode" => "opencode",
            _ => "agy",
        };
        let clean_prompt = prompt.trim();
        if clean_prompt.is_empty() || prompt.len() > MAX_PROMPT_LEN {
            return json!({ "ok": false, "error": "Prompt must be a non-empty string." });
        }

        let Some(bin) = resolve_binary(key) else {
            return json!({
                "ok": false,
                "error": format!("{key} CLI executable was not found on this machine.")
            });
        };

        let msg_id = format!("{:x}-{}", now_ms(), random_hex(2));
        let (cwd, conv_id, kill_rx) = {
            let mut inner = self.inner.lock().unwrap();
            {
                let st = inner.provider_mut(key).unwrap();
                if st.running {
                    return json!({
                        "ok": false,
                        "error": format!("{key} CLI is already running a turn. Stop it or wait.")
                    });
                }
                if let Some(req_cwd) = requested_cwd.filter(|s| !s.trim().is_empty()) {
                    let safe = resolve_safe_cwd(Some(req_cwd));
                    st.cwd = safe
                        .to_string_lossy()
                        .strip_prefix(r"\\?\")
                        .unwrap_or(&safe.to_string_lossy())
                        .to_string();
                }
            }
            inner.record_event(key, "user", clean_prompt.to_string());
            let (kill_tx, kill_rx) = oneshot::channel();
            let (cwd, conv_id) = {
                let st = inner.provider_mut(key).unwrap();
                st.running = true;
                st.kill_tx = Some(kill_tx);
                (st.cwd.clone(), st.conversation_id.clone())
            };
            inner.broadcast_meta(key);
            (cwd, conv_id, kill_rx)
        };

        // Strict fixed-flag argv array (no shell interpolation)
        let mut args: Vec<String> = Vec::new();
        if key == "opencode" {
            args.extend(["run".to_string(), "--auto".to_string(), clean_prompt.to_string()]);
            if let Some(cid) = &conv_id {
                args.push("--session".to_string());
                args.push(cid.clone());
            }
        } else if key == "agy" {
            args.extend([
                "-p".to_string(),
                clean_prompt.to_string(),
                "--dangerously-skip-permissions".to_string(),
                "--output-format".to_string(),
                "stream-json".to_string(),
                "--print-timeout".to_string(),
                "300s".to_string(),
            ]);
            if let Some(cid) = &conv_id {
                args.push("--conversation".to_string());
                args.push(cid.clone());
            }
        } else {
            args.extend([
                "-p".to_string(),
                clean_prompt.to_string(),
                "--dangerously-skip-permissions".to_string(),
                "--output-format".to_string(),
                "stream-json".to_string(),
                "--verbose".to_string(),
            ]);
            if let Some(cid) = &conv_id {
                args.push("--resume".to_string());
                args.push(cid.clone());
            }
        }

        let runner = Arc::clone(self);
        let key_owned = key.to_string();
        let msg_id_task = msg_id.clone();

        tokio::spawn(async move {
            let mut cmd = Command::new(&bin);
            cmd.args(&args)
                .current_dir(&cwd)
                .stdin(Stdio::null())
                .stdout(Stdio::piped())
                .stderr(Stdio::piped())
                .env("AGENT_OFFICE_NO_AUTOOPEN", "1")
                .env("NO_COLOR", "1");

            #[cfg(windows)]
            {
                cmd.creation_flags(CREATE_NO_WINDOW);
            }

            let mut child = match cmd.spawn() {
                Ok(c) => c,
                Err(_) => {
                    let mut inner = runner.inner.lock().unwrap();
                    inner.record_event(&key_owned, "error", format!("Failed to start {key_owned} CLI."));
                    if let Some(st) = inner.provider_mut(&key_owned) {
                        st.running = false;
                        st.kill_tx = None;
                    }
                    let cid = inner.provider_mut(&key_owned).and_then(|s| s.conversation_id.clone());
                    inner.broadcast(
                        "done",
                        json!({ "provider": key_owned, "msgId": msg_id_task, "code": 1, "conversationId": cid }),
                    );
                    inner.broadcast_meta(&key_owned);
                    return;
                }
            };

            let stdout = child.stdout.take();
            let stderr = child.stderr.take();

            let stderr_task = tokio::spawn(async move {
                let mut buf = String::new();
                if let Some(mut se) = stderr {
                    let mut raw = Vec::new();
                    let _ = se.read_to_end(&mut raw).await;
                    buf = strip_ansi(&String::from_utf8_lossy(&raw), false);
                }
                buf
            });

            let runner_out = Arc::clone(&runner);
            let key_out = key_owned.clone();
            let msg_id_out = msg_id_task.clone();
            let stdout_task = tokio::spawn(async move {
                let mut streamed_any_delta = false;
                let mut assistant_buf = String::new();
                let mut seen_tool_steps: HashSet<String> = HashSet::new();

                if let Some(so) = stdout {
                    let mut lines = BufReader::new(so).lines();
                    while let Ok(Some(line)) = lines.next_line().await {
                        runner_out.handle_stdout_line(
                            &key_out,
                            &msg_id_out,
                            &line,
                            &mut streamed_any_delta,
                            &mut assistant_buf,
                            &mut seen_tool_steps,
                        );
                    }
                }
                assistant_buf
            });

            let mut kill_rx = kill_rx;
            let exit_code = tokio::select! {
                status = child.wait() => {
                    status.ok().and_then(|s| s.code()).unwrap_or(0)
                }
                _ = &mut kill_rx => {
                    let _ = child.kill().await;
                    let _ = child.wait().await;
                    0
                }
            };

            let assistant_buf = stdout_task.await.unwrap_or_default();
            let stderr_buf = stderr_task.await.unwrap_or_default();

            let mut inner = runner.inner.lock().unwrap();
            if !assistant_buf.trim().is_empty() {
                if let Some(st) = inner.provider_mut(&key_owned) {
                    st.events.push_back(CliEventItem {
                        kind: "assistant".to_string(),
                        text: assistant_buf,
                        provider: key_owned.clone(),
                        ts: now_ms(),
                        msg_id: Some(msg_id_task.clone()),
                    });
                    while st.events.len() > MAX_EVENTS {
                        st.events.pop_front();
                    }
                }
            }
            if exit_code != 0 && !stderr_buf.trim().is_empty() {
                inner.record_event(&key_owned, "error", truncate_chars(stderr_buf.trim(), 600));
            }
            let cid = if let Some(st) = inner.provider_mut(&key_owned) {
                st.running = false;
                st.kill_tx = None;
                st.conversation_id.clone()
            } else {
                None
            };
            inner.broadcast(
                "done",
                json!({
                    "provider": key_owned,
                    "msgId": msg_id_task,
                    "code": exit_code,
                    "conversationId": cid,
                }),
            );
            inner.broadcast_meta(&key_owned);
        });

        json!({
            "ok": true,
            "msgId": msg_id,
            "provider": key,
            "conversationId": conv_id,
        })
    }

    fn handle_stdout_line(
        &self,
        key: &str,
        msg_id: &str,
        line: &str,
        streamed_any_delta: &mut bool,
        assistant_buf: &mut String,
        seen_tool_steps: &mut HashSet<String>,
    ) {
        let trimmed = line.trim();
        if trimmed.is_empty() {
            return;
        }

        if let Some(rest) = trimmed.strip_prefix("AGY_ERROR:") {
            if let Ok(err_obj) = serde_json::from_str::<Value>(rest.trim()) {
                if let Some(short_err) = err_obj.get("short_error").and_then(|v| v.as_str()) {
                    let mut inner = self.inner.lock().unwrap();
                    inner.record_event(key, "error", short_err.to_string());
                    return;
                }
            }
        }

        if trimmed.starts_with("[agy] ") || trimmed.starts_with("error: ") {
            let mut inner = self.inner.lock().unwrap();
            inner.record_event(key, "status", strip_ansi(trimmed, false));
            return;
        }

        let obj: Value = match serde_json::from_str(trimmed) {
            Ok(v) => v,
            Err(_) => {
                let clean = strip_ansi(trimmed, false);
                if !clean.is_empty() {
                    *streamed_any_delta = true;
                    if !assistant_buf.is_empty() {
                        assistant_buf.push('\n');
                    }
                    assistant_buf.push_str(&clean);
                    let mut inner = self.inner.lock().unwrap();
                    inner.broadcast(
                        "delta",
                        json!({ "provider": key, "msgId": msg_id, "delta": format!("{clean}\n") }),
                    );
                }
                return;
            }
        };

        let mut inner = self.inner.lock().unwrap();
        if key == "agy" {
            let ev = obj.get("event").and_then(|v| v.as_str()).unwrap_or("");
            if ev == "init" {
                if let Some(cid) = obj.get("conversation_id").and_then(|v| v.as_str()) {
                    if let Some(st) = inner.provider_mut(key) {
                        st.conversation_id = Some(cid.to_string());
                    }
                    inner.broadcast_meta(key);
                }
            } else if ev == "step_update" {
                if let Some(su) = obj.get("step_update").and_then(|v| v.as_object()) {
                    if let Some(cid) = su.get("conversation_id").and_then(|v| v.as_str()) {
                        if let Some(st) = inner.provider_mut(key) {
                            if st.conversation_id.is_none() {
                                st.conversation_id = Some(cid.to_string());
                            }
                        }
                    }
                    let delta_text = su
                        .get("text_delta")
                        .or_else(|| su.get("delta"))
                        .and_then(|v| v.as_str())
                        .unwrap_or("");
                    if !delta_text.is_empty() {
                        *streamed_any_delta = true;
                        assistant_buf.push_str(delta_text);
                        inner.broadcast(
                            "delta",
                            json!({ "provider": key, "msgId": msg_id, "delta": delta_text }),
                        );
                    } else if su.get("step_type").and_then(|v| v.as_str()) == Some("tool")
                        || su.get("tool_name").is_some()
                        || su.get("tool_info").is_some()
                    {
                        let t_name = su
                            .get("tool_name")
                            .and_then(|v| v.as_str())
                            .or_else(|| {
                                su.get("tool_info")
                                    .and_then(|ti| ti.get("name"))
                                    .and_then(|v| v.as_str())
                            })
                            .unwrap_or("tool");
                        let step_idx = su
                            .get("step_index")
                            .map(|v| v.to_string())
                            .unwrap_or_default();
                        let dedupe_key = format!("{step_idx}:{t_name}");
                        if seen_tool_steps.insert(dedupe_key) {
                            let params = su
                                .get("tool_info")
                                .and_then(|ti| ti.get("parameters").or_else(|| ti.get("args")));
                            let label = summarize_tool_call(t_name, params);
                            inner.record_event(key, "tool", label);
                        }
                    } else if let Some(st_type) = su.get("step_type").and_then(|v| v.as_str()) {
                        if !matches!(
                            st_type,
                            "user_input" | "agent_response" | "planner_thought" | "thinking"
                        ) {
                            let step_idx = su
                                .get("step_index")
                                .map(|v| v.to_string())
                                .unwrap_or_default();
                            let dedupe_key = format!("{step_idx}:{st_type}");
                            if seen_tool_steps.insert(dedupe_key) {
                                inner.record_event(key, "tool", st_type.to_string());
                            }
                        }
                    }
                }
            } else if ev == "result" {
                if let Some(res) = obj.get("result").and_then(|v| v.as_object()) {
                    if let Some(cid) = res.get("conversation_id").and_then(|v| v.as_str()) {
                        if let Some(st) = inner.provider_mut(key) {
                            st.conversation_id = Some(cid.to_string());
                        }
                    }
                    if !*streamed_any_delta {
                        if let Some(resp) = res.get("response").and_then(|v| v.as_str()).filter(|s| !s.is_empty()) {
                            *assistant_buf = resp.to_string();
                            inner.broadcast(
                                "delta",
                                json!({ "provider": key, "msgId": msg_id, "delta": resp }),
                            );
                            *streamed_any_delta = true;
                        }
                    }
                    let status = res.get("status").and_then(|v| v.as_str()).unwrap_or("");
                    if !status.is_empty() && status != "SUCCESS" {
                        if let Some(err) = res.get("error").and_then(|v| v.as_str()).filter(|s| !s.is_empty()) {
                            inner.record_event(key, "error", err.to_string());
                        }
                    }
                    let mut parts = Vec::new();
                    if let Some(d) = res.get("duration_seconds").and_then(|v| v.as_f64()) {
                        parts.push(format!("{d:.1}s"));
                    }
                    if let Some(t) = res
                        .get("usage")
                        .and_then(|u| u.get("total_tokens"))
                        .and_then(|v| v.as_u64())
                        .filter(|&n| n > 0)
                    {
                        parts.push(format!("{t} tok"));
                    }
                    if !parts.is_empty() {
                        inner.record_event(key, "meta_note", parts.join(" · "));
                    }
                }
            }
        } else {
            // Claude Code CLI stream-json format
            if let Some(sid) = obj.get("session_id").and_then(|v| v.as_str()) {
                if let Some(st) = inner.provider_mut(key) {
                    st.conversation_id = Some(sid.to_string());
                }
            }
            match obj.get("type").and_then(|v| v.as_str()) {
                Some("assistant") => {
                    if let Some(blocks) = obj
                        .get("message")
                        .and_then(|m| m.get("content"))
                        .and_then(|c| c.as_array())
                    {
                        for b in blocks {
                            match b.get("type").and_then(|v| v.as_str()) {
                                Some("text") => {
                                    if let Some(txt) = b.get("text").and_then(|v| v.as_str()).filter(|s| !s.is_empty()) {
                                        *streamed_any_delta = true;
                                        assistant_buf.push_str(txt);
                                        inner.broadcast(
                                            "delta",
                                            json!({ "provider": key, "msgId": msg_id, "delta": txt }),
                                        );
                                    }
                                }
                                Some("tool_use") => {
                                    if let Some(name) = b.get("name").and_then(|v| v.as_str()) {
                                        inner.record_event(key, "tool", name.to_string());
                                    }
                                }
                                _ => {}
                            }
                        }
                    }
                }
                Some("result") => {
                    if !*streamed_any_delta {
                        if let Some(res) = obj.get("result").and_then(|v| v.as_str()).filter(|s| !s.is_empty()) {
                            *assistant_buf = res.to_string();
                            inner.broadcast(
                                "delta",
                                json!({ "provider": key, "msgId": msg_id, "delta": res }),
                            );
                            *streamed_any_delta = true;
                        }
                    }
                    if obj.get("is_error").and_then(|v| v.as_bool()).unwrap_or(false) {
                        if let Some(res) = obj.get("result").and_then(|v| v.as_str()).filter(|s| !s.is_empty()) {
                            inner.record_event(key, "error", res.to_string());
                        }
                    }
                    if let Some(dur_ms) = obj.get("duration_ms").and_then(|v| v.as_f64()) {
                        inner.record_event(key, "meta_note", format!("{:.1}s", dur_ms / 1000.0));
                    }
                }
                _ => {}
            }
        }
    }
}
