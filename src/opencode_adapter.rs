// C:/Users/lamng/claude-agent-office/src/opencode_adapter.rs
// Rust / src/opencode_adapter.rs / rustc 1.98+ / 64-bit / cross-platform
// Maps OpenCode plugin payloads and native tool ids into normalized Claude-compatible events.

use serde_json::{Map, Value};

pub fn map_opencode_tool_name(raw_name: &str) -> String {
    match raw_name.to_ascii_lowercase().as_str() {
        "bash" | "shell" => "Bash".to_string(),
        "read" | "view" => "Read".to_string(),
        "write" => "Write".to_string(),
        "edit" | "patch" | "apply_patch" | "multiedit" => "Edit".to_string(),
        "grep" => "Grep".to_string(),
        "glob" | "list" | "find" => "Glob".to_string(),
        "webfetch" | "fetch" => "WebFetch".to_string(),
        "websearch" | "search" => "WebSearch".to_string(),
        "task" | "agent" | "subagent" => "Agent".to_string(),
        "todowrite" | "todoread" | "todo" => "TodoWrite".to_string(),
        "skill" => "Skill".to_string(),
        "code" => "Code".to_string(),
        "question" | "ask" => "AskUserQuestion".to_string(),
        other if other.is_empty() => "Tool".to_string(),
        other => format!("{}{}", other[..1].to_ascii_uppercase(), &other[1..]),
    }
}

fn first_string(obj: &Map<String, Value>, keys: &[&str]) -> Option<String> {
    keys.iter().find_map(|k| {
        obj.get(*k)
            .and_then(|v| v.as_str())
            .filter(|s| !s.is_empty())
            .map(|s| s.to_string())
    })
}

pub fn map_opencode_tool_input(raw: Option<&Value>) -> Value {
    let mut input = Map::new();
    let Some(obj) = raw.and_then(|v| v.as_object()) else {
        return Value::Object(input);
    };
    if let Some(path) = first_string(obj, &["filePath", "file_path", "path"]) {
        input.insert("file_path".to_string(), Value::String(path));
    }
    if let Some(cmd) = first_string(obj, &["command", "cmd"]) {
        input.insert("command".to_string(), Value::String(cmd));
    }
    if let Some(pattern) = first_string(obj, &["pattern", "query"]) {
        input.insert("pattern".to_string(), Value::String(pattern));
    }
    if let Some(url) = first_string(obj, &["url"]) {
        input.insert("url".to_string(), Value::String(url));
    }
    if let Some(desc) = first_string(obj, &["description", "prompt", "subagent_type", "agent"]) {
        input.insert("description".to_string(), Value::String(desc));
    }
    if let Some(offset) = obj.get("offset") {
        input.insert("offset".to_string(), offset.clone());
    }
    if let Some(limit) = obj.get("limit") {
        input.insert("limit".to_string(), limit.clone());
    }
    Value::Object(input)
}

pub fn is_opencode_payload(payload: &Value) -> bool {
    let Some(obj) = payload.as_object() else {
        return false;
    };
    if obj.get("_opencode").and_then(|v| v.as_bool()).unwrap_or(false) {
        return true;
    }
    obj.get("provider")
        .and_then(|v| v.as_str())
        .map(|s| s.eq_ignore_ascii_case("opencode"))
        .unwrap_or(false)
}

pub fn normalize_opencode_hook(payload: &Value) -> Value {
    let empty = Map::new();
    let p = payload.as_object().unwrap_or(&empty);

    let hook_event = first_string(p, &["hookEvent", "hook_event", "event"]).unwrap_or_default();
    let session_id =
        first_string(p, &["session_id", "sessionID"]).unwrap_or_else(|| "local-opencode-session".to_string());
    let cwd = first_string(p, &["cwd", "directory"]).unwrap_or_default();

    let mut normalized = Map::new();
    normalized.insert("_opencode".to_string(), Value::Bool(true));
    normalized.insert("provider".to_string(), Value::String("opencode".to_string()));
    normalized.insert("hookEvent".to_string(), Value::String(hook_event));
    normalized.insert("session_id".to_string(), Value::String(session_id));
    normalized.insert("cwd".to_string(), Value::String(cwd));

    if let Some(agent_id) = first_string(p, &["agent_id", "agentID"]) {
        normalized.insert("agent_id".to_string(), Value::String(agent_id));
    }
    if let Some(agent_type) = first_string(p, &["agent_type", "agent"]) {
        normalized.insert("agent_type".to_string(), Value::String(agent_type));
    }
    if let Some(prompt) = first_string(p, &["prompt"]) {
        normalized.insert("prompt".to_string(), Value::String(prompt));
    }
    if let Some(model) = first_string(p, &["model"]) {
        normalized.insert("model".to_string(), Value::String(model));
    }
    if let Some(raw_tool) = first_string(p, &["tool_name", "tool"]) {
        normalized.insert("tool_name".to_string(), Value::String(map_opencode_tool_name(&raw_tool)));
        let input = p.get("tool_input").or_else(|| p.get("input"));
        normalized.insert("tool_input".to_string(), map_opencode_tool_input(input));
    }
    if let Some(err) = first_string(p, &["error"]) {
        normalized.insert("error".to_string(), Value::String(err));
    }
    for key in ["input_tokens", "cache_read_tokens", "cache_write_tokens", "output_tokens"] {
        if let Some(v) = p.get(key) {
            normalized.insert(key.to_string(), v.clone());
        }
    }

    Value::Object(normalized)
}
