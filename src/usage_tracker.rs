// C:/Users/lamng/claude-agent-office/src/usage_tracker.rs
// Rust / src/usage_tracker.rs / rustc 1.98+ / 64-bit / cross-platform
// Realtime 24h model token usage tracker for Claude Code & Antigravity (CLI, App, IDE).

use crate::state::OfficeHub;
use crate::util::{home_dir, mtime_ms, now_ms, parse_iso_ms, truncate_chars};
use serde::Serialize;
use serde_json::Value;
use std::collections::{HashMap, VecDeque};
use std::fs::{self, File};
use std::io::{Read, Seek, SeekFrom};
use std::path::{Path, PathBuf};
use std::sync::{Arc, Mutex};
use std::time::Duration;

const LOOKBACK_MS: u64 = 24 * 60 * 60 * 1000;
const RATE_WINDOW_MS: u64 = 5 * 60 * 1000;
const ACTIVE_MODEL_MS: u64 = 90 * 1000;
const MAX_INITIAL_BYTES: u64 = 2 * 1024 * 1024;

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ModelUsageView {
    pub provider: String,
    pub model: String,
    pub label: String,
    pub requests: u64,
    pub input_tokens: u64,
    pub cache_read_tokens: u64,
    pub cache_write_tokens: u64,
    pub output_tokens: u64,
    pub total_tokens: u64,
    pub billable_tokens: u64,
    pub last_context_tokens: u64,
    pub cache_hit_rate: u64,
    pub tokens_per_min: u64,
    pub billable_per_min: u64,
    pub last_used_at: u64,
    pub active: bool,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct UsageSummary {
    pub requests: u64,
    pub input_tokens: u64,
    pub cache_read_tokens: u64,
    pub cache_write_tokens: u64,
    pub output_tokens: u64,
    pub total_tokens: u64,
    pub billable_tokens: u64,
    pub tokens_per_min: u64,
    pub active_models: u64,
    pub cache_hit_rate: u64,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct UsageTotals {
    pub all: UsageSummary,
    pub claude: UsageSummary,
    pub agy: UsageSummary,
    pub opencode: UsageSummary,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct UsageSnapshot {
    pub updated_at: u64,
    pub window_hours: u32,
    pub models: Vec<ModelUsageView>,
    pub totals: UsageTotals,
}

struct ModelAgg {
    key: String,
    provider: String,
    model: String,
    label: String,
    requests: u64,
    input_tokens: u64,
    cache_read_tokens: u64,
    cache_write_tokens: u64,
    output_tokens: u64,
    last_context_tokens: u64,
    last_used_at: u64,
}

struct SeenUsage {
    input: u64,
    cache_read: u64,
    cache_write: u64,
    output: u64,
}

struct RateEvent {
    ts: u64,
    model_key: String,
    tokens: u64,
    billable: u64,
}

struct DiscoveredFile {
    path: PathBuf,
    size: u64,
    provider: &'static str,
}

struct UsageInner {
    file_offsets: HashMap<PathBuf, u64>,
    file_buffers: HashMap<PathBuf, String>,
    seen_records: HashMap<String, SeenUsage>,
    seen_order: VecDeque<String>,
    models: HashMap<String, ModelAgg>,
    recent_events: Vec<RateEvent>,
    last_broadcast_at: u64,
    report_seq: u64,
}

pub struct UsageTracker {
    inner: Mutex<UsageInner>,
    claude_dir: PathBuf,
    agy_brain_dirs: Vec<PathBuf>,
}

impl UsageTracker {
    pub fn new() -> Arc<Self> {
        let home = home_dir();
        let gemini = home.join(".gemini");
        Arc::new(Self {
            inner: Mutex::new(UsageInner {
                file_offsets: HashMap::new(),
                file_buffers: HashMap::new(),
                seen_records: HashMap::new(),
                seen_order: VecDeque::new(),
                models: HashMap::new(),
                recent_events: Vec::new(),
                last_broadcast_at: 0,
                report_seq: 0,
            }),
            claude_dir: home.join(".claude").join("projects"),
            agy_brain_dirs: vec![
                gemini.join("antigravity").join("brain"),
                gemini.join("antigravity-cli").join("brain"),
                gemini.join("antigravity-ide").join("brain"),
            ],
        })
    }

    pub fn spawn(self: &Arc<Self>, hub: Arc<OfficeHub>) {
        let tracker = Arc::clone(self);
        tokio::spawn(async move {
            if let Some(snap) = tracker.scan(true) {
                hub.broadcast_json("usage", &snap);
            }
            let mut ticker = tokio::time::interval(Duration::from_millis(2000));
            ticker.tick().await;
            loop {
                ticker.tick().await;
                if let Some(snap) = tracker.scan(false) {
                    hub.broadcast_json("usage", &snap);
                }
            }
        });
    }

    pub fn get_snapshot(&self) -> UsageSnapshot {
        let inner = self.inner.lock().unwrap();
        build_snapshot(&inner)
    }

    /// Records a pre-aggregated token delta pushed by the OpenCode plugin.
    pub fn record_report(
        &self,
        provider: &str,
        model: &str,
        inp: u64,
        cache_read: u64,
        cache_write: u64,
        out: u64,
    ) -> Option<UsageSnapshot> {
        if inp + cache_read + cache_write + out == 0 {
            return None;
        }
        let now = now_ms();
        let mut inner = self.inner.lock().unwrap();
        inner.report_seq += 1;
        let key = format!("{provider}:report:{}", inner.report_seq);
        if !record_usage(
            &mut inner,
            key,
            provider,
            model,
            inp,
            cache_read,
            cache_write,
            out,
            now,
        ) {
            return None;
        }
        let rate_cutoff = now.saturating_sub(RATE_WINDOW_MS);
        inner.recent_events.retain(|e| e.ts >= rate_cutoff);
        inner.last_broadcast_at = now;
        Some(build_snapshot(&inner))
    }

    fn scan(&self, is_initial: bool) -> Option<UsageSnapshot> {
        let now = now_ms();
        let cutoff = now.saturating_sub(LOOKBACK_MS);
        let mut files = Vec::new();
        walk_claude_files(&self.claude_dir, cutoff, &mut files, 0);
        discover_agy_files(&self.agy_brain_dirs, cutoff, &mut files);

        let mut inner = self.inner.lock().unwrap();
        let mut changed = false;

        for f in files {
            match inner.file_offsets.get(&f.path).copied() {
                None => {
                    let start_pos = f.size.saturating_sub(MAX_INITIAL_BYTES);
                    if read_range(&mut inner, &f.path, f.provider, start_pos, f.size, start_pos > 0, cutoff) {
                        changed = true;
                    }
                    inner.file_offsets.insert(f.path, f.size);
                }
                Some(prev) if f.size > prev => {
                    if read_range(&mut inner, &f.path, f.provider, prev, f.size, false, cutoff) {
                        changed = true;
                    }
                    inner.file_offsets.insert(f.path, f.size);
                }
                Some(prev) if f.size < prev => {
                    inner.file_offsets.insert(f.path, f.size);
                }
                _ => {}
            }
        }

        let rate_cutoff = now.saturating_sub(RATE_WINDOW_MS);
        let before_len = inner.recent_events.len();
        if before_len > 0 {
            inner.recent_events.retain(|e| e.ts >= rate_cutoff);
            if inner.recent_events.len() != before_len {
                changed = true;
            }
        }

        if (changed || is_initial) && (is_initial || now.saturating_sub(inner.last_broadcast_at) >= 1000) {
            inner.last_broadcast_at = now;
            return Some(build_snapshot(&inner));
        }
        None
    }
}

fn walk_claude_files(dir: &Path, cutoff_ms: u64, out: &mut Vec<DiscoveredFile>, depth: usize) {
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
            walk_claude_files(&path, cutoff_ms, out, depth + 1);
        } else if ft.is_file() && path.extension().and_then(|e| e.to_str()) == Some("jsonl") {
            if let Ok(meta) = entry.metadata() {
                if mtime_ms(&meta) >= cutoff_ms {
                    out.push(DiscoveredFile {
                        path,
                        size: meta.len(),
                        provider: "claude",
                    });
                }
            }
        }
    }
}

fn discover_agy_files(dirs: &[PathBuf], cutoff_ms: u64, out: &mut Vec<DiscoveredFile>) {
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
            let file_path = entry
                .path()
                .join(".system_generated")
                .join("logs")
                .join("transcript.jsonl");
            if let Ok(meta) = fs::metadata(&file_path) {
                if meta.is_file() && mtime_ms(&meta) >= cutoff_ms {
                    out.push(DiscoveredFile {
                        path: file_path,
                        size: meta.len(),
                        provider: "agy",
                    });
                }
            }
        }
    }
}

fn read_range(
    inner: &mut UsageInner,
    file_path: &Path,
    provider: &str,
    start: u64,
    end: u64,
    drop_first_line: bool,
    cutoff_ms: u64,
) -> bool {
    let len = end.saturating_sub(start) as usize;
    if len == 0 {
        return false;
    }
    let Ok(mut file) = File::open(file_path) else {
        return false;
    };
    if file.seek(SeekFrom::Start(start)).is_err() {
        return false;
    }
    let mut buf = vec![0u8; len];
    let Ok(read_n) = file.read(&mut buf) else {
        return false;
    };
    buf.truncate(read_n);

    let prev_rem = inner.file_buffers.remove(file_path).unwrap_or_default();
    let chunk = format!("{prev_rem}{}", String::from_utf8_lossy(&buf));
    let mut lines: Vec<&str> = chunk.split('\n').collect();
    let remainder = lines.pop().unwrap_or("").to_string();
    inner.file_buffers.insert(file_path.to_path_buf(), remainder);

    let start_idx = if drop_first_line { 1 } else { 0 };
    let file_str = file_path.to_string_lossy();
    let mut changed = false;

    for line in lines.iter().skip(start_idx) {
        let trimmed = line.trim();
        if trimmed.is_empty() {
            continue;
        }
        let Ok(obj) = serde_json::from_str::<Value>(trimmed) else {
            continue;
        };
        if provider == "claude" {
            if process_claude_record(inner, &obj, &file_str, cutoff_ms) {
                changed = true;
            }
        } else if process_agy_record(inner, &obj, &file_str, cutoff_ms) {
            changed = true;
        }
    }
    changed
}

fn process_claude_record(inner: &mut UsageInner, obj: &Value, file_str: &str, cutoff_ms: u64) -> bool {
    if obj.get("type").and_then(|v| v.as_str()) != Some("assistant") {
        return false;
    }
    let Some(msg) = obj.get("message").and_then(|v| v.as_object()) else {
        return false;
    };
    let Some(usage) = msg.get("usage").and_then(|v| v.as_object()) else {
        return false;
    };
    let Some(model) = msg.get("model").and_then(|v| v.as_str()).filter(|s| !s.is_empty()) else {
        return false;
    };
    let ts = obj
        .get("timestamp")
        .and_then(|v| v.as_str())
        .and_then(parse_iso_ms)
        .unwrap_or_else(now_ms);
    if ts < cutoff_ms {
        return false;
    }
    let dedupe_key = if let Some(mid) = msg.get("id").and_then(|v| v.as_str()).filter(|s| !s.is_empty()) {
        format!("claude:{mid}")
    } else if let Some(uuid) = obj.get("uuid").and_then(|v| v.as_str()).filter(|s| !s.is_empty()) {
        format!("claude:{file_str}:{uuid}")
    } else {
        format!("claude:{file_str}:{ts}")
    };

    record_usage(
        inner,
        dedupe_key,
        "claude",
        model,
        json_u64(usage.get("input_tokens")),
        json_u64(usage.get("cache_read_input_tokens")),
        json_u64(usage.get("cache_creation_input_tokens")),
        json_u64(usage.get("output_tokens")),
        ts,
    )
}

fn process_agy_record(inner: &mut UsageInner, rec: &Value, file_str: &str, cutoff_ms: u64) -> bool {
    if rec.get("type").and_then(|v| v.as_str()) != Some("PLANNER_RESPONSE") {
        return false;
    }
    let Some(model) = rec.get("model").and_then(|v| v.as_str()).filter(|s| !s.is_empty()) else {
        return false;
    };
    let ts = rec
        .get("created_at")
        .and_then(|v| v.as_str())
        .and_then(parse_iso_ms)
        .unwrap_or_else(now_ms);
    if ts < cutoff_ms {
        return false;
    }
    let step_key = match rec.get("step_index") {
        Some(Value::Number(n)) => n.to_string(),
        Some(Value::String(s)) if !s.is_empty() => s.clone(),
        _ => ts.to_string(),
    };
    let dedupe_key = format!("agy:{file_str}:{step_key}");

    record_usage(
        inner,
        dedupe_key,
        "agy",
        model,
        json_u64(rec.get("input_tokens")),
        json_u64(rec.get("cache_read_tokens")),
        0,
        json_u64(rec.get("output_tokens")),
        ts,
    )
}

fn json_u64(v: Option<&Value>) -> u64 {
    v.and_then(|val| val.as_u64().or_else(|| val.as_f64().map(|f| f.max(0.0) as u64)))
        .unwrap_or(0)
}

#[allow(clippy::too_many_arguments)]
fn record_usage(
    inner: &mut UsageInner,
    dedupe_key: String,
    provider: &str,
    raw_model: &str,
    inp: u64,
    c_read: u64,
    c_write: u64,
    out: u64,
    event_ts: u64,
) -> bool {
    let model = raw_model.trim();
    if model.is_empty() || inp + c_read + c_write + out == 0 {
        return false;
    }
    let model_key = format!("{provider}:{model}");

    if !inner.models.contains_key(&model_key) {
        inner.models.insert(
            model_key.clone(),
            ModelAgg {
                key: model_key.clone(),
                provider: provider.to_string(),
                model: model.to_string(),
                label: format_model_label(model),
                requests: 0,
                input_tokens: 0,
                cache_read_tokens: 0,
                cache_write_tokens: 0,
                output_tokens: 0,
                last_context_tokens: 0,
                last_used_at: 0,
            },
        );
    }

    if let Some(prev) = inner.seen_records.get_mut(&dedupe_key) {
        let d_in = inp.saturating_sub(prev.input);
        let d_read = c_read.saturating_sub(prev.cache_read);
        let d_write = c_write.saturating_sub(prev.cache_write);
        let d_out = out.saturating_sub(prev.output);
        if d_in + d_read + d_write + d_out == 0 {
            return false;
        }
        prev.input = prev.input.max(inp);
        prev.cache_read = prev.cache_read.max(c_read);
        prev.cache_write = prev.cache_write.max(c_write);
        prev.output = prev.output.max(out);
        let ctx = prev.input + prev.cache_read + prev.cache_write;

        let entry = inner.models.get_mut(&model_key).unwrap();
        entry.input_tokens += d_in;
        entry.cache_read_tokens += d_read;
        entry.cache_write_tokens += d_write;
        entry.output_tokens += d_out;
        if event_ts >= entry.last_used_at {
            entry.last_used_at = event_ts;
            entry.last_context_tokens = ctx;
        }
        inner.recent_events.push(RateEvent {
            ts: event_ts,
            model_key,
            tokens: d_in + d_read + d_write + d_out,
            billable: d_in + d_write + d_out,
        });
        return true;
    }

    inner.seen_records.insert(
        dedupe_key.clone(),
        SeenUsage {
            input: inp,
            cache_read: c_read,
            cache_write: c_write,
            output: out,
        },
    );
    inner.seen_order.push_back(dedupe_key);
    while inner.seen_records.len() > 40_000 {
        if let Some(oldest) = inner.seen_order.pop_front() {
            inner.seen_records.remove(&oldest);
        } else {
            break;
        }
    }

    let entry = inner.models.get_mut(&model_key).unwrap();
    entry.requests += 1;
    entry.input_tokens += inp;
    entry.cache_read_tokens += c_read;
    entry.cache_write_tokens += c_write;
    entry.output_tokens += out;
    if event_ts >= entry.last_used_at {
        entry.last_used_at = event_ts;
        entry.last_context_tokens = inp + c_read + c_write;
    }

    inner.recent_events.push(RateEvent {
        ts: event_ts,
        model_key,
        tokens: inp + c_read + c_write + out,
        billable: inp + c_write + out,
    });
    true
}

fn build_snapshot(inner: &UsageInner) -> UsageSnapshot {
    let now = now_ms();
    let rate_cutoff = now.saturating_sub(RATE_WINDOW_MS);
    let mut rate_by_model: HashMap<&str, u64> = HashMap::new();
    let mut billable_by_model: HashMap<&str, u64> = HashMap::new();

    for ev in &inner.recent_events {
        if ev.ts < rate_cutoff {
            continue;
        }
        *rate_by_model.entry(ev.model_key.as_str()).or_insert(0) += ev.tokens;
        *billable_by_model.entry(ev.model_key.as_str()).or_insert(0) += ev.billable;
    }

    let mut models: Vec<ModelUsageView> = inner
        .models
        .values()
        .map(|m| {
            let total_tokens = m.input_tokens + m.cache_read_tokens + m.cache_write_tokens + m.output_tokens;
            let billable_tokens = m.input_tokens + m.cache_write_tokens + m.output_tokens;
            let prompt_total = m.input_tokens + m.cache_read_tokens + m.cache_write_tokens;
            let cache_hit_rate = if prompt_total > 0 {
                ((m.cache_read_tokens as f64 / prompt_total as f64) * 100.0).round() as u64
            } else {
                0
            };
            let tokens_per_min = ((*rate_by_model.get(m.key.as_str()).unwrap_or(&0) as f64) / 5.0).round() as u64;
            let billable_per_min = ((*billable_by_model.get(m.key.as_str()).unwrap_or(&0) as f64) / 5.0).round() as u64;
            ModelUsageView {
                provider: m.provider.clone(),
                model: m.model.clone(),
                label: m.label.clone(),
                requests: m.requests,
                input_tokens: m.input_tokens,
                cache_read_tokens: m.cache_read_tokens,
                cache_write_tokens: m.cache_write_tokens,
                output_tokens: m.output_tokens,
                total_tokens,
                billable_tokens,
                last_context_tokens: m.last_context_tokens,
                cache_hit_rate,
                tokens_per_min,
                billable_per_min,
                last_used_at: m.last_used_at,
                active: now.saturating_sub(m.last_used_at) <= ACTIVE_MODEL_MS,
            }
        })
        .collect();

    models.sort_by(|a, b| {
        b.active
            .cmp(&a.active)
            .then_with(|| b.total_tokens.cmp(&a.total_tokens))
            .then_with(|| b.last_used_at.cmp(&a.last_used_at))
    });

    let all = summarize(models.iter());
    let claude = summarize(models.iter().filter(|m| m.provider == "claude"));
    let agy = summarize(models.iter().filter(|m| m.provider == "agy"));
    let opencode = summarize(models.iter().filter(|m| m.provider == "opencode"));

    UsageSnapshot {
        updated_at: now,
        window_hours: 24,
        models,
        totals: UsageTotals { all, claude, agy, opencode },
    }
}

fn summarize<'a>(iter: impl Iterator<Item = &'a ModelUsageView>) -> UsageSummary {
    let mut tot = UsageSummary {
        requests: 0,
        input_tokens: 0,
        cache_read_tokens: 0,
        cache_write_tokens: 0,
        output_tokens: 0,
        total_tokens: 0,
        billable_tokens: 0,
        tokens_per_min: 0,
        active_models: 0,
        cache_hit_rate: 0,
    };
    for m in iter {
        tot.requests += m.requests;
        tot.input_tokens += m.input_tokens;
        tot.cache_read_tokens += m.cache_read_tokens;
        tot.cache_write_tokens += m.cache_write_tokens;
        tot.output_tokens += m.output_tokens;
        tot.total_tokens += m.total_tokens;
        tot.billable_tokens += m.billable_tokens;
        tot.tokens_per_min += m.tokens_per_min;
        if m.active {
            tot.active_models += 1;
        }
    }
    let prompt_total = tot.input_tokens + tot.cache_read_tokens + tot.cache_write_tokens;
    tot.cache_hit_rate = if prompt_total > 0 {
        ((tot.cache_read_tokens as f64 / prompt_total as f64) * 100.0).round() as u64
    } else {
        0
    };
    tot
}

fn cap_first(s: &str) -> String {
    let mut chars = s.chars();
    match chars.next() {
        Some(c) => format!("{}{}", c.to_uppercase(), chars.as_str()),
        None => String::new(),
    }
}

fn format_model_label(raw_model: &str) -> String {
    let m = raw_model.trim();
    if m.is_empty() {
        return "Unknown Model".to_string();
    }
    let lower = m.to_ascii_lowercase();
    if lower.contains("claude") {
        let parts: Vec<&str> = lower.split('-').collect();
        let effort = parts
            .last()
            .copied()
            .filter(|p| matches!(*p, "low" | "medium" | "high" | "minimal"))
            .map(cap_first);

        if let Some(pos) = parts.iter().position(|&p| p == "claude") {
            let tail = &parts[pos + 1..];
            // claude-(opus|sonnet|haiku)-(\d+)(?:-(\d+))?
            if tail.len() >= 2 && matches!(tail[0], "opus" | "sonnet" | "haiku") && tail[1].chars().all(|c| c.is_ascii_digit()) {
                let fam = cap_first(tail[0]);
                let ver = if tail.len() >= 3 && tail[2].chars().all(|c| c.is_ascii_digit()) {
                    format!("{}.{}", tail[1], tail[2])
                } else {
                    tail[1].to_string()
                };
                return match effort {
                    Some(ef) => format!("Claude {fam} {ver} ({ef})"),
                    None => format!("Claude {fam} {ver}"),
                };
            }
            // claude-(\d+)-(\d+)-(opus|sonnet|haiku)
            if tail.len() >= 3
                && tail[0].chars().all(|c| c.is_ascii_digit())
                && tail[1].chars().all(|c| c.is_ascii_digit())
                && matches!(tail[2], "opus" | "sonnet" | "haiku")
            {
                let fam = cap_first(tail[2]);
                let base = format!("Claude {fam} {}.{}", tail[0], tail[1]);
                return match effort {
                    Some(ef) => format!("{base} ({ef})"),
                    None => base,
                };
            }
        }
    }

    if lower.starts_with("gemini-") {
        let mut parts: Vec<&str> = m.split('-').collect();
        let effort = parts
            .last()
            .copied()
            .filter(|p| matches!(p.to_ascii_lowercase().as_str(), "low" | "medium" | "high" | "minimal"))
            .map(|_| parts.pop().unwrap());
        let cleaned = parts
            .into_iter()
            .filter(|p| !p.eq_ignore_ascii_case("tiered"))
            .map(cap_first)
            .collect::<Vec<_>>()
            .join(" ");
        return match effort {
            Some(ef) => format!("{cleaned} ({})", cap_first(ef)),
            None => cleaned,
        };
    }

    truncate_chars(m, 32)
}
