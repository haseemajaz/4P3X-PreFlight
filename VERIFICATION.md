# RepoCleaner v4.1.0 · Verification notes

18 December 2026 · 4P3X AI™ · Kyzel Kreates™

## Result

99 Node tests passed. Ten Chromium runs passed across the standalone file, extracted PWA, local server and synthetic provider scenarios. The direct-mode pair was also rerun with an explicit missing-admin test. Black and Prettier passed. Rebuilding twice produced matching SHA-256 values for the single-file CLI, offline HTML and PWA ZIP.

## Adversarial review

| Surface | Checks and changes |
| --- | --- |
| CLI | Isolated portable file, help and version, invalid flags, missing baselines, duplicate arguments, size and growth thresholds, dependency changes, strict mode, malformed ZIPs, and privacy of errors and output. |
| ZIP processing | Rejected file and folder aliases in either order, bidirectional text controls, inconsistent local and central headers, unsafe paths, duplicate names, corruption and oversized input. |
| Workbench | Wrapper handling, move ambiguity, binary and sensitive previews, service worker and manifest hints, stale selection, duplicate sizes, and handover denial. |
| Browser and vault | Mobile-sized layouts, offline reload, wrong password, changed ciphertext, vault backup and restore, locking, command builder and disposable synthetic profiles. |
| Provider actions | Production and private deletion denials, missing admin denial, stale review, failed and incomplete responses, protected records and approval controls. Provider traffic in browser tests used fixtures. |

## Reproduce

Follow CONTRIBUTING.md for Node 24, Python and Playwright setup. Run bash check.sh from the source directory with port 4173 available. Then run the standalone CLI against the newly built PWA in the parent directory.

```sh
node repocleaner.mjs ../RepoCleaner-v4.1.0-PWA.zip --strict --text
```

The packaged PWA passed with 16 files, 294,973 expanded bytes and zero privacy, manifest or repair flags. Check SHA256SUMS for download integrity.

## Boundaries

This is an internal regression and defensive review. There was no independent penetration test, live provider write using real vault keys or physical Android installation. Commands use local ZIPs and never execute their contents. Pattern checks cannot prove an archive is safe. The browser can make real, chargeable or irreversible changes if you connect accounts and approve them. Use disposable projects first.
