// C:/Users/lamng/claude-agent-office/src/watcher_agy.rs
// Rust / src/watcher_agy.rs / rustc 1.98+ / 64-bit / cross-platform
// Polls Antigravity CLI, Antigravity 2.0 App, and Antigravity IDE brain transcripts to sync live sessions.

use crate::agy_adapter::map_agy_tool;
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

struct TranscriptFile {
    path: PathBuf,
    size: u64,
    session_id: String,
}

fn agy_brain_dirs() -> Vec<PathBuf> {
    let gemini = home_dir().join(".gemini");
    vec![
        gemini.join("antigravity-cli").join("brain"),
        gemini.join("antigravity").join("brain"),
        gemini.join("antigravity-ide").join("brain"),
    ]
}

fn discover_transcript_files(dirs: &[PathBuf]) -> Vec<TranscriptFile> {
    let mut results = Vec::new();
    let now = now_ms();
    for brain_dir in dirs {
        let Ok(entries) = fs::read_dir(brain_dir) else {
            continue;
        };
        for entry in entries.flatten() {
            let Ok(ft) = entry.file_type() else {
                continue;
            };
            if !ft.is_dir() {
                continue;
            }
            let session_id = entry.file_name().to_string_lossy().to_string();
            let file_path = entry
                .path()
                .join(".system_generated")
                .join("logs")
                .join("transcript.jsonl");
            if let Ok(meta) = fs::metadata(&file_path) {
                if meta.is_file() && now.saturating_sub(mtime_ms(&meta)) <= ACTIVE_WINDOW_MS {
                    results.push(TranscriptFile {
                        path: file_path,
                        size: meta.len(),
                        session_id,
                    });
                }
            }
        }
    }
    results
}

fn extract_user_prompt(content: Option<&str>) -> String {
    let Some(raw_content) = content.filter(|s| !s.trim().is_empty()) else {
        return "New prompt".to_string();
    };
    let lower = raw_content.to_ascii_lowercase();
    let inner = if let Some(start) = lower.find("<user_request>") {
        let after_start = start + "<user_request>".len();
        if let Some(end_rel) = lower[after_start..].find("</user_request>") {
            &raw_content[after_start..after_start + end_rel]
        } else {
            raw_content
        }
    } else {
        raw_content
    };
    let collapsed: String = inner.split_whitespace().collect::<Vec<_>>().join(" ");
    if collapsed.is_empty() {
        "New prompt".to_string()
    } else {
        truncate_chars(&collapsed, 40)
    }
}

pub struct AgyWatcher {
    brain_dirs: Vec<PathBuf>,
    file_offsets: HashMap<PathBuf, u64>,
    file_buffers: HashMap<PathBuf, String>,
    session_projects: HashMap<String, String>,
    hub: Arc<OfficeHub>,
}

impl AgyWatcher {
    pub fn spawn(hub: Arc<OfficeHub>) {
        let brain_dirs = agy_brain_dirs();
        tokio::spawn(async move {
            let mut watcher = AgyWatcher {
                brain_dirs,
                file_offsets: HashMap::new(),
                file_buffers: HashMap::new(),
                session_projects: HashMap::new(),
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
        let files = discover_transcript_files(&self.brain_dirs);
        for f in files {
            match self.file_offsets.get(&f.path).copied() {
                None => {
                    let start_pos = f.size.saturating_sub(MAX_TAIL_BYTES);
                    self.read_range(&f.path, &f.session_id, start_pos, f.size, is_initial, start_pos > 0);
                    self.file_offsets.insert(f.path, f.size);
                }
                Some(prev) if f.size > prev => {
                    self.read_range(&f.path, &f.session_id, prev, f.size, false, false);
                    self.file_offsets.insert(f.path, f.size);
                }
                Some(prev) if f.size < prev => {
                    self.file_offsets.insert(f.path, f.size);
                }
                _ => {}
            }
        }
    }

    fn read_range(
        &mut self,
        file_path: &Path,
        session_id: &str,
        start: u64,
        end: u64,
        is_replay: bool,
        drop_first_line: bool,
    ) {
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

        for line in to_process {
            let trimmed = line.trim();
            if trimmed.is_empty() {
                continue;
            }
            let Ok(obj) = serde_json::from_str::<Value>(trimmed) else {
                continue;
            };
            self.process_record(&obj, session_id, is_replay);
        }
    }

    fn process_record(&mut self, rec: &Value, session_id: &str, is_replay: bool) {
        let Some(map) = rec.as_object() else {
            return;
        };
        if session_id.is_empty() {
            return;
        }

        if !self.session_projects.contains_key(session_id) {
            if let Some(cwd) = map.get("cwd").and_then(|v| v.as_str()).filter(|s| !s.is_empty()) {
                let base = path_basename(cwd);
                if !base.is_empty() {
                    self.session_projects.insert(session_id.to_string(), base);
                }
            }
        }
        let project = self
            .session_projects
            .get(session_id)
            .cloned()
            .unwrap_or_else(|| "agy".to_string());
        let ts = map
            .get("created_at")
            .and_then(|v| v.as_str())
            .and_then(parse_iso_ms)
            .unwrap_or_else(now_ms);
        let model = map
            .get("model")
            .and_then(|v| v.as_str())
            .map(|s| s.to_string());

        // Detect quota / rate-limit errors in AGY transcripts -> auto-shift to Steins;Gate 0 Beta Worldline!
        let err_text = map
            .get("error")
            .and_then(|v| v.as_str().map(|s| s.to_string()).or_else(|| Some(v.to_string())))
            .or_else(|| map.get("short_error").and_then(|v| v.as_str().map(|s| s.to_string())))
            .unwrap_or_default();
        let content_str = map.get("content").and_then(|v| v.as_str()).unwrap_or("");
        let kind_str = map.get("type").and_then(|v| v.as_str()).unwrap_or("");
        if (!err_text.is_empty() && is_quota_error_text(&err_text))
            || (kind_str.contains("ERROR") && is_quota_error_text(content_str))
        {
            self.hub.handle_transcript_event(TranscriptEvent {
                provider: "agy".to_string(),
                kind: "quota_exhausted".to_string(),
                session_id: session_id.to_string(),
                agent_id: None,
                project: project.clone(),
                model: model.clone(),
                tool: None,
                detail: Some("AGY quota exhausted — Beta Worldline 1.130205".to_string()),
                subagent_type: None,
                ts,
                is_replay,
            });
            return;
        }

        match map.get("type").and_then(|v| v.as_str()) {
            Some("USER_INPUT") => {
                let content = map.get("content").and_then(|v| v.as_str());
                self.hub.handle_transcript_event(TranscriptEvent {
                    provider: "agy".to_string(),
                    kind: "user_prompt".to_string(),
                    session_id: session_id.to_string(),
                    agent_id: None,
                    project,
                    model: None,
                    tool: None,
                    detail: Some(extract_user_prompt(content)),
                    subagent_type: None,
                    ts,
                    is_replay,
                });
            }
            Some("PLANNER_RESPONSE") => {
                if let Some(tool_calls) = map.get("tool_calls").and_then(|v| v.as_array()) {
                    if let Some(last_call) = tool_calls.last() {
                        let name = last_call.get("name").and_then(|v| v.as_str()).unwrap_or("");
                        let (tool, input) = map_agy_tool(name, last_call.get("args"));
                        let detail = summarize_tool_input(&tool, Some(&input), true);
                        self.hub.handle_transcript_event(TranscriptEvent {
                            provider: "agy".to_string(),
                            kind: "tool_use".to_string(),
                            session_id: session_id.to_string(),
                            agent_id: None,
                            project,
                            model,
                            tool: Some(tool),
                            detail: Some(detail),
                            subagent_type: None,
                            ts,
                            is_replay,
                        });
                        return;
                    }
                }

                let has_content = map
                    .get("content")
                    .and_then(|v| v.as_str())
                    .map(|s| !s.trim().is_empty())
                    .unwrap_or(false);
                let has_thinking = map
                    .get("thinking")
                    .and_then(|v| v.as_str())
                    .map(|s| !s.trim().is_empty())
                    .unwrap_or(false);

                if has_content {
                    self.hub.handle_transcript_event(TranscriptEvent {
                        provider: "agy".to_string(),
                        kind: "turn_done".to_string(),
                        session_id: session_id.to_string(),
                        agent_id: None,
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
                        provider: "agy".to_string(),
                        kind: "thinking".to_string(),
                        session_id: session_id.to_string(),
                        agent_id: None,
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
            _ => {
                self.hub.handle_transcript_event(TranscriptEvent {
                    provider: "agy".to_string(),
                    kind: "tool_done".to_string(),
                    session_id: session_id.to_string(),
                    agent_id: None,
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
    }
}
