#!/usr/bin/env bash
# Renders everything the hero needs into art/renders. Two jobs at a time.
# bash art/blender/all.sh "<regex over the job lines>"
cd "$(dirname "$0")"; OUT=../renders; mkdir -p $OUT
jobs_list() {
  for L in wide tall; do
    S=$([ $L = wide ] && echo 2 || echo 3.2); C=$([ $L = wide ] && echo 3.6 || echo 5)
    echo "--layout $L --job plate --scale $S --samples 110 --out $OUT/$L-on.png"
    # only the wet floor, with the one in the reflection somewhere else
    M=$([ $L = wide ] && echo "--figure 304 --border 0,0.6,1,0.88" || echo "--figure 131 --border 0,0.605,1,0.8")
    echo "--layout $L --job plate --scale $S --samples 110 $M --out $OUT/$L-moved.png"
    for n in 1 2 3 4 5; do for s in a b; do
      echo "--layout $L --job niche --n $n --state $s --scale $C --samples 80 --out $OUT/$L-$n$s-niche.png"
      echo "--layout $L --job object --n $n --state $s --scale $C --samples 80 --out $OUT/$L-$n$s-object.png"
    done; done
    echo "--layout $L --job object --n 5 --state b --yaws 36 --scale $C --samples 64 --out $OUT/$L-dancer.png"
  done
}
jobs_list | grep -E "${1:-.}" | xargs -P 2 -L 1 bash run.sh
