# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

@AGENTS.md

The imported `AGENTS.md` covers the project overview, commands, file-by-file architecture, and security invariants. Notes below add what it does not cover.

## Development loop

- No test suite exists (no `#[test]` modules, no JS tests). Verification is `cargo check` / `cargo build --release` plus exercising the running server.
- `public/` is read from disk at request time (`src/server.rs` resolves files under the canonicalized `public_dir`, rejecting paths that escape it). Frontend edits need only a browser reload; Rust edits need a rebuild and server restart.
- The app directory containing `public/` and `data/` is auto-detected in `src/util.rs`; override with `AGENT_OFFICE_DIR`.
- Quick server without installing hooks: `cargo run --release -- serve`. `setup --dry-run` previews hook config changes without writing files.

## Data flow

Two ingestion paths feed one shared state hub (`OfficeHub` in `src/state.rs`):

1. **Hooks:** `agent-office emit` / `agy-emit` POST to `/api/hook` → `OfficeHub::handle_hook_payload` (agy payloads normalized via `src/agy_adapter.rs`).
2. **Transcript polling:** `src/watcher.rs` and `src/watcher_agy.rs` → `OfficeHub::handle_transcript_event`.

The hub broadcasts over a single SSE stream (`/api/events`) with three named events: `state` (full `OfficeSnapshot`), `aquarium`, and `usage` (from `src/usage_tracker.rs`). `public/app.js` subscribes to these and drives every other frontend module (renderer, interactions, group chat, aquarium, arcade, cutscenes). Tool names map to agent status/activity in `map_tool_status` (`src/state.rs`). When you add a tool or event type, update both providers' paths (see dual-provider parity in `AGENTS.md`).

The snapshot also carries a "worldline" theme (`sg` / `sg0`, set via `/api/worldline`, `OfficeHub::set_worldline`). It ties into the Steins;Gate lab-member characters, the visitors (`public/lab-visitors.js`), and the cutscenes (`public/kurisu-cutscene.js`, `public/kyouma-cutscene.js`).

## Legacy Node implementation

The root-level `*.mjs` files (`server.mjs`, `watcher.mjs`, `watcher-agy.mjs`, `agy-adapter.mjs`, `usage-tracker.mjs`, `terminal.mjs`, `cli-runner.mjs`, `setup.mjs`, `hooks/*.mjs`) and `package.json` are the pre-Rust implementation. The Rust code in `src/` is authoritative. `src/setup.rs` detects old `hooks/*.mjs` entries in user settings so it can migrate them.

## Asset generation

`scripts/generate-*.mjs` are standalone Node scripts (only `node:` built-ins) that procedurally write PNG sprite sheets and cutscene frames into `public/assets/`. Run them with `node scripts/<name>.mjs`. Character sheets use 32x32 frames (e.g. 256x96 = 8 cols x 3 rows).
