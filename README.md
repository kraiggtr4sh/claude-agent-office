# Agent Virtual Office

An indie 2D pixel-art virtual office that visualizes your **Claude Code CLI** and **Antigravity (`agy`) CLI** sessions and multi-agent subagents working in real time while you vibe code.

Zero external npm dependencies — pure Node.js + HTML5 Canvas pixel art with HiDPI crisp text overlays.

## Features

- **Dual CLI Support (`CLAUDE` & `AGY` Switcher)**: Switch seamlessly between **Claude Code CLI** and **Antigravity (`agy`) CLI** modes from the top HUD. Combines real-time transcript watchers with lightweight lifecycle hooks.
- **Auto-Launch on `claude` & `agy`**: Automatically starts `server.mjs` silently in the background and opens a single frameless Chrome/Edge app window when you launch your CLI — and avoids opening duplicate windows if one is already connected.
- **6 Role-Themed Pixel Office Wings**:
  - **Design Loft** (Lead / Architect), **Library Nook** (Scout / Research), **Build Bench** (Ops / DevOps), **Indie Studio** (Coders), **Playtest Lab** (QA / Reviewer), and **Coffee Lounge** (espresso bar, sofa, retro arcade, strolling/napping office cat, and aquarium).
  - **A\* Pathfinding & Social Interactions**: Agents walk in through the front door, navigate around furniture, do over-the-shoulder desk pair reviews, gather for Design Loft huddles, wave in hallways, chat in the lounge, and pet the office cat.
- **Studio Group Chat & Agent Inspector**: Live `#agy-studio` / `#claude-studio` team chat with `@mentions`, quick prompts (`STATUS?`, `HUDDLE!`, `COFFEE?`, `SHIP IT!`), typing indicators, plus a toggleable **Activity Log** and click-to-inspect **Agent Inspector**.
- **Interactive Pixel Aquarium**: Click the aquarium in the Coffee Lounge to enter tank view — 14 collectable pixel species, Feed / Bubble Wand / Algae Scrub / Tap cursor tools, LED lighting presets (`Reef`, `Warm`, `Deep`, `Sakura`), toggleable decor, automatic persistence (`data/aquarium.json`), and **+5 coins earned per CLI tool call**.
- **Built-in Studio Console (`Ctrl+\``)**: Slide-up drawer with streaming **AGY CLI** / **Claude CLI** chat tabs and an integrated PowerShell shell.
- **Interactive Controls**: **Night (Lo-Fi) / Sunset / Day** lighting themes, optional **8-bit WebAudio SFX**, **Demo Team** mode, **+ Agent** spawner, and **Huddle** button.

## Quick Start

Requires **Node.js 18+**.

```bash
git clone https://github.com/kraiggtr4sh/claude-agent-office.git
cd claude-agent-office
npm start
```

Open `http://127.0.0.1:3847` in your browser, or double-click `start-office.bat` on Windows to start the background server and open a frameless app window.

---

## Antigravity (`agy`) CLI Setup Guide

### 1. Automatic Transcript Watching (Zero Config)

As soon as the Agent Virtual Office server is running, `watcher-agy.mjs` automatically watches `~/.gemini/antigravity-cli/brain/*/.system_generated/logs/transcript.jsonl` for active `agy` sessions (updated within the last 20 minutes). Just click **AGY** in the top bar and start coding.

### 2. Realtime Lifecycle Hooks (Recommended)

For instant session start, tool completion, and turn-stop updates, add the `agent-office` hook to `~/.gemini/config/hooks.json` (on Windows: `C:\Users\<YourUser>\.gemini\config\hooks.json`).

Replace `/path/to/claude-agent-office` with your clone path (use forward slashes on Windows too, e.g. `C:/Users/<YourUser>/claude-agent-office`):

```json
{
  "agent-office": {
    "SessionStart": [
      {
        "type": "command",
        "command": "node /path/to/claude-agent-office/hooks/agy-emit.mjs SessionStart",
        "timeout": 5
      }
    ],
    "PostToolUse": [
      {
        "matcher": "*",
        "hooks": [
          {
            "type": "command",
            "command": "node /path/to/claude-agent-office/hooks/agy-emit.mjs PostToolUse",
            "timeout": 5
          }
        ]
      }
    ],
    "Stop": [
      {
        "type": "command",
        "command": "node /path/to/claude-agent-office/hooks/agy-emit.mjs Stop",
        "timeout": 5
      }
    ]
  }
}
```

> **Note:** If you already have other hooks in `~/.gemini/config/hooks.json`, merge `"agent-office": { ... }` into the existing top-level JSON object. `hooks/agy-emit.mjs` always outputs `{}` on stdout with a fast 400ms HTTP timeout so `agy` is never blocked or errored when the office server is offline.

### 3. Auto-Launch Office on `agy` (Windows PowerShell)

Antigravity hooks run synchronously once a conversation starts, so the cleanest way to auto-launch the office the moment you run `agy` is a lightweight PowerShell wrapper function in your `$PROFILE`. Passing `--no-session-event` launches the server and window without emitting a duplicate Claude-style `SessionStart` event (your `hooks/agy-emit.mjs` hook handles the real `agy` session).

1. Create your PowerShell profile if it doesn't exist yet, then open it:

   ```powershell
   if (!(Test-Path $PROFILE)) { New-Item -ItemType File -Path $PROFILE -Force }
   notepad $PROFILE
   ```

2. Add this function (replace `C:\path\to\claude-agent-office` with your clone path):

   ```powershell
   # Agent Office: auto-open the pixel office whenever agy starts
   function agy {
       $launcher = 'C:\path\to\claude-agent-office\hooks\auto-launch.mjs'
       if ((Test-Path $launcher) -and (Get-Command node -ErrorAction SilentlyContinue)) {
           Start-Process -FilePath node `
               -ArgumentList "`"$launcher`" --no-session-event" `
               -WorkingDirectory 'C:\path\to\claude-agent-office' `
               -WindowStyle Hidden
       }
       & "$env:LOCALAPPDATA\agy\bin\agy.exe" @args
   }
   ```

   *(If your `agy.exe` lives elsewhere, run `(Get-Command agy -CommandType Application).Source` before adding the function and use that path.)*

3. Reload your profile (or open a new PowerShell window):

   ```powershell
   . $PROFILE
   ```

To skip auto-launching for a single `agy` session:

```powershell
$env:AGENT_OFFICE_NO_AUTOOPEN = "1"; agy; Remove-Item Env:AGENT_OFFICE_NO_AUTOOPEN
```

---

## Claude Code CLI Setup Guide (Realtime Hooks + Auto-Launch)

Claude transcripts under `~/.claude/projects/**/*.jsonl` are watched automatically whenever the server is running.

For real-time hook events **and** automatic server/window launch whenever you run `claude`, add these async hooks to `~/.claude/settings.json` (replace `/path/to/claude-agent-office` with your clone path):

```json
{
  "hooks": {
    "SessionStart": [
      {
        "hooks": [
          {
            "type": "command",
            "command": "node",
            "args": ["/path/to/claude-agent-office/hooks/auto-launch.mjs"],
            "timeout": 8,
            "async": true
          }
        ]
      }
    ],
    "SessionEnd": [
      {
        "hooks": [
          {
            "type": "command",
            "command": "node",
            "args": ["/path/to/claude-agent-office/hooks/emit.mjs", "SessionEnd"],
            "timeout": 3,
            "async": true
          }
        ]
      }
    ],
    "UserPromptSubmit": [
      {
        "hooks": [
          {
            "type": "command",
            "command": "node",
            "args": ["/path/to/claude-agent-office/hooks/emit.mjs", "UserPromptSubmit"],
            "timeout": 3,
            "async": true
          }
        ]
      }
    ],
    "PreToolUse": [
      {
        "hooks": [
          {
            "type": "command",
            "command": "node",
            "args": ["/path/to/claude-agent-office/hooks/emit.mjs", "PreToolUse"],
            "timeout": 3,
            "async": true
          }
        ]
      }
    ],
    "PostToolUse": [
      {
        "hooks": [
          {
            "type": "command",
            "command": "node",
            "args": ["/path/to/claude-agent-office/hooks/emit.mjs", "PostToolUse"],
            "timeout": 3,
            "async": true
          }
        ]
      }
    ],
    "PostToolUseFailure": [
      {
        "hooks": [
          {
            "type": "command",
            "command": "node",
            "args": ["/path/to/claude-agent-office/hooks/emit.mjs", "PostToolUseFailure"],
            "timeout": 3,
            "async": true
          }
        ]
      }
    ],
    "SubagentStart": [
      {
        "hooks": [
          {
            "type": "command",
            "command": "node",
            "args": ["/path/to/claude-agent-office/hooks/emit.mjs", "SubagentStart"],
            "timeout": 3,
            "async": true
          }
        ]
      }
    ],
    "SubagentStop": [
      {
        "hooks": [
          {
            "type": "command",
            "command": "node",
            "args": ["/path/to/claude-agent-office/hooks/emit.mjs", "SubagentStop"],
            "timeout": 3,
            "async": true
          }
        ]
      }
    ],
    "PermissionRequest": [
      {
        "hooks": [
          {
            "type": "command",
            "command": "node",
            "args": ["/path/to/claude-agent-office/hooks/emit.mjs", "PermissionRequest"],
            "timeout": 3,
            "async": true
          }
        ]
      }
    ],
    "Stop": [
      {
        "hooks": [
          {
            "type": "command",
            "command": "node",
            "args": ["/path/to/claude-agent-office/hooks/emit.mjs", "Stop"],
            "timeout": 3,
            "async": true
          }
        ]
      }
    ]
  }
}
```

To temporarily disable auto-opening for a single `claude` session:

```bash
# Bash / zsh
AGENT_OFFICE_NO_AUTOOPEN=1 claude
```

```powershell
# PowerShell
$env:AGENT_OFFICE_NO_AUTOOPEN = "1"; claude; Remove-Item Env:AGENT_OFFICE_NO_AUTOOPEN
```

---

## How Auto-Launch Works & Configuration

`hooks/auto-launch.mjs` coordinates startup safely across both CLIs:

1. Checks `http://127.0.0.1:3847/api/state` to see if the server is already running.
2. Uses a short-lived temp lock file (6s TTL) so concurrent CLI launches never spawn duplicate servers or windows.
3. Starts `server.mjs` silently in the background (`detached`, `windowsHide`) if it is not running yet.
4. Opens a frameless Chrome or Edge `--app` window (Windows; falls back to the default browser) **only** when `connectedClients === 0`.

### Environment Variables

| Variable | Default | Description |
| :--- | :--- | :--- |
| `PORT` | `3847` | Port `server.mjs` listens on (`127.0.0.1`). |
| `AGENT_OFFICE_PORT` | `3847` | Target port used by `hooks/auto-launch.mjs`, `hooks/emit.mjs`, and `hooks/agy-emit.mjs`. |
| `AGENT_OFFICE_NO_AUTOOPEN` | *(unset)* | Set to `1` to prevent `hooks/auto-launch.mjs` from starting the server or opening a window. |

## Project Structure

- `server.mjs` — Local HTTP/SSE server, hook ingestion, demo team simulation, and aquarium persistence
- `watcher.mjs` / `watcher-agy.mjs` — Real-time JSONL transcript watchers for Claude Code CLI and Antigravity (`agy`) CLI
- `agy-adapter.mjs` — Tool and lifecycle payload normalizer for Antigravity hooks and transcripts
- `cli-runner.mjs` / `terminal.mjs` — Built-in streaming CLI chat runner and PowerShell session backend
- `hooks/` — `auto-launch.mjs`, `emit.mjs` (Claude Code), and `agy-emit.mjs` (Antigravity)
- `public/` — 2D pixel office canvas renderer, A\* map, social interaction director, group chat, interactive aquarium, terminal drawer, and pixel-art assets
- `start-office.bat` — One-click Windows launcher for the server and frameless app window
