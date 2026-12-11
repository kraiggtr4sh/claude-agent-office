// C:/Users/lamng/claude-agent-office/src/setup.rs
// Rust / src/setup.rs / rustc 1.98+ / 64-bit / cross-platform
// 1-click installer & uninstaller configuring Claude Code and Antigravity (agy) hooks to run the Rust binary.

use crate::hooks::{resolve_server_binary, run_auto_launch};
use crate::util::{home_dir, hook_port, resolve_app_dir, to_posix_path};
use serde_json::{json, Map, Value};
use std::fs;
use std::path::{Path, PathBuf};
use std::process::{Command, Stdio};

#[cfg(windows)]
use std::os::windows::process::CommandExt;
#[cfg(windows)]
const CREATE_NO_WINDOW: u32 = 0x0800_0000;

struct ClaudeEventSpec {
    name: &'static str,
    subcmd: &'static str,
    arg: &'static str,
    timeout: u64,
}

const CLAUDE_EVENTS: &[ClaudeEventSpec] = &[
    ClaudeEventSpec { name: "SessionStart", subcmd: "auto-launch", arg: "", timeout: 8 },
    ClaudeEventSpec { name: "SessionEnd", subcmd: "emit", arg: "SessionEnd", timeout: 3 },
    ClaudeEventSpec { name: "UserPromptSubmit", subcmd: "emit", arg: "UserPromptSubmit", timeout: 3 },
    ClaudeEventSpec { name: "PreToolUse", subcmd: "emit", arg: "PreToolUse", timeout: 3 },
    ClaudeEventSpec { name: "PostToolUse", subcmd: "emit", arg: "PostToolUse", timeout: 3 },
    ClaudeEventSpec { name: "PostToolUseFailure", subcmd: "emit", arg: "PostToolUseFailure", timeout: 3 },
    ClaudeEventSpec { name: "SubagentStart", subcmd: "emit", arg: "SubagentStart", timeout: 3 },
    ClaudeEventSpec { name: "SubagentStop", subcmd: "emit", arg: "SubagentStop", timeout: 3 },
    ClaudeEventSpec { name: "PermissionRequest", subcmd: "emit", arg: "PermissionRequest", timeout: 3 },
    ClaudeEventSpec { name: "Stop", subcmd: "emit", arg: "Stop", timeout: 3 },
];

struct Flags {
    help: bool,
    claude: bool,
    agy: bool,
    opencode: bool,
    all: bool,
    uninstall: bool,
    no_launch: bool,
    dry_run: bool,
}

fn parse_flags(args: &[String]) -> Flags {
    let has = |flag: &str| args.iter().any(|a| a == flag);
    Flags {
        help: has("--help") || has("-h"),
        claude: has("--claude"),
        agy: has("--agy"),
        opencode: has("--opencode"),
        all: has("--all"),
        uninstall: has("--uninstall"),
        no_launch: has("--no-launch"),
        dry_run: has("--dry-run"),
    }
}

fn print_help() {
    println!(
        "\
Agent Virtual Office (Rust) — 1-Click Setup

Usage:
  agent-office setup [options]

Options:
  --claude      Configure Claude Code CLI hooks only (~/.claude/settings.json)
  --agy         Configure Antigravity (agy CLI & App) hooks only (~/.gemini/config/hooks.json)
  --opencode    Install the OpenCode plugin only (~/.config/opencode/plugins/agent-office)
  --all         Configure Claude Code, Antigravity and OpenCode hooks
  --no-launch   Install hooks without starting the server or opening the window
  --uninstall   Remove Agent Virtual Office hooks (leaves all other settings intact)
  --dry-run     Preview planned changes without writing files or launching
  -h, --help    Show this help message"
    );
}

fn format_bin_command(bin_path: &Path, subcmd: &str, extra_arg: &str) -> String {
    let posix = to_posix_path(bin_path);
    let quoted = if posix.contains(char::is_whitespace) {
        format!("\"{posix}\"")
    } else {
        posix
    };
    if extra_arg.is_empty() {
        format!("{quoted} {subcmd}")
    } else {
        format!("{quoted} {subcmd} {extra_arg}")
    }
}

fn command_exists(bin: &str) -> bool {
    let probe = if cfg!(windows) { "where" } else { "which" };
    let mut cmd = Command::new(probe);
    cmd.arg(bin)
        .stdin(Stdio::null())
        .stdout(Stdio::null())
        .stderr(Stdio::null());
    #[cfg(windows)]
    {
        cmd.creation_flags(CREATE_NO_WINDOW);
    }
    cmd.status().map(|s| s.success()).unwrap_or(false)
}

fn read_json_object_safe(file_path: &Path) -> Result<(bool, Map<String, Value>), String> {
    if !file_path.exists() {
        return Ok((false, Map::new()));
    }
    let raw = fs::read_to_string(file_path)
        .map_err(|e| format!("Failed to read {}: {e}", file_path.display()))?;
    let trimmed = raw.trim();
    if trimmed.is_empty() {
        return Ok((true, Map::new()));
    }
    match serde_json::from_str::<Value>(trimmed) {
        Ok(Value::Object(map)) => Ok((true, map)),
        Ok(_) => Err(format!(
            "Invalid JSON in {}: root value must be an object.",
            file_path.display()
        )),
        Err(e) => Err(format!(
            "Invalid JSON in {}: {e}. Fix it manually before running setup.",
            file_path.display()
        )),
    }
}

fn write_json_object(file_path: &Path, data: &Map<String, Value>, dry_run: bool) -> Result<(), String> {
    if dry_run {
        println!("  [dry-run] would write {}", file_path.display());
        return Ok(());
    }
    if let Some(parent) = file_path.parent() {
        fs::create_dir_all(parent)
            .map_err(|e| format!("Failed to create directory {}: {e}", parent.display()))?;
    }
    let mut serialized = serde_json::to_string_pretty(&Value::Object(data.clone()))
        .map_err(|e| format!("Failed to serialize JSON: {e}"))?;
    serialized.push('\n');
    fs::write(file_path, serialized)
        .map_err(|e| format!("Failed to write {}: {e}", file_path.display()))
}

fn is_office_hook_handler(handler: &Value) -> bool {
    let Some(obj) = handler.as_object() else {
        return false;
    };
    let cmd = obj.get("command").and_then(|v| v.as_str()).unwrap_or("");
    let args = obj
        .get("args")
        .and_then(|v| v.as_array())
        .map(|arr| {
            arr.iter()
                .filter_map(|v| v.as_str())
                .collect::<Vec<_>>()
                .join(" ")
        })
        .unwrap_or_default();
    let combined = format!("{cmd} {args}").replace('\\', "/").to_ascii_lowercase();
    combined.contains("hooks/auto-launch.mjs")
        || combined.contains("hooks/emit.mjs")
        || combined.contains("hooks/agy-emit.mjs")
        || combined.contains("agent-office.exe ")
        || combined.contains("/agent-office ")
        || combined.contains("agent-office auto-launch")
        || combined.contains("agent-office emit")
        || combined.contains("agent-office agy-emit")
}

fn strip_office_claude_entries(entries: Option<&Value>) -> Vec<Value> {
    let Some(arr) = entries.and_then(|v| v.as_array()) else {
        return Vec::new();
    };
    let mut cleaned = Vec::new();
    for entry in arr {
        let Some(obj) = entry.as_object() else {
            cleaned.push(entry.clone());
            continue;
        };
        if let Some(hooks_arr) = obj.get("hooks").and_then(|v| v.as_array()) {
            let remaining: Vec<Value> = hooks_arr
                .iter()
                .filter(|h| !is_office_hook_handler(h))
                .cloned()
                .collect();
            if !remaining.is_empty() {
                let mut next = obj.clone();
                next.insert("hooks".to_string(), Value::Array(remaining));
                cleaned.push(Value::Object(next));
            }
            continue;
        }
        if !is_office_hook_handler(entry) {
            cleaned.push(entry.clone());
        }
    }
    cleaned
}

fn install_claude_hooks(settings_path: &Path, bin_path: &Path, dry_run: bool) -> Result<(), String> {
    let (_, mut data) = read_json_object_safe(settings_path)?;
    let mut hooks = data
        .get("hooks")
        .and_then(|v| v.as_object())
        .cloned()
        .unwrap_or_default();

    for ev in CLAUDE_EVENTS {
        let mut existing = strip_office_claude_entries(hooks.get(ev.name));
        existing.push(json!({
            "hooks": [{
                "type": "command",
                "command": format_bin_command(bin_path, ev.subcmd, ev.arg),
                "timeout": ev.timeout,
                "async": true,
            }]
        }));
        hooks.insert(ev.name.to_string(), Value::Array(existing));
    }

    data.insert("hooks".to_string(), Value::Object(hooks));
    write_json_object(settings_path, &data, dry_run)?;
    println!("[ok] Claude Code hooks configured -> {}", settings_path.display());
    Ok(())
}

fn uninstall_claude_hooks(settings_path: &Path, dry_run: bool) -> Result<(), String> {
    if !settings_path.exists() {
        println!("[skip] No Claude settings file at {}", settings_path.display());
        return Ok(());
    }
    let (_, mut data) = read_json_object_safe(settings_path)?;
    let Some(hooks_obj) = data.get("hooks").and_then(|v| v.as_object()).cloned() else {
        println!("[skip] No Claude hooks found in {}", settings_path.display());
        return Ok(());
    };

    let mut next_hooks = Map::new();
    let mut removed_any = false;
    for (event_name, entries) in hooks_obj {
        let before = entries.as_array().map(|a| a.len()).unwrap_or(0);
        let cleaned = strip_office_claude_entries(Some(&entries));
        if cleaned.len() != before {
            removed_any = true;
        }
        if !cleaned.is_empty() {
            next_hooks.insert(event_name, Value::Array(cleaned));
        }
    }

    if !removed_any {
        println!("[skip] No Agent Virtual Office hooks found in {}", settings_path.display());
        return Ok(());
    }

    if next_hooks.is_empty() {
        data.remove("hooks");
    } else {
        data.insert("hooks".to_string(), Value::Object(next_hooks));
    }

    write_json_object(settings_path, &data, dry_run)?;
    println!("[ok] Removed Claude Code hooks <- {}", settings_path.display());
    Ok(())
}

fn build_agy_hooks_block(bin_path: &Path) -> Value {
    json!({
        "SessionStart": [
            {
                "type": "command",
                "command": format_bin_command(bin_path, "auto-launch", "--agy"),
                "timeout": 8
            }
        ],
        "PreInvocation": [
            {
                "type": "command",
                "command": format_bin_command(bin_path, "agy-emit", "PreInvocation"),
                "timeout": 3
            }
        ],
        "PostToolUse": [
            {
                "matcher": "*",
                "hooks": [
                    {
                        "type": "command",
                        "command": format_bin_command(bin_path, "agy-emit", "PostToolUse"),
                        "timeout": 3
                    }
                ]
            }
        ],
        "Stop": [
            {
                "type": "command",
                "command": format_bin_command(bin_path, "agy-emit", "Stop"),
                "timeout": 3
            }
        ]
    })
}

fn install_agy_hooks(hooks_path: &Path, bin_path: &Path, dry_run: bool) -> Result<(), String> {
    let (_, mut data) = read_json_object_safe(hooks_path)?;
    data.insert("agent-office".to_string(), build_agy_hooks_block(bin_path));
    write_json_object(hooks_path, &data, dry_run)?;
    println!("[ok] Antigravity (agy CLI & App) hooks configured -> {}", hooks_path.display());
    Ok(())
}

fn uninstall_agy_hooks(hooks_path: &Path, dry_run: bool) -> Result<(), String> {
    if !hooks_path.exists() {
        println!("[skip] No Antigravity hooks file at {}", hooks_path.display());
        return Ok(());
    }
    let (_, mut data) = read_json_object_safe(hooks_path)?;
    if data.remove("agent-office").is_none() {
        println!("[skip] No Agent Virtual Office hooks found in {}", hooks_path.display());
        return Ok(());
    }
    write_json_object(hooks_path, &data, dry_run)?;
    println!("[ok] Removed Antigravity (agy) hooks <- {}", hooks_path.display());
    Ok(())
}

const OPENCODE_PLUGIN_SOURCE: &str = r#"// Agent Virtual Office bridge for OpenCode.
// Streams session, prompt, tool and token-usage events to the local pixel office.
// The office server is optional: every request fails silently when it is offline.
import { Plugin } from "@opencode/plugin"

const PORT = process.env.AGENT_OFFICE_PORT || process.env.PORT || "3847"
const ENDPOINT = `http://127.0.0.1:${PORT}/api/hook`
const started = new Set<string>()
const models = new Map<string, string>()
const usage = new Map<string, number[]>()

// OpenCode reports models either as a plain id string or as an
// { id, providerID } object depending on the event source.
function modelKey(value: any): string | undefined {
  if (!value) return undefined
  if (typeof value === "string") return value
  if (typeof value.id !== "string") return undefined
  return value.providerID ? `${value.providerID}/${value.id}` : value.id
}

function post(payload: Record<string, unknown>) {
  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), 350)
  fetch(ENDPOINT, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(payload),
    signal: ctrl.signal,
  })
    .catch(() => {})
    .finally(() => clearTimeout(timer))
}

function send(event: string, sessionID: string, cwd?: string, extra: Record<string, unknown> = {}) {
  if (!sessionID) return
  if (!started.has(sessionID)) {
    started.add(sessionID)
    post({ provider: "opencode", hookEvent: "SessionStart", session_id: sessionID, cwd })
  }
  post({ provider: "opencode", hookEvent: event, session_id: sessionID, cwd, ...extra })
}

// Usage deltas that arrived before the session's model was known.
const pending = new Map<string, number[]>()

function addPending(sessionID: string, delta: number[]) {
  const prev = pending.get(sessionID) ?? [0, 0, 0, 0]
  pending.set(sessionID, prev.map((n, i) => n + (delta[i] ?? 0)))
}

function reportUsage(sessionID: string, cwd: string | undefined, model: string, delta: number[]) {
  post({
    provider: "opencode",
    hookEvent: "Usage",
    session_id: sessionID,
    cwd,
    model,
    input_tokens: delta[0],
    cache_read_tokens: delta[1],
    cache_write_tokens: delta[2],
    output_tokens: delta[3],
  })
}

export default Plugin.define({
  id: "agent-office.bridge",
  async setup(ctx: any) {
    const cwd = ctx.location?.directory
    const ac = new AbortController()

    await ctx.session.hook("prompt", (event: any) => {
      const text = event.prompt?.text ?? event.prompt ?? ""
      send("UserPromptSubmit", event.sessionID, cwd, { prompt: String(text) })
    })

    await ctx.tool.hook("execute.before", (event: any) => {
      send("PreToolUse", event.sessionID, cwd, { tool: event.tool, input: event.input })
    })

    await ctx.tool.hook("execute.after", (event: any) => {
      const failed = event.status && event.status !== "completed"
      send(failed ? "PostToolUseFailure" : "PostToolUse", event.sessionID, cwd, {
        tool: event.tool,
        input: event.input,
        error: failed ? String(event.error?.message ?? event.status) : undefined,
      })
    })

    await ctx.session.hook("model.request", (event: any) => {
      const id = modelKey(event.model)
      if (!id) return
      models.set(event.sessionID, id)
      const held = pending.get(event.sessionID)
      if (held) {
        pending.delete(event.sessionID)
        reportUsage(event.sessionID, cwd, id, held)
      }
    })

    void (async () => {
      try {
        for await (const ev of ctx.event.subscribe({ signal: ac.signal })) {
          const event = ev as any
          const data = event.data ?? {}
          const sid = data.sessionID
          if (event.type === "session.created") {
            send("SessionStart", sid, data.location?.directory ?? cwd)
          } else if (event.type === "session.execution.started") {
            send("Thinking", sid, cwd)
          } else if (event.type === "session.execution.succeeded") {
            send("Stop", sid, cwd)
          } else if (event.type === "session.deleted") {
            send("SessionEnd", sid, cwd)
            models.delete(sid)
            usage.delete(sid)
            pending.delete(sid)
          } else if (event.type === "session.usage.updated" && sid) {
            const t = data.tokens ?? {}
            const next = [t.input ?? 0, t.cache?.read ?? 0, t.cache?.write ?? 0, t.output ?? 0]
            const prev = usage.get(sid) ?? [0, 0, 0, 0]
            usage.set(sid, next)
            const delta = next.map((n, i) => Math.max(0, n - (prev[i] ?? 0)))
            if (delta[0] + delta[1] + delta[2] + delta[3] === 0) continue
            // The model is only known once model.request has fired for this
            // session; hold the delta until then instead of "unknown".
            const seen = models.get(sid) ?? modelKey(data.model)
            if (seen) models.set(sid, seen)
            if (seen) reportUsage(sid, cwd, seen, delta)
            else addPending(sid, delta)
          }
        }
      } catch {
        /* aborted on unload */
      }
    })()

    return () => ac.abort()
  },
})
"#;

/// Writes the OpenCode plugin and registers it in the global OpenCode config.
fn install_opencode_plugin(config_path: &Path, plugin_dir: &Path, dry_run: bool) -> Result<(), String> {
    let plugin_file = plugin_dir.join("index.ts");
    if dry_run {
        println!("  [dry-run] would write {}", plugin_file.display());
    } else {
        fs::create_dir_all(plugin_dir)
            .map_err(|e| format!("Failed to create {}: {e}", plugin_dir.display()))?;
        fs::write(&plugin_file, OPENCODE_PLUGIN_SOURCE)
            .map_err(|e| format!("Failed to write {}: {e}", plugin_file.display()))?;
    }

    let (_, mut data) = read_json_object_safe(config_path)?;
    let mut plugins: Vec<Value> = data
        .get("plugins")
        .and_then(|v| v.as_array())
        .map(|arr| {
            arr.iter()
                .filter(|v| v.as_str() != Some("./plugins/agent-office"))
                .cloned()
                .collect()
        })
        .unwrap_or_default();
    plugins.push(Value::String("./plugins/agent-office".to_string()));
    data.insert("plugins".to_string(), Value::Array(plugins));
    write_json_object(config_path, &data, dry_run)?;

    println!("[ok] OpenCode plugin installed -> {}", plugin_dir.display());
    Ok(())
}

fn uninstall_opencode_plugin(config_path: &Path, plugin_dir: &Path, dry_run: bool) -> Result<(), String> {
    if plugin_dir.exists() {
        if dry_run {
            println!("  [dry-run] would remove {}", plugin_dir.display());
        } else {
            fs::remove_dir_all(plugin_dir)
                .map_err(|e| format!("Failed to remove {}: {e}", plugin_dir.display()))?;
        }
        println!("[ok] Removed OpenCode plugin <- {}", plugin_dir.display());
    } else {
        println!("[skip] No OpenCode plugin at {}", plugin_dir.display());
    }

    if !config_path.exists() {
        return Ok(());
    }
    let (_, mut data) = read_json_object_safe(config_path)?;
    let Some(arr) = data.get("plugins").and_then(|v| v.as_array()).cloned() else {
        return Ok(());
    };
    let kept: Vec<Value> = arr
        .into_iter()
        .filter(|v| v.as_str() != Some("./plugins/agent-office"))
        .collect();
    if kept.is_empty() {
        data.remove("plugins");
    } else {
        data.insert("plugins".to_string(), Value::Array(kept));
    }
    write_json_object(config_path, &data, dry_run)?;
    println!("[ok] Unregistered OpenCode plugin <- {}", config_path.display());
    Ok(())
}

fn resolve_targets(
    flags: &Flags,
    claude_dir: &Path,
    gemini_dir: &Path,
    opencode_dir: &Path,
) -> (bool, bool, bool) {
    if flags.all || flags.uninstall {
        if flags.claude || flags.agy || flags.opencode {
            return (flags.claude, flags.agy, flags.opencode);
        }
        return (true, true, true);
    }
    if flags.claude || flags.agy || flags.opencode {
        return (flags.claude, flags.agy, flags.opencode);
    }
    let has_claude = claude_dir.exists() || command_exists("claude");
    let has_agy = gemini_dir.exists() || command_exists("agy");
    let has_opencode = opencode_dir.exists() || command_exists("opencode");
    if !has_claude && !has_agy && !has_opencode {
        return (true, true, true);
    }
    (has_claude, has_agy, has_opencode)
}

pub fn run_setup(args: &[String]) -> i32 {
    let flags = parse_flags(args);
    if flags.help {
        print_help();
        return 0;
    }

    let home = home_dir();
    let app_dir = resolve_app_dir();
    let bin_path: PathBuf = resolve_server_binary();
    let claude_dir = home.join(".claude");
    let claude_settings = claude_dir.join("settings.json");
    let gemini_dir = home.join(".gemini");
    let agy_hooks = gemini_dir.join("config").join("hooks.json");
    let opencode_dir = home.join(".config").join("opencode");
    let opencode_config = opencode_dir.join("opencode.json");
    let opencode_plugin_dir = opencode_dir.join("plugins").join("agent-office");

    println!("=== Agent Virtual Office (Rust) — Setup ===");
    println!("Install path: {}", app_dir.display());
    println!("Binary path:  {}", bin_path.display());

    let (do_claude, do_agy, do_opencode) =
        resolve_targets(&flags, &claude_dir, &gemini_dir, &opencode_dir);

    let res = (|| -> Result<(), String> {
        if flags.uninstall {
            if do_claude {
                uninstall_claude_hooks(&claude_settings, flags.dry_run)?;
            }
            if do_agy {
                uninstall_agy_hooks(&agy_hooks, flags.dry_run)?;
            }
            if do_opencode {
                uninstall_opencode_plugin(&opencode_config, &opencode_plugin_dir, flags.dry_run)?;
            }
            println!("\nDone. Hooks uninstalled cleanly.");
            return Ok(());
        }

        if do_claude {
            install_claude_hooks(&claude_settings, &bin_path, flags.dry_run)?;
        }
        if do_agy {
            install_agy_hooks(&agy_hooks, &bin_path, flags.dry_run)?;
        }
        if do_opencode {
            install_opencode_plugin(&opencode_config, &opencode_plugin_dir, flags.dry_run)?;
        }

        if !flags.no_launch && !flags.dry_run {
            let port = hook_port();
            println!("[launch] Starting Agent Virtual Office at http://127.0.0.1:{port} ...");
            run_auto_launch(false, true);
            println!("[ok] Virtual Office is running at http://127.0.0.1:{port}");
        } else if flags.dry_run {
            println!("  [dry-run] skipped launching server/window");
        }

        println!("\nAll set! Run `claude`, `agy`, Antigravity App, or `opencode` and your pixel agents will walk right in.");
        println!("To undo hooks anytime: {} setup --uninstall", to_posix_path(&bin_path));
        Ok(())
    })();

    match res {
        Ok(()) => 0,
        Err(msg) => {
            eprintln!("[error] {msg}");
            1
        }
    }
}
