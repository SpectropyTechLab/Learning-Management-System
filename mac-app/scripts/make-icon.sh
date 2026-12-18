#!/usr/bin/env bash
set -euo pipefail

source_icon="$(cd "$(dirname "$0")/../.." && pwd)/frontend/public/logo.png"
icon_dir="$(cd "$(dirname "$0")/.." && pwd)/assets"
iconset="$icon_dir/icon.iconset"
mkdir -p "$iconset"

sips -s format png -p 1024 1024 --padColor FFFFFF "$source_icon" --out "$icon_dir/icon-1024.png" >/dev/null
for size in 16 32 128 256 512; do
  sips -z "$size" "$size" "$icon_dir/icon-1024.png" --out "$iconset/icon_${size}x${size}.png" >/dev/null
  doubled=$((size * 2))
  sips -z "$doubled" "$doubled" "$icon_dir/icon-1024.png" --out "$iconset/icon_${size}x${size}@2x.png" >/dev/null
done
iconutil -c icns "$iconset" -o "$icon_dir/icon.icns"
