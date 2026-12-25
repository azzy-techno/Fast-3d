#!/usr/bin/bash
# Run a Blender scene for several keys: tools/blender/run.sh <script> "<keys>" [flags...]
cd "$(dirname "$0")/../.."
B="${BLENDER:-/c/Program Files/Blender Foundation/Blender 5.2/blender.exe}"
S="$1"; KEYS="$2"; shift 2
for k in $KEYS; do
  "$B" -b --factory-startup -P "tools/blender/$S.py" -- "$k" "$@" 2>&1 | grep -E '^\[fast\] (built|vertex|exported|turntable|preview|[0-9]+ ceilings)|Error|Traceback|line [0-9]+, in' | sed "s/^/$k: /" | cut -c1-200
done
