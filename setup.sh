#!/usr/bin/env bash
# C:/Users/lamng/claude-agent-office/setup.sh
# Bash / setup.sh / POSIX sh+bash / macOS & Linux
# 1-click installer for Agent Virtual Office (Rust) on macOS and Linux.
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
BIN="$SCRIPT_DIR/target/release/agent-office"

if [[ ! -x "$BIN" ]]; then
  if ! command -v cargo >/dev/null 2>&1; then
    echo "[error] Rust/Cargo is required but was not found on PATH." >&2
    echo "Install it from https://rustup.rs/ and re-run ./setup.sh." >&2
    exit 1
  fi
  (cd "$SCRIPT_DIR" && cargo build --release)
fi

exec "$BIN" setup "$@"
