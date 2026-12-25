#!/usr/bin/env bash
# corridor.sh all                      renders everything the corridor needs into art/renders/corridor
# corridor.sh <job> --out x.png ...    renders one piece
# Needs BLENDER and ML_TEX; the rooms and the figure also BLENDER_USER_RESOURCES with the MPFB extension.
here="$(dirname "$0")"
one() { "$BLENDER" -b -P "$here/corridor.py" -- "$@" 2>&1 | grep -E "^Error|Error:|Traceback|File \"|DONE|line [0-9]" | grep -v "HIP\|Could not register"; }
if [ "$1" = all ]; then
  out="$here/../renders/corridor"; mkdir -p "$out"
  for k in wall plain end door-1 door-2 door-3 door-4; do one $k --out "$out/$k.png" --samples 48 --scale 1.5; done
  for k in floor ceiling; do one $k --out "$out/$k.png" --samples 40 --scale 1.4; done
  for k in 1 2 3 4; do one room-$k --out "$out/room-$k.png" --samples 48 --scale 1.6; done
  one figure --out "$out/figure.png" --samples 48
else
  one "$@"
fi
