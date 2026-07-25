#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT="${CURSOR_WORKERS_ROOT:-/home/ubuntu/Projects}"
LIST="$SCRIPT_DIR/projects.txt"

running_dirs() {
  ps aux 2>/dev/null | grep 'worker start' | grep -v grep | sed -n 's/.*--worker-dir \([^ ]*\).*/\1/p' || true
}

started=0
skipped=0

while IFS= read -r project || [[ -n "$project" ]]; do
  [[ -z "$project" || "$project" =~ ^# ]] && continue
  dir="$ROOT/$project"
  if printf '%s\n' "$(running_dirs)" | grep -Fxq "$dir"; then
    echo "skip (running): $project"
    skipped=$((skipped + 1))
    continue
  fi
  echo "start: $project"
  nohup "$SCRIPT_DIR/worker.sh" "$project" >>"$SCRIPT_DIR/logs/$project.log" 2>&1 &
  disown
  started=$((started + 1))
done <"$LIST"

echo "started $started, skipped $skipped"
