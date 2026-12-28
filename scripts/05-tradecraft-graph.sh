#!/usr/bin/env bash
# Git Bash on Windows, or Bash on macOS/Linux. Play needs only a browser.
set -euo pipefail
export PYTHONUTF8=1
unset PYTHONHOME PYTHONPATH
action="${1:-play}"
case "$action" in
  play|setup|test|run) ;;
  *) printf 'Usage: bash 05-tradecraft-graph.sh [play|setup|test|run]\n' >&2; exit 2 ;;
esac
script_dir="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
default="$HOME/GitHub/tradecraft-graph"
root=""
for d in "$script_dir/.." "$script_dir" "$PWD" "$default"; do
  if [[ -f "$d/src/tradecraft_graph/web/index.html" && -f "$d/pyproject.toml" ]]; then
    root="$d"
    break
  fi
done
if [[ -z "$root" ]]; then
  if [[ -e "$default" ]]; then
    echo "The destination already exists. Check its contents before retrying. $default" >&2
    exit 1
  fi
  mkdir -p "$HOME/GitHub"
  git clone https://github.com/salemmorelli1/tradecraft-graph.git "$default"
  root="$default"
fi
cd -- "$root"
printf 'Project folder: %s\n' "$PWD"
if [[ "$action" == play ]]; then
  file="src/tradecraft_graph/web/index.html"
  echo "Open $PWD/$file in a browser to play."
  case "$(uname -s)" in
    MINGW*|MSYS*|CYGWIN*) start "" "$(cygpath -w "$PWD/$file")" ;;
    Darwin*) open "$file" ;;
    *) if command -v xdg-open >/dev/null; then xdg-open "$file"; fi ;;
  esac
  exit 0
fi
if [[ ! -f .venv/pyvenv.cfg ]]; then
  if [[ -e .venv ]]; then echo "Check the existing .venv folder before continuing." >&2; exit 1; fi
  if command -v py >/dev/null && py -3.12 -V >/dev/null 2>&1; then
    py -3.12 -m venv .venv
  elif command -v python >/dev/null && python -c 'import sys; sys.exit(sys.version_info < (3,11))'; then
    python -m venv .venv
  elif command -v python3 >/dev/null && python3 -c 'import sys; sys.exit(sys.version_info < (3,11))'; then
    python3 -m venv .venv
  else
    echo "Install Python 3.12 and reopen Git Bash. You can also play without Python." >&2
    exit 1
  fi
fi
python_bin=".venv/Scripts/python.exe"
if [[ ! -f "$python_bin" ]]; then python_bin=".venv/bin/python"; fi
if [[ ! -f "$python_bin" ]]; then
  echo "Check the Python interpreter in this project's .venv." >&2
  exit 1
fi
if [[ "$action" == setup || ! -f .venv/tradecraft-ready ]]; then
  "$python_bin" -m pip install --disable-pip-version-check -e ".[dev]"
  touch .venv/tradecraft-ready
fi
case "$action" in
  setup|test)
    "$python_bin" -m pytest -q
    printf '\nChecks passed. To run the optional API, use\ncd "%s"\nbash scripts/05-tradecraft-graph.sh run\n' "$PWD"
    ;;
  run)
    echo "Open http://127.0.0.1:8005/ after startup. Keep this window open. Ctrl+C stops the server."
    exec "$python_bin" -m tradecraft_graph.cli ;;
esac
