# Security and privacy

Use GitHub private vulnerability reporting if available. If unavailable, ask the maintainers for a private channel in a public issue without posting details. Never post secrets, real account data or private code. Revoke any exposed keys at the provider.

Treat every build as a beta. A malicious host, extension or compromised device can access an unlocked vault. Keep a dedicated trusted origin, narrowly scoped disposable credentials and independent backups. The optional loopback server is for single-user development.

Project names, source, logs, ZIP files, screenshots and manual costs may be confidential. Only vault and explicitly encrypted recovery or workspace files use passphrase encryption. Inspect exports before sharing. Clear downloaded files separately. Do not rely on pattern matching to find every secret.

Provider writes can be permanent or chargeable. Recheck the account, resource ID, dependencies and current production state. A successful request does not establish completion. A failed response may follow a completed change. Do not retry until the provider state is known.
