#!/bin/zsh
# Usage: scripts/shot.sh "<url path+query, e.g. /preview.html?set=heroes>" out.png [width] [height] [budget_ms]
# Requires the dev server running (npm run dev -> http://127.0.0.1:5180).
URL="http://127.0.0.1:5180$1"
OUT="${2:-shot.png}"
W="${3:-1280}"; H="${4:-800}"; B="${5:-6000}"
"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" --headless=new --disable-gpu-sandbox \
  --use-angle=swiftshader --enable-unsafe-swiftshader --hide-scrollbars --mute-audio \
  --user-data-dir="$(mktemp -d)" --window-size=$W,$H --virtual-time-budget=$B \
  --screenshot="$OUT" "$URL" >/dev/null 2>&1
echo "saved $OUT"
