#!/usr/bin/env bash
# Builds the Playgama archive (dist/sundowndrive.zip, index.html at the root) and the GitHub Pages copy.
set -euo pipefail
cd "$(dirname "$0")"
FILES="index.html game.js playgama-bridge.js playgama-bridge-config.json CREDITS.md audio lib models"
mkdir -p dist && rm -f dist/sundowndrive.zip
zip -q -r -X dist/sundowndrive.zip $FILES
unzip -l dist/sundowndrive.zip | tail -1
# GitHub Pages copy → https://soulfulfillable.github.io/test-mvp/sundown-drive/
rm -rf ../../docs/sundown-drive && mkdir -p ../../docs/sundown-drive
cp -r $FILES ../../docs/sundown-drive/
