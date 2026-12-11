# AGENTS.md

Guidelines for coding agents working in `claude-agent-office`.

## Project Overview

**Claude Agent Virtual Office** is a native Rust 2D pixel-art virtual office that visualizes live **Claude Code**, **Antigravity (`agy` CLI, Antigravity 2.0 App, IDE)**, and **OpenCode** sessions and subagents in real time, alongside an interactive pixel aquarium and a built-in Studio Console (streaming AGY/Claude/OpenCode CLI + local shell).

- **Backend & Hooks Runtime:** Rust (`Cargo.toml`, `edition = "2021"`, `tokio` + `axum` + `serde_json`)
- **Binaries:**
  - `target/release/agent-office(.exe)` — unified CLI & HTTP/SSE server (`serve`, `emit`, `agy-emit`, `opencode-emit`, `auto-launch`, `launch-agy-app`, `setup`)
  - `target/release/agent-office-app(.exe)` — Windows GUI-subsystem (`windows_subsystem = "windows"`) zero-console-flash launcher
- **Frontend:** Vanilla ES modules + HTML5 Canvas (`32x20` tile grid at `16px` = `512x320` logical world) + HiDPI text overlays served from `public/`

## Commands & Verification

- **Build release:** `cargo build --release`
- **Start server:** `target/release/agent-office serve` (listening on `http://127.0.0.1:3847`; override port with `PORT` or `AGENT_OFFICE_PORT` for hooks)
- **Windows frameless window:** `start-office.bat` (or `target/release/agent-office-app.exe`)
- **Configure hooks:** `target/release/agent-office setup [--agy | --claude | --all | --uninstall]`
- **Verify:** `cargo check` / `cargo build --release` and validate runtime behavior against `http://127.0.0.1:3847` (`/api/state`, `/api/events`, `/api/usage`, `/api/aquarium`, and live canvas rendering).

## Architecture

### Backend & CLI (`src/`)
- `src/main.rs` — Unified CLI dispatcher (`serve`, `emit`, `agy-emit`, `opencode-emit`, `auto-launch`, `launch-agy-app`, `setup`). Hook subcommands run synchronously on `std` without booting Tokio.
- `src/server.rs` — Loopback Axum HTTP + SSE server (`/api/state`, `/api/events`, `/api/hook`, `/api/usage`, `/api/aquarium*`, `/api/demo/*`, `/api/term/*`, `/api/cli/*`) and static asset serving from `public/`.
- `src/state.rs` — Agent state machine, permanent Resident Makise Kurisu lead, hook & transcript ingestion, demo squad director, and lifecycle sweeper.
- `src/watcher.rs` — Polls `~/.claude/projects/**/*.jsonl` transcripts (active within 20 min) to sync Claude Code sessions and subagents.
- `src/watcher_agy.rs` — Polls `~/.gemini/{antigravity-cli,antigravity,antigravity-ide}/brain/<id>/.system_generated/logs/transcript.jsonl` to sync Antigravity CLI, App, and IDE sessions.
- `src/agy_adapter.rs` — Maps `agy` hook payloads and tool names (`map_agy_tool`) to normalized Claude-compatible events/tools.
- `src/opencode_adapter.rs` — Maps OpenCode plugin payloads and native tool ids to normalized Claude-compatible events/tools.
- `src/usage_tracker.rs` — 24h realtime model token usage tracker across Claude, all Antigravity brain directories, and OpenCode plugin token reports.
- `src/aquarium.rs` — Persistent aquarium state (`data/aquarium.json`, gitignored).
- `src/cli_runner.rs` — Built-in streaming CLI runner for allow-listed `agy`, `claude`, and `opencode` executables (no shell interpolation), streaming SSE events to the Studio Console.
- `src/terminal.rs` — Persistent local shell manager (`powershell.exe` on Windows with `CREATE_NO_WINDOW`, `/bin/sh` on POSIX) backing the Shell tab in the Studio Console.
- `src/hooks.rs` — Synchronous raw-TCP (`Connection: close`) hook emitters (`emit`, `agy-emit`, `opencode-emit`), `auto-launch`, and `launch-agy-app`.
- `src/setup.rs` — 1-click installer/uninstaller writing Rust binary paths into `~/.claude/settings.json` and `~/.gemini/config/hooks.json`, plus the OpenCode bridge plugin under `~/.config/opencode/plugins/agent-office`.
- `src/bin/agent_office_app.rs` — Zero-console-flash GUI launcher binary for desktop shortcuts and `start-office.bat`.

### Frontend (`public/`)
- `public/index.html` & `public/styles.css` — Retro pixel HUD, provider switcher (`CLAUDE` / `AGY`), canvas stage, context-aware sidebar, and Studio Console drawer.
- `public/app.js` — Main client controller: SSE state sync, provider mode switching, agent movement/state machine, click hit-testing, and HUD/sidebar bindings.
- `public/office-map.js` — 6-wing role-themed office layout (`ROOMS`, `PARTITION_WALLS`, `ZONES`, `FURNITURE`) and A* pathfinding.
- `public/renderer.js`, `public/sprites.js`, `public/asset-loader.js` — Canvas rendering, lighting themes, sprite animations, and pixel-art assets under `public/assets/`.
- `public/aquarium.js` — Interactive aquarium scene, fish AI, feeding, growth, and coin rewards (+5 coins per tool execution).
- `public/terminal-ui.js` — Studio Console drawer UI (CLI + Shell tabs, SSE stream handling, resizer).
- `public/sound.js` — WebAudio 8-bit chiptune SFX.

## Conventions & Security Invariants

1. **Preserve Studio Console security guards (`/api/term/*`, `/api/cli/*`):**
   - Server binds only to `127.0.0.1`.
   - All terminal/CLI endpoints must pass `is_authorized_terminal_request` (allow-listed `Host`, constant-time verified ephemeral `HttpOnly; SameSite=Strict` cookie `agent_office_term`, allow-listed `Origin`, and `X-Requested-With: AgentOfficeTerminal` on mutating requests).
   - `src/terminal.rs` and `src/cli_runner.rs` must only spawn fixed allow-listed binaries without shell interpolation and keep `cwd` within the user's home directory.
   - In `public/terminal-ui.js`, render output strictly with DOM APIs (`createElement`, `textContent`, `replaceChildren`) — never `innerHTML`.
2. **Hook safety & reliability:**
   - Hook subcommands must use raw `TcpStream` HTTP/1.1 with `Connection: close` and tight timeouts, swallowing errors silently if the office server is offline.
   - `agent-office agy-emit` and `agent-office auto-launch --agy` must always write `{}` to `stdout` and exit `0` so `agy` is never blocked.
   - `agent-office opencode-emit` must always write `{}` to `stdout` and exit `0`; the OpenCode plugin posts asynchronously with a short abort timeout and swallows failures.
   - Never add a `PreToolUse` hook for `agy` (`agy` treats it as a permission gate).
3. **Triple-provider parity:** Keep `claude`, `agy`, and `opencode` flows consistent across `src/agy_adapter.rs`, `src/opencode_adapter.rs`, `src/state.rs`, `src/watcher.rs`, `src/watcher_agy.rs`, `src/setup.rs`, and `public/app.js`.
