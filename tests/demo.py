# 4P3X PreFlight™ · 4P3X AI™ · Kyzel Kreates™ · MIT
from playwright.sync_api import sync_playwright, expect
from pathlib import Path
import os

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH"))
    for width in (360, 1280):
        page = browser.new_page(viewport={"width": width, "height": 820}, offline=True)
        errors = []
        page.on("pageerror", lambda ex: errors.append(str(ex)))
        page.on(
            "request", lambda req: errors.append(req.url) if req.url.startswith("http") else None
        )
        page.goto(Path("docs/index.html").resolve().as_uri())
        assert page.locator("input").count() == 0
        for i, sample in enumerate(["broken", "private", "manifest", "fixed"]):
            page.locator("#choices button").nth(i).click()
            expect(page.locator("#sample")).to_have_text("sample-" + sample + ".zip")
            expect(page.locator("#result")).to_have_text("PASS" if i == 3 else "REVIEW")
            assert page.evaluate("document.documentElement.scrollWidth<=innerWidth")
            with page.expect_download() as dl:
                page.locator("#download").click()
            assert (
                dl.value.path().read_bytes() == Path("docs/sample-" + sample + ".zip").read_bytes()
            )
            with page.expect_download() as dl:
                page.locator("#report").click()
            assert "debug.log" not in dl.value.path().read_text()
        assert not errors, errors
        print("PASS isolated demo, four samples, downloads and diagnostic privacy", width)
        page.close()
    browser.close()
