# 4P3X PreFlight™ · 4P3X AI™ · Kyzel Kreates™ · MIT
import os, json, pathlib
from playwright.sync_api import sync_playwright, expect

with sync_playwright() as p:
    b = p.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH"))
    for standalone in [True, False]:
        ctx = b.new_context(viewport={"width": 390, "height": 844}, offline=standalone)
        t = ctx.new_page()
        t.set_default_timeout(3500)
        errs = []
        t.on("pageerror", lambda e: errs.append(str(e)))
        t.goto(
            pathlib.Path("../4P3X-PreFlight-v4.3.0-Offline.html").resolve().as_uri()
            if standalone
            else "http://127.0.0.1:4173/"
        )
        L = t.locator
        expect(L("article")).to_have_count(14)
        assert t.evaluate("document.documentElement.scrollWidth<=innerWidth")
        if not standalone:
            t.evaluate("navigator.serviceWorker.ready.then(()=>true)")
            ctx.set_offline(True)
            t.reload()
            expect(L("article")).to_have_count(14)
            ctx.set_offline(False)
        t.screenshot(path="../4P3X-PreFlight-v4.3.0-Mobile.png")
        L("article input").nth(6).check()
        L("#act").select_option("Delete")
        L("#plan").click()
        expect(L("#notice")).to_contain_text("Production protected")
        L("#none").click()
        L("article input").nth(0).check()
        L("article input").nth(1).check()
        L("#act").select_option("Archive")
        L("#plan").click()
        expect(L("#execute")).to_be_disabled()
        L("#answer").fill("TEST ARCHIVE 2")
        L("#execute").click()
        expect(L(".tag", has_text="Archived")).to_have_count(3)
        L("#links").click()
        expect(L("article")).to_have_count(8)
        with t.expect_download() as d:
            L("#backup").click()
        assert len(json.loads(pathlib.Path(d.value.path()).read_text())["inventory"]) == 14
        if not standalone:
            L("#live").click()
            expect(L("#mode")).to_have_text("Live")
            L("#level").select_option("Operator")
            L("article input").first.check()
            L("#act").select_option("Archive")
            L("#plan").click()
            expect(L("#dialog")).to_be_visible()
            phrase = L("#challenge").inner_text().split(" within")[0][5:]
            L("#answer").fill(phrase)
            L("#execute").click()
            expect(L("#notice")).to_contain_text("changed")
            L("#refresh").click()
            expect(L("article input")).to_have_count(1)
            L("article input").first.check()
            L("#plan").click()
            expect(L("#dialog")).to_be_visible()
            L("#answer").fill(L("#challenge").inner_text().split(" within")[0][5:])
            L("#execute").click()
            expect(L("#notice")).to_contain_text("unattempted")
            assert "Request accepted" in L("#list").inner_text()
        assert not errs, errs
        print(
            "PASS",
            (
                "offline HTML"
                if standalone
                else "offline PWA reload, mocked live stale denial and archive"
            ),
            "mobile, production block, bulk approval, inventory export",
        )
        ctx.close()
    b.close()
