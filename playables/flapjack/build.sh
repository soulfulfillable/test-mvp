#!/usr/bin/env bash
# Builds the Playgama archive: playables/flapjack/dist/flapjack.zip (index.html at the root)
set -euo pipefail
cd "$(dirname "$0")"
mkdir -p dist
rm -f dist/flapjack.zip
zip -q -r -X dist/flapjack.zip index.html playgama-bridge.js playgama-bridge-config.json CREDITS.md audio view3d.js lib kk nf
unzip -l dist/flapjack.zip | tail -1
# GitHub Pages copy (Bridge mock platform: saves work, no ads) → https://soulfulfillable.github.io/test-mvp/flapjack-stand/
rm -rf ../../docs/flapjack-stand && mkdir -p ../../docs/flapjack-stand
cp -r index.html playgama-bridge.js playgama-bridge-config.json CREDITS.md audio view3d.js lib kk nf ../../docs/flapjack-stand/
