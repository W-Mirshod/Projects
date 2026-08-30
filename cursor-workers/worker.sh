#!/usr/bin/env bash
set -euo pipefail

ROOT="${CURSOR_WORKERS_ROOT:-/home/ubuntu/Projects}"
PROJECT="${1:?usage: worker.sh <project-folder>}"
if [[ "$PROJECT" == "ROOT" ]]; then
  DIR="$ROOT"
  PROJECT="Projects"
else
  DIR="$ROOT/$PROJECT"
fi

if [[ ! -d "$DIR" ]]; then
  echo "missing directory: $DIR" >&2
  exit 1
fi

if ! git -C "$DIR" rev-parse --is-inside-work-tree >/dev/null 2>&1; then
  echo "not a git repo: $DIR" >&2
  exit 1
fi

AGENT_VERSIONS="$HOME/.cursor-server/data/User/globalStorage/anysphere.cursor-agent-worker/agent-cli/.local/share/cursor-agent/versions"
CURSOR_AGENT="${CURSOR_AGENT:-}"
if [[ -z "$CURSOR_AGENT" ]]; then
  CURSOR_AGENT="$(find "$AGENT_VERSIONS" -maxdepth 2 -name cursor-agent -type f 2>/dev/null | sort -V | tail -1)"
fi
if [[ -z "$CURSOR_AGENT" || ! -x "$CURSOR_AGENT" ]]; then
  echo "cursor-agent binary not found" >&2
  exit 1
fi

API_KEY="${CURSOR_API_KEY:-}"
if [[ -z "$API_KEY" && -f "$HOME/.config/cursor/auth.json" ]]; then
  API_KEY="$(python3 -c "import json; print(json.load(open('$HOME/.config/cursor/auth.json'))['apiKey'])")"
fi
if [[ -z "$API_KEY" ]]; then
  echo "set CURSOR_API_KEY or run agent login" >&2
  exit 1
fi

NAME="projects-${PROJECT//[^a-zA-Z0-9._-]/_}"
HOST="$(hostname -s 2>/dev/null || hostname)"
DISPLAY_NAME="~/Projects/$PROJECT @ $HOST"
DATA_DIR="${CURSOR_DATA_DIR:-$HOME/.local/share/cursor-agent/workers/$NAME}"
mkdir -p "$DATA_DIR"

exec "$CURSOR_AGENT" \
  --api-key "$API_KEY" \
  --endpoint "${CURSOR_ENDPOINT:-https://api2.cursor.sh}" \
  worker \
  --worker-dir "$DIR" \
  --name "$DISPLAY_NAME" \
  --data-dir "$DATA_DIR" \
  start \
  --verbose
