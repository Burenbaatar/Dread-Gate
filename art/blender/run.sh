#!/usr/bin/env bash
# usage: run.sh <args for hall.py>   needs BLENDER and ML_TEX
"$BLENDER" -b -P "$(dirname "$0")/${SCENE:-hall}.py" -- "$@" 2>&1 | grep -E "Error|error|Traceback|File \"|DONE|Warning: |assert" | grep -v HIP
