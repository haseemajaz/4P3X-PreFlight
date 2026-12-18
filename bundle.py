# 4P3X PreFlight™ · 4P3X AI™ · Kyzel Kreates™ · MIT
"""Build the offline file and installable PWA from a fixed list of source files."""
import base64
import hashlib
import json
from pathlib import Path
import re
import zipfile

ROOT = Path(__file__).resolve().parent
WEB = ROOT / "web"
VERSION = json.loads((ROOT / "package.json").read_text())["version"]
PREFIX = ROOT.parent / f"4P3X-PreFlight-v{VERSION}"
MODULES = [
    "archive.mjs",
    "workbench.mjs",
    "release.mjs",
    "read.mjs",
    "direct.mjs",
    "core.mjs",
    "policy.mjs",
    "app.mjs",
]
ASSETS = [
    "index.html",
    "style.css",
    "manifest.json",
    "pwa.mjs",
    "sw.js",
    "icon-192.png",
    "icon-512.png",
]


def inline_module(filename):
    """Strip only the named imports and exports supported by this project."""
    source = (WEB / filename).read_text()
    source = re.sub(
        r"""^import\s*\{[^}]*\}\s*from\s*['"]\./[\w.-]+['"];?""", "", source, flags=re.M
    )
    return re.sub(r"^export (?=(?:async )?function |const )", "", source, flags=re.M)


def integrity(text):
    return base64.b64encode(hashlib.sha256(text.encode()).digest()).decode()


def build_offline():
    script = "(() => {\n" + "\n".join(map(inline_module, MODULES)) + "\n})();"
    style = (WEB / "style.css").read_text()
    if "</script" in script.lower() or "</style" in style.lower():
        raise ValueError("Unsafe closing tag in inline content")
    policy = (
        f"default-src 'none'; script-src 'sha256-{integrity(script)}'; "
        f"style-src 'sha256-{integrity(style)}'; img-src blob:; "
        "connect-src https:; base-uri 'none'; form-action 'none'"
    )
    head = f'<meta http-equiv="Content-Security-Policy" content="{policy}"><style>{style}</style></head>'
    html, count = re.subn(
        r"<link\b.*?</head>", lambda _: head, (WEB / "index.html").read_text(), count=1, flags=re.S
    )
    if count != 1 or "</body>" not in html:
        raise ValueError("Unexpected app shell")
    licence = (ROOT / "LICENSE").read_text()
    html = html.replace("</body>", f"<script>{script}</script><!--\n{licence}-->\n</body>")
    Path(f"{PREFIX}-Offline.html").write_text(html)


def build_pwa():
    with zipfile.ZipFile(f"{PREFIX}-PWA.zip", "w") as archive:
        for name in sorted(MODULES + ASSETS + ["LICENSE"]):
            source = (ROOT if name == "LICENSE" else WEB) / name
            entry = zipfile.ZipInfo(name)
            entry.compress_type = zipfile.ZIP_DEFLATED
            entry.external_attr = 0o100644 << 16
            archive.writestr(entry, source.read_bytes())


def build_cli():
    """Create an offline Node entry point with no runtime package installation."""
    entry = (ROOT / "review.mjs").read_text().split("\n", 1)[1]
    entry = re.sub(
        r"""^import\s*\{[^}]*\}\s*from\s*['"]\./web/[\w.-]+['"];?""", "", entry, flags=re.M
    )
    if "./web/" in entry:
        raise ValueError("Unexpected CLI dependency")
    header = "#!/usr/bin/env node\n// Generated with bundle.py from review.mjs and web modules.\n"
    notice = "/*\n" + (ROOT / "LICENSE").read_text() + "*/\n"
    modules = "\n".join(map(inline_module, ["archive.mjs", "workbench.mjs", "release.mjs"]))
    (ROOT / "4p3x-preflight.mjs").write_text(
        header
        + notice
        + modules
        + "\n"
        + entry.replace("node review.mjs", "node 4p3x-preflight.mjs")
    )

    # Keep the original standalone download usable for existing scripts.
    (ROOT / "repocleaner.mjs").write_bytes((ROOT / "4p3x-preflight.mjs").read_bytes())


if __name__ == "__main__":
    build_cli()
    build_offline()
    build_pwa()
