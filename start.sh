#!/usr/bin/env bash
cd "$(dirname "$0")" || exit 1
if [ ! -d "node_modules/electron" ]; then
  npm install
fi
nohup ./node_modules/.bin/electron . >/dev/null 2>&1 &
