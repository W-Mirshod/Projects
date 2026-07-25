#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
USER_SYSTEMD="${XDG_CONFIG_HOME:-$HOME/.config}/systemd/user"
LIST="$SCRIPT_DIR/projects.txt"

mkdir -p "$USER_SYSTEMD" "$SCRIPT_DIR/logs"
chmod +x "$SCRIPT_DIR/worker.sh" "$SCRIPT_DIR/start-all.sh" "$SCRIPT_DIR/install.sh"

cp "$SCRIPT_DIR/systemd/cursor-worker@.service" "$USER_SYSTEMD/cursor-worker@.service"
systemctl --user daemon-reload

while IFS= read -r project || [[ -n "$project" ]]; do
  [[ -z "$project" || "$project" =~ ^# ]] && continue
  systemctl --user enable --now "cursor-worker@${project}.service"
  echo "enabled: cursor-worker@${project}.service"
done <"$LIST"

if ! loginctl show-user "$(id -un)" -p Linger --value 2>/dev/null | grep -q yes; then
  echo "tip: run 'sudo loginctl enable-linger $(whoami)' so workers survive logout"
fi

echo "status:"
systemctl --user list-units 'cursor-worker@*' --no-pager
