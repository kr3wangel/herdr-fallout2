#!/usr/bin/env bash
# Copy this repo's layout, mod and themes into the Herdr app home, then check the mod.
set -euo pipefail
repo="$(cd "$(dirname "$0")/.." && pwd)"
home="${HERDR_APP_HOME:-$HOME/.config/herdr-app}"

rsync -a "$repo/mods/fallout2/" "$home/mods/fallout2/"
cp "$repo"/layouts/fallout2.* "$home/layouts/"
cp "$repo"/themes/*.json "$home/themes/"
herdr-app check "$home/mods/fallout2"
