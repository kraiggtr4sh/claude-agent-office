# Claude Agent Virtual Office

An indie 2D pixel-art virtual office that visualizes your **Claude Code CLI** sessions and multi-agent subagents working in real time while you vibe code.

Zero external npm dependencies — pure Node.js + HTML5 Canvas pixel art with HiDPI crisp text overlays.

## Features

- **Live Multi-Agent Sync**: Combines a real-time `~/.claude/projects/**/*.jsonl` transcript watcher with lightweight async Claude Code hooks (`SessionStart`, `PreToolUse`, `PostToolUse`, `SubagentStart`, `SubagentStop`, `PermissionRequest`, `Stop`, etc.).
- **Auto-Launch on `claude`**: Automatically starts the background server and opens a clean frameless app window when you start Claude CLI (and avoids opening duplicate windows if one is already open).
- **Indie 2D Pixel Office**:
  - **Dev Bullpen**: 6 dual-monitor desks with animated screens reacting to `Edit`/`Write` (scrolling code), `Bash` (amber terminal), `Read`/`Web` (docs), and errors.
  - **Library**, **War Room (Whiteboard)**, **Server Corner**, and **Cafe & Cozy Lounge** (espresso machine, sofa, retro arcade, and a napping/strolling office cat).
  - **A\* Pathfinding**: Agents and spawned subagents walk in through the front door, navigate around furniture, work at stations, and head to the cafe when idle.
- **Interactive Controls**:
  - **Night (Lo-Fi) / Sunset / Day** lighting themes
  - Optional **8-bit WebAudio SFX**
  - **Demo Team** mode & **+ Agent** spawner
  - Click any pixel agent to open the **Agent Inspector** & live activity feed

## Quick Start

Requires **Node.js 18+**.

```bash
git clone https://github.com/kraiggtr4sh/claude-agent-office.git
cd claude-agent-office
npm start
```

Open `http://127.0.0.1:3847` (or double-click `start-office.bat` on Windows to open a frameless app window).

## Optional: Claude Code CLI Hooks (Realtime + Auto-Launch)

Add these async hooks to `~/.claude/settings.json` (replace `/path/to/claude-agent-office` with your clone path):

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

To temporarily disable auto-opening for a single session:

```bash
AGENT_OFFICE_NO_AUTOOPEN=1 claude
```
