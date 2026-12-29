#!/bin/sh
# Run at the repository root after npm ci. Requires Chromium and ImageMagick.
set -eu
out=${1:-/tmp/bellfort-shots}
export TRACK=vale SIEGE_DETAIL=1 HD=''
for version in old current; do
  if [ "$version" = old ]; then baseline=1; else baseline=0; fi
  SIEGE_BASELINE=$baseline OUT="$out/$version" node scripts/spire-tour.mjs 1035 1043 1071 1078 1240
done
# Both sides use the same lens and station. Preserve native pixels in
# the broadside and close impact views. Keep the whole road in chase.
for version in old current; do
  convert "$out/$version/1035.jpg" -crop 520x352+215+6 +repage "$out/$version/stone.png"
  convert "$out/$version/1071.jpg" -crop 520x352+139+15 +repage "$out/$version/breach.png"
  convert "$out/$version/1240.jpg" "$out/$version/1078.jpg" -resize 520x -append "$out/$version/chase.png"
  convert "$out/$version/stone.png" "$out/$version/breach.png" -append "$out/$version/inspection.png"
done
for sheet in inspection chase; do
  convert "$out/old/$sheet.png" "$out/current/$sheet.png" +append -quality 90 "$out/$sheet.jpg"
done
