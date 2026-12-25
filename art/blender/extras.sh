#!/usr/bin/env bash
# Renders everything outside the hall into art/renders. Two jobs at a time.
cd "$(dirname "$0")"; export SCENE=extras; OUT=../renders; mkdir -p $OUT
{
  echo "head --samples 48 --out $OUT/head.png"
  echo "ground --samples 48 --out $OUT/ground.png"
  echo "truck --samples 64 --out $OUT/truck.png"
} | grep -E "${1:-.}" | xargs -P 2 -L 1 bash run.sh
