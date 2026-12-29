#!/bin/zsh
# Everything after the bake: clean, share, pack, build. About 2 minutes. Pass --bake to bake first (about 30 minutes on an M1 Pro).
cd "$(dirname "$0")/.."; B=/Applications/Blender.app/Contents/MacOS/Blender; set -e
[ "$1" = --bake ] && $B -b --factory-startup -P pipeline/4-bake.py -- 2048 256 > work/bake.log 2>&1
[ $(grep -c '^\[.*nan 0' work/bake.log) = 42 ] || { echo "bake incomplete"; tail -5 work/bake.log; exit 1; }
$B -b --factory-startup -P pipeline/4b-denoise.py -- 2>&1 | grep '^\[dn' | cut -c1-90
node --max-old-space-size=4000 pipeline/6b-share.mjs | tail -1
node --max-old-space-size=9000 pipeline/7-geometry.mjs | sed -n '2,7p;8p' & node pipeline/8-light.mjs 2>&1 | grep -c MB & wait
npx vite build ${OUT:+--outDir=$OUT} 2>&1 | grep -iE 'error|built'
