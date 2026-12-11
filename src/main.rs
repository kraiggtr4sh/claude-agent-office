// C:/Users/lamng/claude-agent-office/src/main.rs
// Rust / src/main.rs / rustc 1.98+ / 64-bit / cross-platform
// Unified binary entry point for Agent Virtual Office (server, hooks, auto-launcher, setup).

mod agy_adapter;
mod aquarium;
mod cli_runner;
mod hooks;
mod opencode_adapter;
mod server;
mod setup;
mod state;
mod terminal;
mod usage_tracker;
mod util;
mod watcher;
mod watcher_agy;

use std::env;
use std::process::ExitCode;

fn print_usage() {
    println!(
        "\
Agent Virtual Office (Rust)

Usage:
  agent-office [command] [args...]

Commands:
  serve                         Start the Virtual Office HTTP + SSE server (default)
  emit [EventName]              Emit a Claude Code hook event from stdin
  agy-emit [EventName]          Emit an Antigravity (agy) hook event from stdin (outputs {{}})
  opencode-emit [EventName]     Emit an OpenCode plugin event from stdin (outputs {{}})
  auto-launch [--agy] [--no-session-event]
                                Start server detached, open app window if needed, emit SessionStart
  launch-agy-app [args...]      Launch Agent Virtual Office + Antigravity desktop app
  setup [options]               Install or uninstall Claude Code, Antigravity & OpenCode hooks
  --help, -h                    Show this help message"
    );
}

fn main() -> ExitCode {
    let args: Vec<String> = env::args().skip(1).collect();
    let cmd = args.first().map(|s| s.as_str()).unwrap_or("serve");

    match cmd {
        "emit" => {
            hooks::run_emit(args.get(1).map(|s| s.as_str()));
            ExitCode::SUCCESS
        }
        "agy-emit" => {
            hooks::run_agy_emit(args.get(1).map(|s| s.as_str()));
            ExitCode::SUCCESS
        }
        "opencode-emit" => {
            hooks::run_opencode_emit(args.get(1).map(|s| s.as_str()));
            ExitCode::SUCCESS
        }
        "auto-launch" => {
            let agy_mode = args.iter().any(|a| a == "--agy");
            let skip_session = args.iter().any(|a| a == "--no-session-event");
            hooks::run_auto_launch(agy_mode, skip_session);
            ExitCode::SUCCESS
        }
        "launch-agy-app" => {
            hooks::run_launch_agy_app(&args[1..]);
            ExitCode::SUCCESS
        }
        "setup" => {
            let code = setup::run_setup(&args[1..]);
            ExitCode::from(code as u8)
        }
        "-h" | "--help" | "help" => {
            print_usage();
            ExitCode::SUCCESS
        }
        "serve" => {
            let rt = match tokio::runtime::Builder::new_multi_thread()
                .enable_all()
                .build()
            {
                Ok(rt) => rt,
                Err(e) => {
                    eprintln!("[error] Failed to build Tokio runtime: {e}");
                    return ExitCode::FAILURE;
                }
            };
            if let Err(e) = rt.block_on(server::run_server()) {
                eprintln!("[error] Server terminated: {e}");
                return ExitCode::FAILURE;
            }
            ExitCode::SUCCESS
        }
        other => {
            eprintln!("[error] Unknown command: {other}");
            print_usage();
            ExitCode::FAILURE
        }
    }
}
