# 4P3X PreFlight™ v4.3.0 · Verification notes

18 December 2026 · 4P3X AI™ · Kyzel Kreates™

## Result

116 Node tests passed. Chromium checks passed for the browser, vault, direct actions, studio, release review and isolated demo. The demo ran at widths of 360 and 1280 pixels.

The CLI, Action entry point and extension checker agreed on all four sample verdicts. Tests covered symlinks, path traversal, invalid options, remote editor locations, Markdown field filtering and incompatible output switches. The Action ran locally. The VSIX was packaged without a desktop editor session. Neither a hosted runner nor a Marketplace listing was tested.

## Rebrand checks

The installed npm package passed the strict check of the 16-file PWA using both 4p3x-preflight and repocleaner. The new package leaves the unrelated preflight command alone. The two standalone entry files are byte-identical.

A Chromium upgrade exercise created a synthetic credential in RepoCleaner v4.2.0, locked it, replaced the page at the same origin and reopened the saved profile in v4.3.0. Storage on a different origin or a different local file may require encrypted export and restore. The internal storage key and RC04 file header remain unchanged.

The published portfolio template had an old uppercase label during testing. It was corrected before release. The CLI, package, extension and Action are separate from other products called Preflight. This engineering review provides no trade mark clearance.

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
node 4p3x-preflight.mjs ../4P3X-PreFlight-v4.3.0-PWA.zip --strict --text
```

The packaged PWA passed the strict CLI check. See SHA256SUMS for release downloads.

## Boundaries

This is an internal regression and defensive review. There was no independent penetration test, live provider write using real vault keys or physical Android installation. Commands use local ZIPs and never execute their contents. Pattern checks cannot prove an archive is safe. The browser can make real, chargeable or irreversible changes if you connect accounts and approve them. Use disposable projects first.
