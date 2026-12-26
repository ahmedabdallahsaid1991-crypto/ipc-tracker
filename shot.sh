#!/bin/bash
# usage: shot.sh <base-url> <width> <height> <outfile> [extra-query]
URL="$1"; W="$2"; H="$3"; OUT="$4"; Q="$5"
timeout 70 google-chrome --headless=new --no-sandbox --disable-gpu --hide-scrollbars \
  --force-device-scale-factor=1 --window-size=$W,$H --virtual-time-budget=7000 \
  --screenshot="$OUT" --user-data-dir=/tmp/cprof-$$ "${URL}${Q}" 2>/dev/null
echo "shot $OUT $(ls -l "$OUT" 2>/dev/null | awk '{print $5}')"
