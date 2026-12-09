// C:/Users/lamng/claude-agent-office/src/watcher.rs
// Rust / src/watcher.rs / rustc 1.98+ / 64-bit / cross-platform
// Polls ~/.claude/projects/**/*.jsonl transcripts to sync live Claude Code sessions and subagents.

use crate::state::{is_quota_error_text, OfficeHub, TranscriptEvent};
use crate::util::{home_dir, mtime_ms, now_ms, parse_iso_ms, path_basename, summarize_tool_input, truncate_chars};
use serde_json::Value;
use std::collections::HashMap;
use std::fs::{self, File};
use std::io::{Read, Seek, SeekFrom};
use std::path::{Path, PathBuf};
use std::sync::Arc;
use std::time::Duration;

const ACTIVE_WINDOW_MS: u64 = 20 * 60 * 1000;
const MAX_TAIL_BYTES: u64 = 64 * 1024;

struct FileEntry {
    path: PathBuf,
    size: u64,
}

fn walk_jsonl_files(dir: &Path, now: u64, out: &mut Vec<FileEntry>, depth: usize) {
    if depth > 4 {
        return;
    }
    let Ok(entries) = fs::read_dir(dir) else {
        return;
    };
    for entry in entries.flatten() {
        let path = entry.path();
        let Ok(ft) = entry.file_type() else {
            continue;
        };
        if ft.is_dir() {
            if entry.file_name() == "memory" {
                continue;
            }
            walk_jsonl_files(&path, now, out, depth + 1);
        } else if ft.is_file() {
            if path.extension().and_then(|e| e.to_str()) == Some("jsonl") {
                if let Ok(meta) = entry.metadata() {
                    if now.saturating_sub(mtime_ms(&meta)) <= ACTIVE_WINDOW_MS {
                        out.push(FileEntry {
                            path,
                            size: meta.len(),
                        });
                    }
                }
            }
        }
    }
}

pub struct ClaudeWatcher {
    projects_dir: PathBuf,
    file_offsets: HashMap<PathBuf, u64>,
    file_buffers: HashMap<PathBuf, String>,
    hub: Arc<OfficeHub>,
}

impl ClaudeWatcher {
    pub fn spawn(hub: Arc<OfficeHub>) {
        let projects_dir = home_dir().join(".claude").join("projects");
        tokio::spawn(async move {
            let mut watcher = ClaudeWatcher {
                projects_dir,
                file_offsets: HashMap::new(),
                file_buffers: HashMap::new(),
                hub,
            };
            watcher.scan(true);
            let mut ticker = tokio::time::interval(Duration::from_millis(1500));
            ticker.tick().await;
            loop {
                ticker.tick().await;
                watcher.scan(false);
            }
        });
    }

    fn scan(&mut self, is_initial: bool) {
        let mut files = Vec::new();
        walk_jsonl_files(&self.projects_dir, now_ms(), &mut files, 0);

        for f in files {
            match self.file_offsets.get(&f.path).copied() {
                None => {
                    let start_pos = f.size.saturating_sub(MAX_TAIL_BYTES);
                    self.read_range(&f.path, start_pos, f.size, is_initial, start_pos > 0);
                    self.file_offsets.insert(f.path, f.size);
                }
                Some(prev) if f.size > prev => {
                    self.read_range(&f.path, prev, f.size, false, false);
                    self.file_offsets.insert(f.path, f.size);
                }
                Some(prev) if f.size < prev => {
                    self.file_offsets.insert(f.path, f.size);
                }
                _ => {}
            }
        }
    }

    fn read_range(&mut self, file_path: &Path, start: u64, end: u64, is_replay: bool, drop_first_line: bool) {
        let len = end.saturating_sub(start) as usize;
        if len == 0 {
            return;
        }
        let Ok(mut file) = File::open(file_path) else {
            return;
        };
        if file.seek(SeekFrom::Start(start)).is_err() {
            return;
        }
        let mut buf = vec![0u8; len];
        let Ok(read_n) = file.read(&mut buf) else {
            return;
        };
        buf.truncate(read_n);

        let prev_rem = self.file_buffers.remove(file_path).unwrap_or_default();
        let chunk = format!("{prev_rem}{}", String::from_utf8_lossy(&buf));
        let mut lines: Vec<&str> = chunk.split('\n').collect();
        let remainder = lines.pop().unwrap_or("").to_string();
        self.file_buffers.insert(file_path.to_path_buf(), remainder);

        let start_idx = if drop_first_line { 1 } else { 0 };
        let relevant = if start_idx < lines.len() { &lines[start_idx..] } else { &[] };
        let to_process = if is_replay && relevant.len() > 30 {
            &relevant[relevant.len() - 30..]
        } else {
            relevant
        };

        let path_lower = file_path.to_string_lossy().to_ascii_lowercase().replace('\\', "/");
        let is_subagent_path = path_lower.contains("/subagents/");
        let base_name = file_path
            .file_stem()
            .and_then(|s| s.to_str())
            .unwrap_or("")
            .to_string();

        let project_folder = {
            let parent = if is_subagent_path {
                file_path
                    .parent()
                    .and_then(|p| p.parent())
                    .and_then(|p| p.parent())
            } else {
                file_path.parent()
            };
            parent
                .and_then(|p| p.file_name())
                .and_then(|s| s.to_str())
                .unwrap_or("Workspace")
                .to_string()
        };

        for line in to_process {
            let trimmed = line.trim();
            if trimmed.is_empty() {
                continue;
            }
            let Ok(obj) = serde_json::from_str::<Value>(trimmed) else {
                continue;
            };
            self.process_record(&obj, is_subagent_path, &base_name, &project_folder, is_replay);
        }
    }

    fn process_record(
        &self,
        obj: &Value,
        is_subagent_path: bool,
        base_name: &str,
        project_folder: &str,
        is_replay: bool,
    ) {
        let Some(map) = obj.as_object() else {
            return;
        };
        let session_id = map
            .get("sessionId")
            .and_then(|v| v.as_str())
            .filter(|s| !s.is_empty())
            .unwrap_or(base_name)
            .to_string();
        if session_id.is_empty() {
            return;
        }

        let agent_id = map
            .get("agentId")
            .and_then(|v| v.as_str())
            .filter(|s| !s.is_empty())
            .map(|s| s.to_string())
            .or_else(|| is_subagent_path.then(|| base_name.to_string()));

        let cwd = map.get("cwd").and_then(|v| v.as_str()).unwrap_or("");
        let project = if !cwd.is_empty() {
            path_basename(cwd)
        } else {
            strip_windows_user_prefix(project_folder)
        };

        let ts = map
            .get("timestamp")
            .and_then(|v| v.as_str())
            .and_then(parse_iso_ms)
            .unwrap_or_else(now_ms);

        // Detect Claude API quota / rate-limit errors -> auto-shift to Steins;Gate 0 Beta Worldline!
        let is_api_err = map.get("isApiErrorMessage").and_then(|v| v.as_bool()).unwrap_or(false);
        let raw_err = map
            .get("error")
            .map(|v| v.to_string())
            .unwrap_or_default();
        if is_api_err || (!raw_err.is_empty() && is_quota_error_text(&raw_err)) {
            let text_blob = format!("{} {}", raw_err, map.get("message").map(|v| v.to_string()).unwrap_or_default());
            if is_quota_error_text(&text_blob) {
                self.hub.handle_transcript_event(TranscriptEvent {
                    provider: "claude".to_string(),
                    kind: "quota_exhausted".to_string(),
                    session_id,
                    agent_id,
                    project,
                    model: None,
                    tool: None,
                    detail: Some("Claude quota exhausted — Beta Worldline 1.130205".to_string()),
                    subagent_type: None,
                    ts,
                    is_replay,
                });
                return;
            }
        }

        match map.get("type").and_then(|v| v.as_str()) {
            Some("user") => {
                let content = map.get("message").and_then(|m| m.get("content"));
                if let Some(arr) = content.and_then(|c| c.as_array()) {
                    let has_tool_result = arr
                        .iter()
                        .any(|c| c.get("type").and_then(|v| v.as_str()) == Some("tool_result"));
                    if has_tool_result {
                        self.hub.handle_transcript_event(TranscriptEvent {
                            provider: "claude".to_string(),
                            kind: "tool_done".to_string(),
                            session_id,
                            agent_id,
                            project,
                            model: None,
                            tool: None,
                            detail: None,
                            subagent_type: None,
                            ts,
                            is_replay,
                        });
                        return;
                    }
                }
                let detail = content
                    .and_then(|c| c.as_str())
                    .map(|s| truncate_chars(s, 40))
                    .filter(|s| !s.is_empty())
                    .unwrap_or_else(|| "New prompt".to_string());
                self.hub.handle_transcript_event(TranscriptEvent {
                    provider: "claude".to_string(),
                    kind: "user_prompt".to_string(),
                    session_id,
                    agent_id,
                    project,
                    model: None,
                    tool: None,
                    detail: Some(detail),
                    subagent_type: None,
                    ts,
                    is_replay,
                });
            }
            Some("assistant") => {
                let Some(msg) = map.get("message").and_then(|m| m.as_object()) else {
                    return;
                };
                let model = msg
                    .get("model")
                    .and_then(|v| v.as_str())
                    .map(|s| s.to_string());
                let content = msg
                    .get("content")
                    .and_then(|v| v.as_array())
                    .map(|a| a.as_slice())
                    .unwrap_or(&[]);

                let tool_uses: Vec<&Value> = content
                    .iter()
                    .filter(|c| c.get("type").and_then(|v| v.as_str()) == Some("tool_use"))
                    .collect();

                if let Some(last_tool) = tool_uses.last() {
                    let name = last_tool
                        .get("name")
                        .and_then(|v| v.as_str())
                        .unwrap_or("Tool")
                        .to_string();
                    let input = last_tool.get("input");
                    let detail = summarize_tool_input(&name, input, true);
                    let subagent_type = if name == "Agent" {
                        input
                            .and_then(|i| i.get("subagent_type"))
                            .and_then(|v| v.as_str())
                            .map(|s| s.to_string())
                    } else {
                        None
                    };
                    self.hub.handle_transcript_event(TranscriptEvent {
                        provider: "claude".to_string(),
                        kind: "tool_use".to_string(),
                        session_id,
                        agent_id,
                        project,
                        model,
                        tool: Some(name),
                        detail: Some(detail),
                        subagent_type,
                        ts,
                        is_replay,
                    });
                    return;
                }

                let has_thinking = content
                    .iter()
                    .any(|c| c.get("type").and_then(|v| v.as_str()) == Some("thinking"));
                let has_text = content.iter().any(|c| {
                    c.get("type").and_then(|v| v.as_str()) == Some("text")
                        && c.get("text")
                            .and_then(|v| v.as_str())
                            .map(|s| !s.trim().is_empty())
                            .unwrap_or(false)
                });
                let stop_reason = msg.get("stop_reason").and_then(|v| v.as_str());

                if has_text && stop_reason == Some("end_turn") {
                    self.hub.handle_transcript_event(TranscriptEvent {
                        provider: "claude".to_string(),
                        kind: "turn_done".to_string(),
                        session_id,
                        agent_id,
                        project,
                        model,
                        tool: None,
                        detail: None,
                        subagent_type: None,
                        ts,
                        is_replay,
                    });
                } else if has_thinking {
                    self.hub.handle_transcript_event(TranscriptEvent {
                        provider: "claude".to_string(),
                        kind: "thinking".to_string(),
                        session_id,
                        agent_id,
                        project,
                        model,
                        tool: None,
                        detail: None,
                        subagent_type: None,
                        ts,
                        is_replay,
                    });
                }
            }
            _ => {}
        }
    }
}

fn strip_windows_user_prefix(folder: &str) -> String {
    let lower = folder.to_ascii_lowercase();
    if lower.starts_with("c--users-") {
        let rest = &folder["c--users-".len()..];
        if let Some(dash) = rest.find('-') {
            let after = &rest[dash + 1..];
            if !after.is_empty() {
                return after.to_string();
            }
        }
        return "Workspace".to_string();
    }
    if folder.is_empty() {
        "Workspace".to_string()
    } else {
        folder.to_string()
    }
}
