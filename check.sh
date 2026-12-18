# 4P3X PreFlight™ · 4P3X AI™ · Kyzel Kreates™ · MIT
set -eu
python bundle.py
python community.py
npm test
RC_ACCOUNTS='[{"provider":"GitHub","label":"mock","token":"synthetic","actions":["Archive"],"allowIds":["1"]}]' node --import ./tests/mock.mjs server.mjs &
pid=$!
trap 'kill "$pid" || true' EXIT
sleep 0.5
kill -0 "$pid"
python tests/browser.py
python tests/vault.py
python tests/direct.py
python tests/studio.py
STUDIO_WEB=1 python tests/studio.py
python tests/v4.py
python tests/demo.py
