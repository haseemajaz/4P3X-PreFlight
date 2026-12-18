# 4P3X PreFlight™ Community for VS Code

Use **Extensions → … → Install from VSIX** in a recent desktop VS Code. Select the downloaded 4P3X-PreFlight-v4.3.0.vsix from the official GitHub release. Verify its SHA-256 first. The file is distributed directly by the repository and is not Marketplace-signed.

In a trusted workspace open the command palette. Choose **4P3X PreFlight™: Review ZIP** for general checks or **4P3X PreFlight™: Check Static PWA ZIP** for a stricter check. Pick one local ZIP. The 4P3X PreFlight™ output panel shows a Markdown report with limited metadata. Copy only after reviewing. To uninstall, use the Extensions view.

The extension has no provider login, external process, background watcher or upload. It checks ZIP32 archives without running their contents. Limits are 13 MB compressed, 12 MB expanded and 600 entries, with a default 5,000 KB review budget. It cannot certify security. Use the CLI for custom budgets, baseline comparisons and dependency changes.

MIT · Kyzel Kreates™ · 4P3X AI™
