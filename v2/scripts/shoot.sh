#!/usr/bin/env bash
# Usage: scripts/shoot.sh <name> <route> [WxH]  -> screenshots/<name>.png (headless Chrome, file://)
set -e
DIR="$(cd "$(dirname "$0")/.." && pwd -W 2>/dev/null || pwd)"
SIZE="${3:-1440,900}"
"/c/Program Files/Google/Chrome/Application/chrome.exe" --headless=new --hide-scrollbars \
  --user-data-dir="${TEMP:-/tmp}/recall-shoot" --screenshot="$DIR/screenshots/$1.png" \
  --window-size="$SIZE" --virtual-time-budget=6000 "file:///$DIR/dist/index.html#/$2" 2>/dev/null | tail -1
