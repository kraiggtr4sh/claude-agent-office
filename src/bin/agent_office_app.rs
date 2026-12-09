// C:/Users/lamng/claude-agent-office/src/bin/agent_office_app.rs
// Rust / src/bin/agent_office_app.rs / rustc 1.98+ / 64-bit / Windows GUI-subsystem launcher
// Zero-console-flash launcher for Agent Virtual Office and Antigravity desktop app shortcuts.

#![cfg_attr(target_os = "windows", windows_subsystem = "windows")]

use std::env;
use std::path::PathBuf;
use std::process::{Command, Stdio};

#[cfg(windows)]
use std::os::windows::process::CommandExt;
#[cfg(windows)]
const CREATE_NO_WINDOW: u32 = 0x0800_0000;
#[cfg(windows)]
const DETACHED_PROCESS: u32 = 0x0000_0008;

fn sibling_agent_office() -> PathBuf {
    let exe_name = if cfg!(windows) {
        "agent-office.exe"
    } else {
        "agent-office"
    };
    if let Ok(exe) = env::current_exe() {
        if let Some(dir) = exe.parent() {
            let cand = dir.join(exe_name);
            if cand.is_file() {
                return cand;
            }
        }
    }
    PathBuf::from(exe_name)
}

fn main() {
    let args: Vec<String> = env::args().skip(1).collect();
    let with_agy_app = args.first().map(|s| s.as_str()) == Some("--with-agy-app");
    let cli = sibling_agent_office();

    let mut cmd = Command::new(cli);
    if with_agy_app {
        cmd.arg("launch-agy-app");
        for a in args.iter().skip(1) {
            cmd.arg(a);
        }
    } else {
        cmd.args(["auto-launch", "--no-session-event"]);
    }

    cmd.stdin(Stdio::null())
        .stdout(Stdio::null())
        .stderr(Stdio::null());

    #[cfg(windows)]
    {
        cmd.creation_flags(CREATE_NO_WINDOW | DETACHED_PROCESS);
    }

    let _ = cmd.spawn();
}
