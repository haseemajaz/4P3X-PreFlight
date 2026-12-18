# 4P3X PreFlight™ CLI · v4.3.0 Community Edition

**Check a release ZIP before you ship it.** Run one file with Node.js 24. No installation, provider account, network request or extraction required. Free and MIT-licensed.

[Download the standalone CLI](https://raw.githubusercontent.com/kyzelkreates/4P3X-PreFlight/main/4p3x-preflight.mjs) · [Inspect its source](./review.mjs) · [Test report](./VERIFICATION.md) · [Contribute](./CONTRIBUTING.md)

[Try the free demo](https://kyzelkreates.github.io/4P3X-PreFlight/) · [Downloads](https://github.com/kyzelkreates/4P3X-PreFlight/releases/tag/v4.3.0) · [Roadmap](ROADMAP.md) · [Discussions](https://github.com/kyzelkreates/4P3X-PreFlight/discussions)

## Moving from RepoCleaner v4.2

4P3X PreFlight™ is the new name for RepoCleaner. This is the same free project. Update workflow references to `kyzelkreates/4P3X-PreFlight@v4.3.0`, bookmarks to the demo above and CLI scripts to `4p3x-preflight`. The npm package retains the `repocleaner` alias. Remove the previous global package before installing if its alias conflicts. The standalone legacy filename remains in the repository. Use the full command to avoid unrelated preflight tools.

Keep the same app origin and installation path to reuse local data. Before moving to another origin or opening a renamed offline file, export your encrypted vault and workspace from the old app and verify restoration in the new app. Keep the original until verified. The demo never requests keys. For VS Code, uninstall the old extension before installing the new VSIX and update custom command bindings.

## Try a broken project

The demo runs four synthetic ZIPs in your browser. Choose a missing script, a private log or a missing manifest icon. Compare with the repaired project. Download any [sample](./docs/) for the CLI. The demo has no provider login or file upload.

## First check

Save **4p3x-preflight.mjs** next to a ZIP. To try a known example, download the [4P3X PreFlight™ PWA ZIP](./4P3X-PreFlight-v4.3.0-PWA.zip) using GitHub's download button.

```sh
node 4p3x-preflight.mjs 4P3X-PreFlight-v4.3.0-PWA.zip --strict --text
```

Expect **PASS** on the included ZIP. For your own archive, replace the filename. Remove `--text` to get machine-readable JSON. The output omits file names, contents, dependency names, hashes and local paths. Aggregate sizes can still identify a build.

## Share a diagnostic

Run `node 4p3x-preflight.mjs candidate.zip --strict --markdown > review.md` or preview the Markdown report in the app. Review counts and sizes before posting. Use [issue templates](https://github.com/kyzelkreates/4P3X-PreFlight/issues/new/choose) for reproducible bugs, requests and voluntary use reports. Never post credentials or real project files. See [security reporting](SECURITY.md) for sensitive findings.

## Use the same checker elsewhere

**npm** · Install the GitHub release tarball with Node 24. Verify downloads against [SHA256SUMS](SHA256SUMS). No registry account is needed.

```sh
npm install --global --ignore-scripts https://github.com/kyzelkreates/4P3X-PreFlight/releases/download/v4.3.0/kyzelkreates-4p3x-preflight-4.3.0.tgz
4p3x-preflight candidate.zip --strict --text
```

**VS Code** · Download the [desktop extension](https://github.com/kyzelkreates/4P3X-PreFlight/releases/download/v4.3.0/4P3X-PreFlight-v4.3.0.vsix) and follow the [VSIX guide](VSCODE.md).

**GitHub Actions** · Add this step after your build creates a ZIP inside the workspace. Use minimal job permissions, avoid secrets and pin the reviewed release to its full commit SHA for production.

```yaml
- name: Check the release
  uses: kyzelkreates/4P3X-PreFlight@v4.3.0
  with:
    candidate: dist/site.zip
    strict: 'true'
```

A review or input error fails the step. See [action.yml](action.yml) for baseline, growth, freeze, unwrap and budget inputs. Review the verdict and report outputs before sharing. Your runner provider's usage limits apply.

## Compare two builds

Put the new candidate first and the earlier baseline second. This example flags growth above 50 KB, a total expanded size above 2,500 KB or changes in declared dependencies.

```sh
node 4p3x-preflight.mjs candidate.zip baseline.zip --budget-kb 2500 --max-growth-kb 50 --freeze-deps --text
```

| Option | Behaviour |
| --- | --- |
| --help or --version | Print usage or version separately. |
| --markdown | Print a short diagnostic for sharing. Use instead of --text. |
| --text | Human-readable output. JSON is the default. |
| --budget-kb N | Limit expanded file contents to 1–12,000 decimal KB. Defaults to RC_BUDGET_KB or 5,000. |
| --max-growth-kb N | Allow 0–12,000 KB of growth. Requires a baseline. |
| --freeze-deps | Flag changes to root package.json dependency declarations or unreadable declarations. Requires a baseline. Lockfile changes alone do not trigger this check. |
| --unwrap | Inspect the contents of one eligible outer project folder in each ZIP. |
| --strict | Also flag static upload restrictions, manifest hints and project repair hints. Intended for built static PWAs. |

## Use in continuous integration

Run the checker from a trusted version of this project. Use a runner with Node 24. No provider tokens are needed.

```sh
node 4p3x-preflight.mjs dist/site.zip --strict --budget-kb 3000 > review.json
```

Let the job propagate the exit status. **0** means the selected checks passed. **1** means review is needed. **2** means an invalid input, malformed ZIP or usage error prevented the review. For 0 and 1 read JSON from stdout. Errors go to stderr. Never treat a missing report as a pass.

**Limits** — ZIP32, stored or deflated entries, 600 entries, 13 MB compressed and 12 MB expanded. Pattern checks can miss credentials. A pass does not prove that a site works, a package is safe or a release should be deployed. Inspect the artefact and test in a browser.

## Prefer a browser?

[Offline HTML](./4P3X-PreFlight-v4.3.0-Offline.html) · [Installable PWA package](./4P3X-PreFlight-v4.3.0-PWA.zip) · [Safety guide](./TEST-GUIDE.md)

Open **Try two sample ZIPs**. The browser takes the baseline first, then the candidate, and builds a command with placeholder filenames in CLI order. It uses the same review rules as the standalone checker. Only the browser app offers optional provider connections.

**4P3X AI™ · Created by Kyzel Kreates™**

Download the HTML using GitHub's download button, then open the saved file in a browser. Start in Simulation. No account is required. Provider usage or hosting may carry separate charges.

## Try the main workflow in two minutes

1. Open **Project map** and search for harbour. Compare the ready production record with a failed preview. Choose a target and check the consequences of a proposed change.
2. Open **Rescue & compare → Try sample versions**. The first archive references a missing script. Compare the second, switch working copy and download a repair plan.
3. Replace the samples with two small ZIP files or a project folder. Compare content and paths without executing imported code. The preview is text only.
4. Save an encrypted working copy. Restore it to a separate ZIP and compare before relying on it.
5. Open **Portfolio & evidence** and select individual records. Inspect the downloaded files before sharing. Simulations and imports are labelled.

## Run from source

Use Node 24 and Python 3.11+ from the repository root.

```sh
npm test
python bundle.py
python -m http.server 8000 --bind 127.0.0.1 --directory web
```

Open http://127.0.0.1:8000 in a browser. Install from the browser menu where supported, reload once online and try offline. For a hosted installation use only the contents of web/ at a dedicated trusted HTTPS origin. Do not expose your working directory or logs. The build generates 4p3x-preflight.mjs in the repository root and writes an HTML file and a PWA ZIP in the parent directory. The standalone HTML is for quick trials. Browser storage and cross-origin requests can be restricted on file URLs.

## Capabilities and limits

| Area | Available now | Boundary |
| --- | --- | --- |
| Project map | Source and parent links, timelines, health deductions, local archive search and consequence checks | Declared links are incomplete. A ready record does not prove the current live version or working behaviour. |
| Rescue | Missing relative links and imports, package hints, PWA markers, duplicate content, static-site filter, text preview | Pattern checks can miss issues. No code execution, automatic repair or visual browser rendering. |
| Costs | Usage limits, alternate plans at the same workload, bill differences and repeated builds | User-entered numbers. No invoice integration or verified savings. |
| Recovery | GitHub default branch snapshot, local encrypted ZIP, encrypted workspaces and vault export | Separate formats. No Git history or provider configuration recovery. |
| Delivery | Static ZIP migration, handover, README, portfolio, evidence and activity exports | Share only reviewed content. Activity is editable. Exported names can be sensitive. |
| Daily work | Briefing on open, command filters, visible-tab website monitoring and build-log hints | Rule-based commands and local policy. No autonomous or scheduled cloud operations. |

### Provider coverage

- GitHub, GitLab and Bitbucket have API inventory adapters. GitHub and GitLab support archive and restore. Eligible public GitHub deletion has additional checks.
- Netlify, Vercel, Cloudflare Pages, Render and Railway have API adapters with provider-specific actions. See the operator guide below. Browser permissions and provider support vary.
- Codeberg, Gitea, GitHub Pages, Firebase Hosting, DigitalOcean, AWS Amplify, Azure Static Web Apps, Google Drive, Dropbox and OneDrive accept **read-only metadata imports** via Workspaces. These are not direct API connectors. Supply an array of objects with name, id and optional state, activity, repo, target and commit. Some native list wrappers work. For cloud files use the device file picker or download a local ZIP.
- Only managed Netlify and Vercel targets accept static ZIP uploads. Other static hosts receive a file for manual transfer. Always review production impact.

## Safety

Beta software. Use disposable projects for real actions. This project includes inspectable local Guardian rules. It has no dependency on a proprietary AI service. The MIT licence covers the distributed software. It does not grant rights to use the project brands as an endorsement.

## Local vault
Use a trusted dedicated HTTPS origin or the included local companion. Tap Vault, create a unique passphrase, select a provider and enter an account name and a bearer token scoped to the resources you intend to manage. Complete any scope fields. Test connection reads inventory. Save locally also works offline, marking the profile unverified. Use loads one account at a time. Refresh repeats the read. Remove deletes the local entry only. Revoke tokens at the provider. No import of legacy password hashes.

Storage is specific to this browser and origin. A file preview, private browsing session or changed file location may lose data. Use disposable test keys first. Never use a shared hosting origin with untrusted scripts. The encrypted record in localStorage uses Web Crypto AES-256-GCM with a fresh 96-bit IV per save and PBKDF2-SHA256 with 600,000 iterations and a random 128-bit salt per vault. Passphrases are not saved. This cannot protect an unlocked device against malicious scripts or browser extensions. Lock now clears the profile references and active vault inventory. Five minutes of inactivity triggers a lock. In-flight provider requests may complete. Closing the panel alone leaves the vault unlocked.

Standalone and static builds send bearer tokens directly to the selected provider on Test, Use, Manage, Refresh and approved actions. Provider browser restrictions can prevent access. The optional local companion build at 127.0.0.1 port 4173 sends the selected token to the loopback service for Test and Use reads. Manage always contacts the selected provider directly. It is not added to server configuration. Successful reads show inventory access only. Token validity and identity cannot be inferred from public endpoints alone. Test results use synthetic accounts, including a simulated 401. Manage uses the vault credential directly for reviewed writes. The operator companion below retains separate permissions.

## Direct actions in the PWA
No server component is required for Manage. Host the contents of the PWA zip on a dedicated trusted HTTPS origin. Use the same origin, browser and profile as version 2.1 to reuse the encrypted record. Do not clear site data. A separate downloaded HTML file may have a different storage area.

Choose Operator. Open Vault, unlock, then tap Manage next to a saved profile. Use stays read-only. Select a single item and choose an available action. Review the provider, resource name, account, target and ID. Verify backups before deleting anything. Enter your passphrase and the single-use challenge within 90 seconds. Execute live makes a real request. Refresh to verify. If a request is unconfirmed, check the provider before doing anything else. Lock now when finished.

- Eligible public GitHub repository deletion requires confirmed admin permission and a verified source snapshot. GitHub and GitLab also offer archive and reopen.
- Netlify Deploy starts a build of the existing site. Netlify supports preview deletion and restoring ready builds. Restore may publish to production.
- Vercel and Cloudflare Pages support redeploy and preview deletion. Render initiates a service deploy. Railway has an experimental redeploy route.
- The ZIP wizard can publish static files to Netlify and Vercel. No new project provisioning, private repo deletion, whole-site deletion, whole-project deletion or production deployment deletion in direct mode.
- Provider permissions, token type and browser cross-origin rules may block requests. A successful inventory read does not prove write permission. There is no proxy fallback for direct writes. The Netlify adapter reads deployments per site and may encounter rate limits on large accounts.
- Guardian controls are local deterministic checks. They cannot secure a compromised origin or device, constrain use of the credential outside this app or prevent changes after revalidation. An already dispatched request cannot be recalled. Keep scope narrow. Use a disposable project before production use.
- Browser tests used synthetic keys and intercepted provider responses. See TEST-GUIDE.md for test boundaries. No Android hardware test was performed.

## Optional operator companion
Use Node 22+ on a trusted single-user computer. In the project root run npm start and open http://127.0.0.1:4173 on that computer. No npm dependencies. For separate operator-managed accounts, inject RC_ACCOUNTS as a JSON array via your local secret manager before starting. Open Accounts, imports & exports and select Connect local accounts. Example structure with a placeholder only

    [{"provider":"GitHub","label":"Sandbox","token":"REPLACE_LOCALLY","protect":["123"]}]

Use unique labels and narrowly scoped bearer tokens. Vercel scope is an optional team ID, Bitbucket scope is workspace, Cloudflare needs scope (account ID) and project, Railway needs scope (project ID), service and environment. GitHub and GitLab list owned repositories. Accounts are refreshed together. Provider limits and permissions may omit resources. Railway rejects more than 100 deployments. Other lists cap at 50 pages. No background refresh.

Writes are disabled unless both actions and allowIds arrays are set per account. Use string IDs. For a disposable test repository only, an example addition is "actions":["Archive"],"allowIds":["123"]. Restart to change permissions. Review web/policy.mjs for exact actions. Never expose the companion via a proxy or tunnel. Local processes can impersonate browser requests. There is no multi-user authentication. Stop with Ctrl+C. Keep audit.ndjson, exports and credentials private.


## Release review

Open **Rescue & compare** and choose a baseline ZIP followed by a candidate ZIP. Verify their displayed order in the analysis summary. Select the candidate in Working copy. The size, manifest, privacy and duplicate checks follow the selected archive. The change section always compares the first archive with the second. Use the sample pair for an offline walkthrough.

When a ZIP wraps a project in a single directory, tick the outer folder option before analysis. This changes the in-memory working copy, including subsequent backups and handovers. Keep your original. Use --unwrap for the equivalent CLI check.
