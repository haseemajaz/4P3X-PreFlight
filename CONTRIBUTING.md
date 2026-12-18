# Contributing

Start with Simulation. Good first contributions include a synthetic provider fixture, keyboard accessibility, ZIP edge cases and mobile layout tests. Describe the user problem, expected behaviour and a minimal reproduction. Do not include tokens, account identifiers, site names or real ZIPs.

## Local checks

Use Node 24, Python 3.11+ and a fresh environment. No npm install is required.

```sh
python -m pip install playwright
python -m playwright install chromium
bash check.sh
```

The suite uses port 4173 and writes temporary build outputs and screenshots in the parent directory. Run in a clean checkout with no real provider environment variables. You can set CHROMIUM_PATH to an existing compatible Chromium executable. For unit tests alone use npm test.

## Pull requests

Explain the change, add tests and list the checks you ran. Include offline and narrow screen checks where relevant. Preserve the vault format, existing routes, confirmation steps and simulation labels. A new provider needs fixed endpoints, explicit resource identity, fail-closed checks and synthetic fixtures. Never require a live credential in tests. Submit only code you can share under MIT.

## Source layout and formatting

Use the source in web/ for changes. The top-level HTML, ZIP and 4p3x-preflight.mjs are generated downloads. Edit review.mjs and web modules, then run python bundle.py before testing. Rebuild both with python bundle.py and copy the newly generated files from the parent directory when preparing a release. Bump the service worker cache name when changing cached assets.

- app.mjs coordinates inventory, the credential vault, approval flows and workbench views.
- policy.mjs contains provider capabilities and Guardian checks.
- read.mjs and direct.mjs handle provider requests and action construction.
- archive.mjs checks ZIP structure and content. workbench.mjs contains the local analysis and recovery routines.
- core.mjs normalises legacy inventories. pwa.mjs and sw.js handle installation and offline caching.

Format JavaScript, HTML, CSS and JSON using Prettier 3.5.3. Use Black 25.1.0 for Python. Formatting tools are development-only. Run these checks from the root after installing them.

```sh
prettier --check review.mjs web tests/*.mjs server.mjs providers.mjs package.json
black --check bundle.py tests
```

Release review rules are in web/release.mjs. The CLI in review.mjs calls the same rules. Add cases to tests/release.test.mjs and check both browser modes with tests/v4.py through check.sh. Include review.mjs in your Prettier checks.

## Community builds

See [the roadmap](ROADMAP.md) for starter tasks. Use synthetic examples. To build the npm archive and VSIX, put vsce 4.1.1 on PATH and run `sh package-community.sh`. Edit the demo templates and engine sources, then regenerate with `python bundle.py` and `python community.py`. Only the four synthetic ZIPs and the static demo belong in docs.
