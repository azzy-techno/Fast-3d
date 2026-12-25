#!/usr/bin/bash
cd "$(dirname "$0")/.."
B="${BLENDER:-/c/Program Files/Blender Foundation/Blender 5.2/blender.exe}"
F='^\[fast\] (built|lightmap|vertex|env|culled)|Error|Traceback|line [0-9]+, in|File "'
run() { "$B" -b --factory-startup -P "tools/blender/$1.py" -- "${@:2}" 2>&1 | grep -E "$F" | cut -c1-220; }
for job in "$@"; do
  echo "== $job"
  case "$job" in
    sky) run sky; node -e "
const sharp=require('sharp');const w='../_work/';const t='public/tex/';
(async()=>{for(const n of ['sunset','dusk']){await sharp(w+'sky_'+n+'.png').webp({quality:84,effort:5}).toFile(t+'sky_'+n+'.webp');await sharp(w+'env_'+n+'.png').webp({quality:88}).toFile(t+'env_'+n+'.webp');}})()";;
    city) run city; node tools/pack.mjs city | grep -v -i prune;;
    floor) run floor; node tools/pack.mjs floor --lm lm_floor:2048 | grep -v -i prune; node -e "require('sharp')('../_work/env_floor.png').webp({quality:88}).toFile('public/tex/env_floor.webp')";;
    arrival) run arrival; node tools/pack.mjs arrival --lm lm_arrival --lm lm_lobby:2048 | grep -v -i prune; node -e "
const sharp=require('sharp');(async()=>{await sharp('../_work/env_lobby.png').webp({quality:88}).toFile('public/tex/env_lobby.webp');})()";;
    cars) run props; node tools/pack.mjs cars --simplify | grep -v -i prune;;
    roof) run roof; node tools/pack.mjs roof --lm lm_roof:1536 | grep -v -i prune;;
    ex_*) id=${job#ex_}; run "$job"; node tools/pack.mjs "$job" | grep -v -i prune;;
  esac
done
echo "== done"
