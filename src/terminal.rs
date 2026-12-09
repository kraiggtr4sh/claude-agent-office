// C:/Users/lamng/claude-agent-office/src/terminal.rs
// Rust / src/terminal.rs / rustc 1.98+ / 64-bit / cross-platform
// Persistent local shell manager (powershell.exe on Windows, /bin/sh on POSIX) for Studio Console.

use crate::state::SseMessage;
use crate::util::{now_ms, random_hex, resolve_safe_cwd, strip_ansi};
use serde::Serialize;
use serde_json::json;
use std::collections::{HashMap, VecDeque};
use std::process::Stdio;
use std::sync::{Arc, Mutex};
use tokio::io::{AsyncReadExt, AsyncWriteExt};
use tokio::process::{Child, ChildStdin, Command};
use tokio::sync::mpsc;

const MAX_SESSIONS: usize = 3;
const MAX_HISTORY_CHUNKS: usize = 400;
const MAX_INPUT_LEN: usize = 8192;

#[cfg(windows)]
const CREATE_NO_WINDOW: u32 = 0x0800_0000;

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct TermBacklogEntry {
    pub stream: String,
    pub text: String,
    pub ts: u64,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct TermSessionInfo {
    pub id: String,
    pub cwd: String,
    pub alive: bool,
}

struct TermSession {
    id: String,
    cwd: String,
    alive: bool,
    stdin_tx: mpsc::UnboundedSender<String>,
    kill_tx: Option<tokio::sync::oneshot::Sender<()>>,
    clients: Vec<mpsc::UnboundedSender<SseMessage>>,
    backlog: VecDeque<TermBacklogEntry>,
}

struct TermInner {
    sessions: HashMap<String, TermSession>,
    order: VecDeque<String>,
}

pub struct TerminalManager {
    inner: Mutex<TermInner>,
}

impl TerminalManager {
    pub fn new() -> Arc<Self> {
        Arc::new(Self {
            inner: Mutex::new(TermInner {
                sessions: HashMap::new(),
                order: VecDeque::new(),
            }),
        })
    }

    pub fn has_session(&self, id: &str) -> bool {
        self.inner.lock().unwrap().sessions.contains_key(id)
    }

    pub fn get_or_create_default(self: &Arc<Self>, requested_cwd: Option<&str>) -> TermSessionInfo {
        {
            let inner = self.inner.lock().unwrap();
            for s in inner.sessions.values() {
                if s.alive {
                    return TermSessionInfo {
                        id: s.id.clone(),
                        cwd: s.cwd.clone(),
                        alive: s.alive,
                    };
                }
            }
        }
        self.create_session(requested_cwd, Vec::new())
    }

    pub fn create_session(
        self: &Arc<Self>,
        requested_cwd: Option<&str>,
        inherited_clients: Vec<mpsc::UnboundedSender<SseMessage>>,
    ) -> TermSessionInfo {
        let old_to_close = {
            let inner = self.inner.lock().unwrap();
            if inner.sessions.len() >= MAX_SESSIONS {
                inner.order.front().cloned()
            } else {
                None
            }
        };
        if let Some(oldest) = old_to_close {
            self.close_session(&oldest);
        }

        let id = random_hex(12);
        let cwd_path = resolve_safe_cwd(requested_cwd);
        let cwd = cwd_path
            .to_string_lossy()
            .strip_prefix(r"\\?\")
            .unwrap_or(&cwd_path.to_string_lossy())
            .to_string();

        #[cfg(windows)]
        let (bin, args): (&str, &[&str]) = (
            "powershell.exe",
            &["-NoLogo", "-NoExit", "-ExecutionPolicy", "Bypass", "-Command", "-"],
        );
        #[cfg(not(windows))]
        let (bin, args): (&str, &[&str]) = ("/bin/sh", &[]);

        let mut cmd = Command::new(bin);
        cmd.args(args)
            .current_dir(&cwd_path)
            .stdin(Stdio::piped())
            .stdout(Stdio::piped())
            .stderr(Stdio::piped())
            .env("NO_COLOR", "1")
            .env("FORCE_COLOR", "0")
            .env("TERM", "dumb");

        #[cfg(windows)]
        {
            cmd.creation_flags(CREATE_NO_WINDOW);
        }

        let (stdin_tx, mut stdin_rx) = mpsc::unbounded_channel::<String>();
        let (kill_tx, kill_rx) = tokio::sync::oneshot::channel::<()>();

        let spawned = cmd.spawn();
        let alive = spawned.is_ok();

        let shell_label = if cfg!(windows) { "PowerShell" } else { "sh" };
        let mut backlog = VecDeque::new();
        backlog.push_back(TermBacklogEntry {
            stream: "system".to_string(),
            text: format!("Studio Terminal ready ({shell_label}) — {cwd}\n"),
            ts: now_ms(),
        });

        let init_msg = SseMessage {
            event: "init".to_string(),
            data: json!({
                "id": id,
                "cwd": cwd,
                "alive": alive,
                "backlog": backlog,
            })
            .to_string(),
        };

        let mut clients = Vec::new();
        for c in inherited_clients {
            if c.send(init_msg.clone()).is_ok() {
                clients.push(c);
            }
        }

        {
            let mut inner = self.inner.lock().unwrap();
            inner.order.push_back(id.clone());
            inner.sessions.insert(
                id.clone(),
                TermSession {
                    id: id.clone(),
                    cwd: cwd.clone(),
                    alive,
                    stdin_tx: stdin_tx.clone(),
                    kill_tx: Some(kill_tx),
                    clients,
                    backlog,
                },
            );
        }

        match spawned {
            Ok(mut child) => {
                let child_stdin = child.stdin.take();
                let child_stdout = child.stdout.take();
                let child_stderr = child.stderr.take();

                if let Some(mut stdin) = child_stdin {
                    #[cfg(windows)]
                    let _ = stdin_tx.send(
                        "[Console]::OutputEncoding = [System.Text.Encoding]::UTF8; $OutputEncoding = [System.Text.Encoding]::UTF8\n"
                            .to_string(),
                    );
                    tokio::spawn(async move {
                        pump_stdin(&mut stdin, &mut stdin_rx).await;
                    });
                }

                if let Some(mut stdout) = child_stdout {
                    let mgr = Arc::clone(self);
                    let sid = id.clone();
                    tokio::spawn(async move {
                        let mut buf = [0u8; 4096];
                        while let Ok(n) = stdout.read(&mut buf).await {
                            if n == 0 {
                                break;
                            }
                            let text = String::from_utf8_lossy(&buf[..n]).into_owned();
                            mgr.emit(&sid, "stdout", &text);
                        }
                    });
                }

                if let Some(mut stderr) = child_stderr {
                    let mgr = Arc::clone(self);
                    let sid = id.clone();
                    tokio::spawn(async move {
                        let mut buf = [0u8; 4096];
                        while let Ok(n) = stderr.read(&mut buf).await {
                            if n == 0 {
                                break;
                            }
                            let text = String::from_utf8_lossy(&buf[..n]).into_owned();
                            mgr.emit(&sid, "stderr", &text);
                        }
                    });
                }

                let mgr = Arc::clone(self);
                let sid = id.clone();
                tokio::spawn(async move {
                    wait_or_kill_child(child, kill_rx, mgr, sid).await;
                });
            }
            Err(_) => {
                self.emit(&id, "system", "\n[Shell process error]\n");
                self.broadcast(&id, "exit", json!({ "code": 1 }));
            }
        }

        TermSessionInfo { id, cwd, alive }
    }

    fn emit(&self, id: &str, stream: &str, raw_text: &str) {
        let text = strip_ansi(raw_text, true);
        if text.is_empty() {
            return;
        }

        let mut cleaned_lines = Vec::new();
        let mut new_cwds = Vec::new();
        for line in text.split('\n') {
            if let Some(rest) = line.strip_prefix("__AGY_TERM_CWD__:") {
                let next_cwd = rest.trim();
                if !next_cwd.is_empty() {
                    new_cwds.push(next_cwd.to_string());
                }
                continue;
            }
            cleaned_lines.push(line);
        }

        let cleaned = cleaned_lines.join("\n");
        let mut inner = self.inner.lock().unwrap();
        let Some(session) = inner.sessions.get_mut(id) else {
            return;
        };

        for next_cwd in new_cwds {
            session.cwd = next_cwd.clone();
            broadcast_session(session, "cwd", json!({ "cwd": next_cwd }));
        }

        if cleaned.is_empty() {
            return;
        }

        let entry = TermBacklogEntry {
            stream: stream.to_string(),
            text: cleaned,
            ts: now_ms(),
        };
        session.backlog.push_back(entry.clone());
        while session.backlog.len() > MAX_HISTORY_CHUNKS {
            session.backlog.pop_front();
        }
        broadcast_session(session, "output", json!(entry));
    }

    fn broadcast(&self, id: &str, event: &str, data: serde_json::Value) {
        let mut inner = self.inner.lock().unwrap();
        if let Some(session) = inner.sessions.get_mut(id) {
            broadcast_session(session, event, data);
        }
    }

    fn mark_exited(&self, id: &str, code: i32) {
        {
            let mut inner = self.inner.lock().unwrap();
            if let Some(s) = inner.sessions.get_mut(id) {
                s.alive = false;
            } else {
                return;
            }
        }
        self.emit(id, "system", &format!("\n[Shell exited with code {code}]\n"));
        self.broadcast(id, "exit", json!({ "code": code }));
    }

    pub fn attach_client(&self, id: &str) -> Option<mpsc::UnboundedReceiver<SseMessage>> {
        let mut inner = self.inner.lock().unwrap();
        let session = inner.sessions.get_mut(id)?;
        let (tx, rx) = mpsc::unbounded_channel();
        let init = SseMessage {
            event: "init".to_string(),
            data: json!({
                "id": session.id,
                "cwd": session.cwd,
                "alive": session.alive,
                "backlog": session.backlog,
            })
            .to_string(),
        };
        let _ = tx.send(init);
        session.clients.push(tx);
        Some(rx)
    }

    pub fn send_command(&self, id: &str, command: &str) -> Result<(), String> {
        if command.len() > MAX_INPUT_LEN {
            return Err("Invalid command payload".to_string());
        }

        let line = command.replace("\r\n", "\n").replace('\r', "\n");
        let trimmed = line.trim();

        let stdin_tx = {
            let mut inner = self.inner.lock().unwrap();
            let Some(session) = inner.sessions.get_mut(id) else {
                return Err("Terminal session is not running".to_string());
            };
            if !session.alive {
                return Err("Terminal session is not running".to_string());
            }

            let entry = TermBacklogEntry {
                stream: "input".to_string(),
                text: format!("{}> {}\n", session.cwd, trimmed),
                ts: now_ms(),
            };
            session.backlog.push_back(entry.clone());
            while session.backlog.len() > MAX_HISTORY_CHUNKS {
                session.backlog.pop_front();
            }
            broadcast_session(session, "output", json!(entry));

            if trimmed.is_empty() {
                return Ok(());
            }
            session.stdin_tx.clone()
        };

        let wire = if cfg!(windows) {
            format!("{line}\nWrite-Output (\"__AGY_TERM_CWD__:\" + (Get-Location).Path)\n")
        } else {
            format!("{line}\nprintf '__AGY_TERM_CWD__:%s\\n' \"$(pwd)\"\n")
        };

        stdin_tx
            .send(wire)
            .map_err(|_| "Failed to write to terminal".to_string())
    }

    pub fn clear_backlog(&self, id: &str) -> bool {
        let mut inner = self.inner.lock().unwrap();
        let Some(session) = inner.sessions.get_mut(id) else {
            return false;
        };
        session.backlog.clear();
        broadcast_session(session, "cleared", json!({}));
        true
    }

    pub fn restart_session(self: &Arc<Self>, id: &str) -> TermSessionInfo {
        let (cwd, old_clients) = {
            let mut inner = self.inner.lock().unwrap();
            if let Some(mut prev) = inner.sessions.remove(id) {
                inner.order.retain(|x| x != id);
                prev.alive = false;
                if let Some(ktx) = prev.kill_tx.take() {
                    let _ = ktx.send(());
                }
                (Some(prev.cwd), prev.clients)
            } else {
                (None, Vec::new())
            }
        };
        self.create_session(cwd.as_deref(), old_clients)
    }

    pub fn close_session(&self, id: &str) {
        let mut inner = self.inner.lock().unwrap();
        if let Some(mut s) = inner.sessions.remove(id) {
            inner.order.retain(|x| x != id);
            s.alive = false;
            if let Some(ktx) = s.kill_tx.take() {
                let _ = ktx.send(());
            }
            s.clients.clear();
        }
    }

    pub fn close_all(&self) {
        let ids: Vec<String> = self.inner.lock().unwrap().sessions.keys().cloned().collect();
        for id in ids {
            self.close_session(&id);
        }
    }
}

fn broadcast_session(session: &mut TermSession, event: &str, data: serde_json::Value) {
    let msg = SseMessage {
        event: event.to_string(),
        data: data.to_string(),
    };
    session.clients.retain(|tx| tx.send(msg.clone()).is_ok());
}

async fn pump_stdin(stdin: &mut ChildStdin, rx: &mut mpsc::UnboundedReceiver<String>) {
    while let Some(chunk) = rx.recv().await {
        if stdin.write_all(chunk.as_bytes()).await.is_err() {
            break;
        }
        let _ = stdin.flush().await;
    }
}

async fn wait_or_kill_child(
    mut child: Child,
    mut kill_rx: tokio::sync::oneshot::Receiver<()>,
    mgr: Arc<TerminalManager>,
    id: String,
) {
    tokio::select! {
        status = child.wait() => {
            let code = status.ok().and_then(|s| s.code()).unwrap_or(0);
            mgr.mark_exited(&id, code);
        }
        _ = &mut kill_rx => {
            let _ = child.kill().await;
            let _ = child.wait().await;
        }
    }
}
