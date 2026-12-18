#!/bin/sh
# RepoCleaner · 4P3X AI™ · Kyzel Kreates™ · MIT
set -eu
python bundle.py
python community.py
chmod +x repocleaner.mjs
npm pack --ignore-scripts --pack-destination ..
build=$(mktemp -d)
trap 'rm -rf "$build"' EXIT
cp extension.json "$build/package.json"
cp extension.cjs engine.cjs LICENSE "$build/"
cp VSCODE.md "$build/README.md"
out="$PWD/../RepoCleaner-v4.2.0.vsix"
(cd "$build" && vsce package --no-dependencies --allow-missing-repository --out "$out")
