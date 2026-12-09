// C:/Users/lamng/claude-agent-office/src/agy_adapter.rs
// Rust / src/agy_adapter.rs / rustc 1.98+ / 64-bit / cross-platform
// Maps Antigravity (agy) hook payloads and tool names into normalized Claude-compatible events.

use serde_json::{Map, Value};

pub fn map_agy_tool_name(raw_name: &str) -> String {
    match raw_name {
        "run_command" => "Bash".to_string(),
        "read_file" | "view_file" => "Read".to_string(),
        "write_file" | "write_to_file" => "Write".to_string(),
        "edit_file" | "replace_file_content" | "multi_replace_file_content" => "Edit".to_string(),
        "grep_search" => "Grep".to_string(),
        "find_by_name" | "list_dir" => "Glob".to_string(),
        "search_web" => "WebSearch".to_string(),
        "read_url_content" => "WebFetch".to_string(),
        "invoke_subagent" => "Agent".to_string(),
        "run_workflow" => "Workflow".to_string(),
        "send_message" | "swarm" => "SendMessage".to_string(),
        "ask_question" => "AskUserQuestion".to_string(),
        "exit_plan_mode" => "ExitPlanMode".to_string(),
        "update_steps" => "EnterPlanMode".to_string(),
        other if other.starts_with("browser_") => "WebFetch".to_string(),
        other => other.to_string(),
    }
}

fn unwrap_arg(val: Option<&Value>) -> Option<Value> {
    let v = val?;
    match v {
        Value::String(s) => {
            if s.len() >= 2 && s.starts_with('"') && s.ends_with('"') {
                if let Ok(parsed) = serde_json::from_str::<Value>(s) {
                    return Some(parsed);
                }
                return Some(Value::String(s[1..s.len() - 1].to_string()));
            }
            if s.is_empty() {
                None
            } else {
                Some(Value::String(s.clone()))
            }
        }
        Value::Null => None,
        other => Some(other.clone()),
    }
}

pub fn map_agy_tool(name: &str, args: Option<&Value>) -> (String, Value) {
    let tool = map_agy_tool_name(name);
    let mut input = Map::new();

    if let Some(a) = args.and_then(|v| v.as_object()) {
        if let Some(fp) = unwrap_arg(
            a.get("Path")
                .or_else(|| a.get("AbsolutePath"))
                .or_else(|| a.get("TargetFile")),
        ) {
            input.insert("file_path".to_string(), fp);
        }
        if let Some(cmd) = unwrap_arg(a.get("CommandLine")) {
            input.insert("command".to_string(), cmd);
        }
        if let Some(q) = unwrap_arg(a.get("query")) {
            input.insert("query".to_string(), q);
        }
        if let Some(url) = unwrap_arg(a.get("Url").or_else(|| a.get("url"))) {
            input.insert("url".to_string(), url);
        }
        if let Some(desc) = unwrap_arg(
            a.get("toolSummary")
                .or_else(|| a.get("Role"))
                .or_else(|| a.get("Description")),
        ) {
            input.insert("description".to_string(), desc);
        }
    }

    (tool, Value::Object(input))
}

pub fn is_agy_payload(payload: &Value) -> bool {
    let Some(obj) = payload.as_object() else {
        return false;
    };
    let has_conv = obj
        .get("conversationId")
        .and_then(|v| v.as_str())
        .map(|s| !s.is_empty())
        .unwrap_or(false);
    let has_hook_name = obj
        .get("hookEventName")
        .and_then(|v| v.as_str())
        .map(|s| !s.is_empty())
        .unwrap_or(false);
    has_conv || has_hook_name
}

pub fn normalize_agy_hook(payload: &Value) -> Value {
    let empty = Map::new();
    let p = payload.as_object().unwrap_or(&empty);

    let mut hook_event = p
        .get("hookEvent")
        .and_then(|v| v.as_str())
        .filter(|s| !s.is_empty())
        .or_else(|| p.get("hookEventName").and_then(|v| v.as_str()))
        .unwrap_or("")
        .to_string();

    let has_error = match p.get("error") {
        Some(Value::String(s)) => !s.is_empty(),
        Some(Value::Bool(b)) => *b,
        Some(Value::Null) | None => false,
        Some(_) => true,
    };

    if hook_event == "PostToolUse" && has_error {
        hook_event = "PostToolUseFailure".to_string();
    }

    let mut prompt: Option<String> = None;
    if hook_event == "PreInvocation" {
        let inv_num = p
            .get("invocationNum")
            .and_then(|v| v.as_i64().or_else(|| v.as_str().and_then(|s| s.parse().ok())))
            .unwrap_or(0);
        if inv_num <= 1 {
            hook_event = "UserPromptSubmit".to_string();
            prompt = Some(
                p.get("lastUserInput")
                    .and_then(|v| v.as_str())
                    .unwrap_or("")
                    .to_string(),
            );
        } else {
            hook_event = "Thinking".to_string();
        }
    }

    let session_id = p
        .get("conversationId")
        .and_then(|v| v.as_str())
        .filter(|s| !s.is_empty())
        .unwrap_or("local-session")
        .to_string();

    let cwd = p
        .get("cwd")
        .and_then(|v| v.as_str())
        .filter(|s| !s.is_empty())
        .or_else(|| {
            p.get("workspacePaths")
                .and_then(|v| v.as_array())
                .and_then(|arr| arr.first())
                .and_then(|v| v.as_str())
        })
        .unwrap_or("")
        .to_string();

    let mut normalized = Map::new();
    normalized.insert("hookEvent".to_string(), Value::String(hook_event));
    normalized.insert("session_id".to_string(), Value::String(session_id));
    normalized.insert("cwd".to_string(), Value::String(cwd));
    normalized.insert("_agy".to_string(), Value::Bool(true));

    if let Some(pr) = prompt {
        normalized.insert("prompt".to_string(), Value::String(pr));
    }

    if let Some(tc) = p.get("toolCall").and_then(|v| v.as_object()) {
        let name = tc.get("name").and_then(|v| v.as_str()).unwrap_or("");
        let (tool, input) = map_agy_tool(name, tc.get("args"));
        normalized.insert("tool_name".to_string(), Value::String(tool));
        normalized.insert("tool_input".to_string(), input);
    }

    Value::Object(normalized)
}
