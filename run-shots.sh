#!/bin/bash
# usage: run-shots.sh <suffix> <screen|-> <w> <h> <mode>
cd /tmp/ipcwork
SUF="$1"; SCR="$2"; W="$3"; H="$4"; MODE="$5"; EV="$6"
Q=""; [ "$SCR" != "-" ] && Q="?s=$SCR"
google-chrome --headless=new --no-sandbox --disable-gpu --hide-scrollbars --remote-debugging-port=9222 \
  --user-data-dir=/tmp/cdp-prof "about:blank" >/tmp/chrome.log 2>&1 &
CPID=$!
sleep 1.6
node shot.mjs "http://127.0.0.1:8899/preview-rwd/index.html$Q" "$W" "$H" "shots/${SUF}.png" "$MODE" "$EV"
kill $CPID 2>/dev/null; wait $CPID 2>/dev/null
