#!/bin/bash
# usage: shot.sh <url> <out.png> [width] [height] [budget_ms] [dsf]
URL="$1"; OUT="$2"; W="${3:-390}"; H="${4:-844}"; BUDGET="${5:-2500}"; DSF="${6:-2}"
"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" --headless=new --disable-gpu --hide-scrollbars \
  --no-first-run --no-default-browser-check --user-data-dir=/tmp/pd-chrome-profile \
  --force-device-scale-factor="$DSF" --window-size="$W,$H" --virtual-time-budget="$BUDGET" \
  --screenshot="$OUT" "$URL" >/dev/null 2>&1
