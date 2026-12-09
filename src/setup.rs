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
  --all         Configure both Claude Code and Antigravity hooks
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

fn resolve_targets(flags: &Flags, claude_dir: &Path, gemini_dir: &Path) -> (bool, bool) {
    if flags.all || flags.uninstall {
        if flags.claude || flags.agy {
            return (flags.claude, flags.agy);
        }
        return (true, true);
    }
    if flags.claude || flags.agy {
        return (flags.claude, flags.agy);
    }
    let has_claude = claude_dir.exists() || command_exists("claude");
    let has_agy = gemini_dir.exists() || command_exists("agy");
    if !has_claude && !has_agy {
        return (true, true);
    }
    (has_claude, has_agy)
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

    println!("=== Agent Virtual Office (Rust) — Setup ===");
    println!("Install path: {}", app_dir.display());
    println!("Binary path:  {}", bin_path.display());

    let (do_claude, do_agy) = resolve_targets(&flags, &claude_dir, &gemini_dir);

    let res = (|| -> Result<(), String> {
        if flags.uninstall {
            if do_claude {
                uninstall_claude_hooks(&claude_settings, flags.dry_run)?;
            }
            if do_agy {
                uninstall_agy_hooks(&agy_hooks, flags.dry_run)?;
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

        if !flags.no_launch && !flags.dry_run {
            let port = hook_port();
            println!("[launch] Starting Agent Virtual Office at http://127.0.0.1:{port} ...");
            run_auto_launch(false, true);
            println!("[ok] Virtual Office is running at http://127.0.0.1:{port}");
        } else if flags.dry_run {
            println!("  [dry-run] skipped launching server/window");
        }

        println!("\nAll set! Run `claude`, `agy`, or Antigravity App and your pixel agents will walk right in.");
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
