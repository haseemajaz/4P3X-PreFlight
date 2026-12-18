#!/bin/sh
# 4P3X PreFlight™ · 4P3X AI™ · Kyzel Kreates™ · MIT
set -eu
python bundle.py
python community.py
chmod +x 4p3x-preflight.mjs
npm pack --ignore-scripts --pack-destination ..
build=$(mktemp -d)
trap 'rm -rf "$build"' EXIT
cp extension.json "$build/package.json"
cp extension.cjs engine.cjs LICENSE "$build/"
cp VSCODE.md "$build/README.md"
out="$PWD/../4P3X-PreFlight-v4.3.0.vsix"
(cd "$build" && vsce package --no-dependencies --allow-missing-repository --out "$out")
