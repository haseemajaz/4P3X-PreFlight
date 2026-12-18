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
