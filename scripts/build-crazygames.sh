#!/bin/sh
# Builds the CrazyGames version of The Court into dist-crazygames/, ready to
# zip and upload. The website is not changed: this copies the game and sets
# window.PLATFORM = 'crazygames' in the copy's index.html (see js/platform.js).
#
#   sh scripts/build-crazygames.sh
#   cd dist-crazygames && zip -r ../the-court-crazygames.zip .
#
# Test it locally (the CrazyGames SDK only runs on localhost or on CrazyGames):
#   cd dist-crazygames && python3 -m http.server 8000   ->  http://localhost:8000
set -eu

ROOT=$(cd "$(dirname "$0")/.." && pwd)
OUT="$ROOT/dist-crazygames"

rm -rf "$OUT"
mkdir -p "$OUT"
cp "$ROOT/index.html" "$OUT/"
cp -R "$ROOT/css" "$ROOT/js" "$ROOT/assets" "$OUT/"

# The flag, the SDK script and empty online settings, before the game loads.
python3 - "$OUT/index.html" <<'PY'
import sys, pathlib
p = pathlib.Path(sys.argv[1])
s = p.read_text()
head = """    <script>window.PLATFORM = 'crazygames';</script>
    <script src="https://sdk.crazygames.com/crazygames-sdk-v3.js"></script>
  </head>"""
assert s.count('  </head>') == 1
s = s.replace('  </head>', head)
p.write_text(s)
PY

# Nothing that only the website needs.
rm -f "$OUT/js/config.local.js"
find "$OUT" -name '.DS_Store' -delete

echo "Built $OUT ($(du -sh "$OUT" | cut -f1))"
