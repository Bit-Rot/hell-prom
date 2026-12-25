#!/bin/sh
# tape-models.sh <dir of first-night GLBs> <dir of second-pass GLBs>
# Rebuilds every student model for Experiment 2: an idle and a walk (their own,
# or borrowed from a classmate on the same skeleton), plus the key poses.
set -e
OLD=${1:-art/e3/glb}; NEW=${2:-art/e4/glb}; OUT=assets/isometric/tape/models
POSES="--pose sit --pose slump --pose cower --pose startle --pose fallen --pose crossed --pose hips --pose hang --pose point"
CLIPS="--clip idle:10:6:0:3.2:pingpong --clip walk:12:11"
python3 -I tools/glb2tape.py $OLD/hunter-animated.glb $OUT/hunter $CLIPS $POSES
python3 -I tools/glb2tape.py $OLD/mirlande-animated.glb $OUT/mirlande $CLIPS $POSES
python3 -I tools/glb2tape.py $OLD/sofia-animated.glb $OUT/sofia --borrow $OLD/mirlande-animated.glb $CLIPS $POSES
for who in caleb shaun ryan nidal; do [ -f $NEW/rig-$who.glb ] && python3 -I tools/glb2tape.py $NEW/rig-$who.glb $OUT/$who --borrow $OLD/hunter-animated.glb $CLIPS $POSES; done
for who in charity wendy; do [ -f $NEW/rig-$who.glb ] && python3 -I tools/glb2tape.py $NEW/rig-$who.glb $OUT/$who --borrow $OLD/mirlande-animated.glb $CLIPS $POSES; done
# The vice principal holds the egg in his rest pose, so his idle is that pose.
python3 -I tools/glb2tape.py $NEW/katz.glb $OUT/katz --pose idle=rest --pose perch --pose startle --pose scold --pose hang
# Portraits for the text box, from the same models, one per mood.
CAST=assets/isometric/tape/cast
for who in hunter mirlande sofia; do python3 -I tools/bust.py $OLD/$who-animated.glb $CAST/$who plain angry afraid smug sad; done
for who in caleb shaun ryan nidal charity wendy; do [ -f $NEW/rig-$who.glb ] && python3 -I tools/bust.py $NEW/rig-$who.glb $CAST/$who plain angry afraid smug sad; done
python3 -I tools/bust.py $NEW/katz.glb $CAST/katz plain angry=scold afraid sad
# Night three's creatures: tape-models.sh <first> <second> <dir of night-three GLBs>
N3=${3:-art/e5/glb}
for who in hold tardy substitute principal; do [ -f $N3/$who.glb ] && python3 -I tools/glb2tape.py $N3/$who.glb $OUT/$who; done
# The clock's own texture came out smeared, so it wears its concept picture, projected from the front.
[ -f $N3/../cut/tardy.png ] && python3 -I tools/frontproject.py $OUT/tardy $N3/../cut/tardy.png
