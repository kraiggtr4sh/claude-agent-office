# Agent Office

A 2D pixel-art virtual office that visualizes your **Claude Code CLI**, **Antigravity (`agy` CLI, App & IDE)**, and **OpenCode** sessions and multi-agent subagents working in real time while you vibe code.

Powered by a **native Rust backend** (`tokio` + `axum`, single compiled executable with millisecond hook startup) and an HTML5 Canvas pixel-art frontend with crisp integer-grid pixel typography (`Press Start 2P` + `VT323`), animated doors, per-room camera zoom, and live toggleable room plugins.

![Agent Office — Full 7-Wing Night Lo-Fi Mode](docs/screenshots/office-night.png)

## Screenshots

| Per-Room Zoom · Future Gadget Lab | Per-Room Zoom · Femme Soule's Bar |
| :---: | :---: |
| ![Future Gadget Lab Zoom](docs/screenshots/office-zoom-lab.png) | ![Femme Soule's Bar Zoom](docs/screenshots/office-zoom-bar.png) |

| Normal Office Mode · AGY Sunset & Group Chat | Interactive Pixel Aquarium |
| :---: | :---: |
| ![Normal Office AGY Sunset](docs/screenshots/office-agy-sunset.png) | ![Interactive Pixel Aquarium](docs/screenshots/aquarium.png) |

## Features

- **Native Rust Server & Instant Hooks (`agent-office`)**: Single compiled binary handles HTTP/SSE serving, transcript watching, 24h model token tracking, Studio Console streaming, hook emission (`emit` / `agy-emit`), and detached auto-launch with zero Node runtime overhead.
- **Tri-Provider Switcher (`CLAUDE` / `AGY` / `OPENCODE`)**: Switch seamlessly between **Claude Code CLI**, **Antigravity (`agy` CLI / App / IDE)**, and **OpenCode** from the 2-tier pixel HUD (`[CLAUDE | AGY | OPENCODE] AGENT OFFICE`). Watches `~/.claude/projects`, `~/.gemini/antigravity-cli/brain`, `~/.gemini/antigravity/brain`, and `~/.gemini/antigravity-ide/brain`.
- **Live Toggleable Room Plugins**:
  - **Steins;Gate Plugin (`S;G: ON / OFF`)**: Live-switches Wing 1 between the **Future Gadget Lab** (Makise Kurisu, Okabe Rintaro, Daru, interactive PhoneWave & Divergence Meter `1.048596% ⇄ 1.130205% β`, voiced Lab Visitors, and animated Hououin Kyouma & Kurisu cutscenes) and a clean **Normal Office** Architect Suite.
  - **Femme Soule's Bar Plugin (`BAR: ON / OFF`)**: Independently expands the east wing into **Femme Soule's Bar** (*Drunken Goddess Reflux*) with an interactive cocktail counter, jukebox, VIP booths, voice clips, and velvet runner entrance. Both plugins can be enabled together or toggled off cleanly.
- **Per-Room Camera Zoom & Animated Doors**:
  - **Smooth Per-Room Zoom**: Glide smoothly into any room via the floating **Room Zoom Bar** (`ALL`, `LAB`/`ARCH`, `LIB`, `BUILD`, `STUDIO`, `QA`, `CAFE`, `BAR`), click any room name plaque on the canvas, double-click inside a room, scroll-wheel zoom + drag-to-pan, or use `0`–`7` and `Esc` hotkeys.
  - **Proximity & Clickable Room Doors**: Sliding glass, timber, cleanroom tech, and swinging speakeasy bar doors automatically open ahead of walking agents and close behind them — or click any door to toggle it with 8-bit chiptune SFX.
- **6–7 Role-Themed Pixel Office Wings**:
  - **Future Gadget Lab / Architect Suite** (Lead / Architect), **Library Nook** (Scout / Research), **Build Bench** (Ops / DevOps), **Indie Studio** (Coders), **Playtest Lab** (QA / Reviewer), **Cafe & Lounge** (espresso bar, sofa, strolling/napping office cat, and aquarium), plus optional **Femme Soule's Bar**.
  - **A\* Pathfinding & Social Interactions**: Agents walk through doors, navigate around furniture, sit naturally in layered office chairs, run over-the-shoulder desk pair reviews, gather for huddles, wave in hallways, chat in the lounge, and pet the office cat.
- **4-Tab Docked Sidebar (`USAGE`, `IN OFFICE`, `CHAT`, `LOG`)**:
  - **Usage**: Realtime 24h per-model token usage, burn rate, and cache-hit breakdown filterable by provider (`ALL`, `CLAUDE`, `GEMINI`, `OPENCODE`).
  - **In Office**: Live agent roster with status pills and a scrollable click-to-inspect **Agent Inspector**.
  - **Chat**: Docked `#studio` team chat with `@mentions` and quick prompts (`STATUS?`, `HUDDLE!`, `COFFEE?`, `SHIP IT!`).
  - **Log**: Chronological tool and activity feed.
- **Interactive Pixel Aquarium**: Click the aquarium in the Cafe Lounge to enter tank view — 14 collectable pixel species, Feed / Bubble Wand / Algae Scrub / Tap cursor tools, LED lighting presets (`Reef`, `Warm`, `Deep`, `Sakura`), toggleable decor, automatic persistence (`data/aquarium.json`), and **+5 coins earned per CLI tool call**.
- **Built-in Studio Console (`Ctrl+\``)**: Slide-up drawer with streaming CLI chat tabs and an integrated local shell protected by loopback-only binding, `HttpOnly; SameSite=Strict` ephemeral cookie, and origin checks.
- **1-Click Setup & Zero-Flash Auto-Launch**: Configures hooks safely for Claude Code and/or Antigravity, starts `agent-office serve` detached in the background, and opens a single frameless Chrome/Edge/Chromium app window (`agent-office-app.exe` on Windows uses the GUI subsystem for zero console-window flash).

---

## 1-Click Setup (Recommended)

Requires **Rust / Cargo** (`rustup.rs`).

```bash
git clone https://github.com/kraiggtr4sh/claude-agent-office.git
cd claude-agent-office
cargo build --release
```

Then run the 1-click installer for your OS:

- **Windows:** Double-click `setup.bat` (or run `target\release\agent-office.exe setup`)
- **macOS / Linux:** Run `./setup.sh` (or run `./target/release/agent-office setup`)

What the installer does:
1. Auto-detects whether **Claude Code** (`~/.claude`) and/or **Antigravity (`agy`)** (`~/.gemini`) are installed (configures both if neither folder exists yet).
2. Safely merges native Rust hook commands + auto-launch into `~/.claude/settings.json` and/or `~/.gemini/config/hooks.json` without overwriting your existing settings.
3. Starts the Rust office server silently in the background and opens a frameless app window at `http://127.0.0.1:3847`.

### Setup Options

```bash
agent-office setup --claude      # Configure Claude Code hooks only
agent-office setup --agy         # Configure Antigravity (agy CLI & App) hooks only
agent-office setup --all         # Configure both CLIs explicitly
agent-office setup --no-launch   # Install hooks without opening the office window
agent-office setup --dry-run     # Preview changes without modifying any files
agent-office setup --uninstall   # Cleanly remove all Agent Office hooks
```

### Run Without Installing Hooks

If you only want passive transcript watching (no hooks modified):

```bash
cargo run --release -- serve
```

Then open `http://127.0.0.1:3847` in your browser, or double-click `start-office.bat` on Windows.

---

## Manual Setup Guides

### Antigravity (`agy` CLI & Antigravity App)

#### 1. Automatic Transcript Watching (Zero Config)

Whenever `agent-office serve` is running, `src/watcher_agy.rs` automatically watches `~/.gemini/{antigravity-cli,antigravity,antigravity-ide}/brain/*/.system_generated/logs/transcript.jsonl` for active sessions (updated within the last 20 minutes). Click **AGY** in the top bar and start coding.

#### 2. Realtime Hooks + Auto-Launch

Add the `"agent-office"` block to `~/.gemini/config/hooks.json` (replace `/path/to/claude-agent-office` with your clone path):

```json
{
  "agent-office": {
    "SessionStart": [
      {
        "type": "command",
        "command": "/path/to/claude-agent-office/target/release/agent-office auto-launch --agy",
        "timeout": 8
      }
    ],
    "PreInvocation": [
      {
        "type": "command",
        "command": "/path/to/claude-agent-office/target/release/agent-office agy-emit PreInvocation",
        "timeout": 3
      }
    ],
    "PostToolUse": [
      {
        "matcher": "*",
        "hooks": [
          {
            "type": "command",
            "command": "/path/to/claude-agent-office/target/release/agent-office agy-emit PostToolUse",
            "timeout": 3
          }
        ]
      }
    ],
    "Stop": [
      {
        "type": "command",
        "command": "/path/to/claude-agent-office/target/release/agent-office agy-emit Stop",
        "timeout": 3
      }
    ]
  }
}
```

> **Important:** Do not add a `PreToolUse` hook for `agy` — `agy` treats `PreToolUse` as a permission gate. `agent-office agy-emit` and `agent-office auto-launch --agy` always write `{}` on stdout and exit `0` so `agy` is never blocked.

<details>
<summary>Optional: Launch the Rust office window immediately when running <code>agy</code> or <code>agyapp</code> in PowerShell</summary>

Add this to your PowerShell `$PROFILE`:

```powershell
$script:AgentOfficeLauncher = 'C:\path\to\claude-agent-office\target\release\agent-office-app.exe'

function agy {
    if ($env:AGENT_OFFICE_NO_AUTOOPEN -ne '1' -and (Test-Path $script:AgentOfficeLauncher)) {
        Start-Process -FilePath $script:AgentOfficeLauncher -WindowStyle Hidden
    }
    & "$env:LOCALAPPDATA\agy\bin\agy.exe" @args
}

function agyapp {
    Start-Process -FilePath $script:AgentOfficeLauncher -ArgumentList (@('--with-agy-app') + $args) -WindowStyle Hidden
}
```

</details>

---

## Keyboard Shortcuts

| Key | Action |
| :--- | :--- |
| `1` – `7` | Smooth camera zoom into each office wing |
| `0` / `Esc` | Reset zoom to full office overview (or exit Aquarium) |
| `+` / `-` / Wheel | Zoom in / out smoothly (drag canvas to pan while zoomed) |
| `Ctrl+\`` | Toggle Built-in Studio Console drawer |

---

## How Auto-Launch Works & Environment Variables

`agent-office auto-launch` coordinates startup safely across CLIs and Antigravity App:

1. Checks `http://127.0.0.1:3847/api/state` over a tight-timeout loopback TCP connection.
2. Uses a short-lived temp lock file (6s TTL) so concurrent launches never spawn duplicate servers or windows.
3. Starts `agent-office serve` detached (`CREATE_NO_WINDOW | DETACHED_PROCESS` on Windows) if not already running.
4. Opens a frameless Chrome, Edge, or Chromium `--app` window **only** when `connectedClients === 0`.

| Variable | Default | Description |
| :--- | :--- | :--- |
| `PORT` | `3847` | Port `agent-office serve` listens on (`127.0.0.1`). |
| `AGENT_OFFICE_PORT` | `3847` | Target port used by hook emitters and `auto-launch`. |
| `AGENT_OFFICE_DIR` | *(auto-detected)* | Optional override for the directory containing `public/` and `data/`. |
| `AGENT_OFFICE_NO_AUTOOPEN` | *(unset)* | Set to `1` to skip auto-starting the server or opening a window. |

## Project Structure

- `Cargo.toml` & `src/` — Native Rust backend and CLI (`main.rs`, `server.rs`, `state.rs`, `watcher.rs`, `watcher_agy.rs`, `usage_tracker.rs`, `agy_adapter.rs`, `opencode_adapter.rs`, `aquarium.rs`, `cli_runner.rs`, `terminal.rs`, `hooks.rs`, `setup.rs`, `util.rs`, and Windows GUI launcher `src/bin/agent_office_app.rs`)
- `public/` — 2D pixel office canvas renderer, per-room camera zoom, animated doors, A\* pathfinding, social interaction director, modular plugins (`public/plugins/steins-gate-plugin.js`, `public/plugins/femme-bar-plugin.js`), docked 4-tab sidebar & group chat, interactive aquarium, Studio Console UI, and pixel-art assets
- `setup.bat` / `setup.sh` — 1-click build & hook installers
- `start-office.bat` — Quick Windows zero-flash launcher
