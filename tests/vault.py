# 4P3X PreFlight™ · 4P3X AI™ · Kyzel Kreates™ · MIT
import os, pathlib, json
from playwright.sync_api import sync_playwright, expect

with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH"))
    for single in [True, False]:
        ctx = b.new_context(viewport={"width": 390, "height": 844}, offline=single)
        page = ctx.new_page()
        page.set_default_timeout(4500)
        errors = []
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.goto(
            pathlib.Path("../4P3X-PreFlight-v4.3.0-Offline.html").resolve().as_uri()
            if single
            else "http://127.0.0.1:4173/"
        )
        l = lambda i: page.locator("#" + i)
        click = lambda i: l(i).click()
        secret = "unit-synthetic-token-045"
        phrase = "synthetic long phrase"
        click("vbutton")
        for i in ["vpass", "vrepeat"]:
            l(i).fill(phrase)
        click("vopen")
        expect(l("vinside")).to_be_visible()
        l("vlabel").fill("Demo team")
        l("vtoken").fill("rejected-token")
        if not single:
            click("vtest")
            expect(l("vmsg")).to_contain_text("401")
        l("vtoken").fill(secret)
        if not single:
            click("vtest")
            expect(l("vmsg")).to_contain_text("Read succeeded")
        click("vsave")
        expect(l("vsaved")).to_contain_text("Demo team")
        expect(l("vtoken")).to_have_value("")
        raw = page.evaluate("JSON.stringify(localStorage)")
        assert all(k not in raw for k in [secret, phrase, "Demo team"])
        click("vlock")
        page.reload()
        click("vbutton")
        l("vpass").fill("wrong")
        click("vopen")
        expect(l("vmsg")).to_contain_text("Wrong passphrase")
        l("vpass").fill(phrase)
        click("vopen")
        expect(l("vsaved")).to_contain_text("Demo team")
        if not single:
            page.screenshot(path="../4P3X-PreFlight-v4.3.0-Vault.png")
            l("vsaved").get_by_text("Use", exact=True).click()
            expect(l("mode")).to_have_text("Vault")
            expect(page.locator("article input").first).to_be_disabled()
            click("refresh")
            expect(l("notice")).to_contain_text("Read-only")
            page.locator("#settings summary").click()
            for i in ["backup", "logs"]:
                with page.expect_download() as d:
                    click(i)
                assert secret not in pathlib.Path(d.value.path()).read_text()
            page.clock.install()
            page.clock.fast_forward(301000)
            page.mouse.click(1, 1)
            expect(l("mode")).to_have_text("Empty")
            expect(page.locator("article")).to_have_count(0)
            click("vbutton")
            l("vpass").fill(phrase)
            click("vopen")
        page.on("dialog", lambda d: d.accept())
        l("vsaved").get_by_text("Remove").click()
        expect(l("vsaved")).to_be_empty()
        click("vlock")
        page.evaluate(
            "()=>{let k='RepoCleaner.vault.1',v=JSON.parse(localStorage[k]);v.cipher[0]^=1;localStorage[k]=JSON.stringify(v)}"
        )
        click("vbutton")
        l("vpass").fill(phrase)
        click("vopen")
        expect(l("vmsg")).to_contain_text("damaged")
        assert not errors, errors
        print(
            "PASS vault persistence, wrong passphrase, removal, tamper denial",
            "offline file" if single else "companion, 401, mock read, refresh, export, idle lock",
        )
        ctx.close()
    b.close()
