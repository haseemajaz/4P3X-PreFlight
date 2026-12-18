# 4P3X PreFlight™ · 4P3X AI™ · Kyzel Kreates™ · MIT
import os, pathlib, zipfile, json, io
from playwright.sync_api import sync_playwright, expect

with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH"))
    for web in [False, True]:
        page = b.new_page(viewport={"width": 360, "height": 780})
        page.set_default_timeout(4500)
        errors = []
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.on("dialog", lambda d: d.accept())
        page.goto(
            "http://127.0.0.1:4173/"
            if web
            else pathlib.Path("../4P3X-PreFlight-v4.3.0-Offline.html").resolve().as_uri()
        )
        L = lambda x: page.locator("#" + x)
        click = lambda x: L(x).click()
        fill = lambda x, v: L(x).fill(v)

        def tool(x):
            page.locator('[data-tool="' + x + '"]').click()
            assert page.evaluate("document.documentElement.scrollWidth<=innerWidth")

        def download(x):
            with page.expect_download() as d:
                click(x)
            return d.value.path()

        tool("map4")
        fill("find4", "harbour")
        expect(L("maplist4")).to_contain_text("production")
        click("impact4")
        expect(L("effect4")).to_contain_text("related records")
        tool("lab4")
        click("tryChecker")
        expect(L("cliVerdict")).to_contain_text("PASS")
        L("strictCheck").check()
        expect(L("cliVerdict")).to_contain_text("REVIEW")
        L("freezeCheck").check()
        fill("growthCheck", "25")
        expect(L("cliCommand")).to_contain_text("candidate.zip baseline.zip")
        expect(L("cliCommand")).to_contain_text("--max-growth-kb 25")
        fill("growthCheck", "-1")
        expect(L("copyCommand")).to_be_disabled()
        fill("growthCheck", "")
        print("PASS command builder, strict mode and invalid growth denial")
        expect(L("repair4")).to_contain_text("missing local reference")
        L("copy4").select_option("1")
        expect(L("repair4")).to_contain_text("passed")
        assert "Harbour" in L("repair4").inner_text()
        L("comparePanel").locator("summary").click()
        click("showChange")
        expect(L("snippet")).to_contain_text("line 1")
        fill("budget", "0")
        expect(L("releaseBadge")).to_contain_text("Check limit")
        fill("budget", "5000")
        L("diagnostic").locator("xpath=ancestor::details[1]").locator("summary").click()
        diagnostic = download("saveDiagnostic").read_text()
        assert (
            "REVIEW" in diagnostic
            and "Harbour" not in diagnostic
            and "index.html" not in diagnostic
        )
        report = download("issueReport").read_text()
        assert "Harbour" not in report and "index.html" not in report
        assert json.loads(report)["change"]["added"] == 1
        assert page.evaluate("document.documentElement.scrollWidth<=innerWidth")
        print("PASS release panel, line preview, budget, counts-only report")
        assert "harbour-v2" in download("docs4").read_text()
        L("consent4").check()
        assert "project/app.js" in zipfile.ZipFile(download("handover4")).namelist()
        pw4 = "test secret phrase"
        fill("password4", pw4)
        backup = download("seal4")
        assert b"Welcome" not in backup.read_bytes()
        L("recovery4").locator("xpath=ancestor::details[1]").locator("summary").click()
        L("recovery4").set_input_files(backup)
        fill("recoverpass4", pw4)
        assert "index.html" in zipfile.ZipFile(download("recover4")).namelist()
        data = io.BytesIO()
        with zipfile.ZipFile(data, "w") as archive:
            archive.writestr("demo-main/index.html", "<h1>Private example</h1>")
            archive.writestr("demo-main/debug.log", "sample")
        L("unwrap").check()
        expect(L("assets4")).to_be_hidden()
        L("files4").set_input_files(
            {"name": "wrapped.zip", "mimeType": "application/zip", "buffer": data.getvalue()}
        )
        click("rescue4")
        expect(L("rootHint")).to_contain_text("excludes one outer")
        expect(L("releaseBadge")).to_contain_text("Privacy review")
        expect(L("repair4")).not_to_contain_text("Private example")
        L("consent4").check()
        click("handover4")
        expect(L("status4")).to_contain_text("remove sensitive")
        assert "debug.log" not in download("issueReport").read_text()
        print("PASS wrapper handling, clearing stale selection, privacy and handover denial")
        tool("finance4")
        fill("service4", "demo")
        fill("used4", "120")
        fill("included4", "100")
        fill("rate4", "1")
        click("cost4")
        expect(L("money4")).to_contain_text("OVER LIMIT")
        fill("service4", "other")
        fill("included4", "200")
        click("compare4")
        expect(L("money4")).to_contain_text("savings £20.00")
        tool("proof4")
        L("choices4").locator("input").first.check()
        fill("author4", "<script>bad()</script>")
        assert "<script>" not in download("portfolio4").read_text()
        assert (
            json.loads(zipfile.ZipFile(download("evidence4")).read("records.json"))["mode"]
            == "Simulation"
        )
        tool("desk4")
        fill("pass4", pw4)
        data = download("save4")
        assert b"harbour" not in data.read_bytes()
        fill("pass4", pw4)
        L("load4").set_input_files(data)
        click("open4")
        expect(L("mode")).to_have_text("Imported")
        expect(page.locator("article input").first).to_be_disabled()
        tool("finance4")
        expect(L("money4")).to_contain_text("OVER LIMIT")
        click("panic")
        expect(L("mode")).to_have_text("Empty")
        tool("lab4")
        expect(L("assets4")).to_be_hidden()
        assert not errors, errors
        print(
            "PASS v4 map, rescue, recovery, finance, exports, encrypted workspace and lock",
            "web" if web else "file",
        )
        page.close()
    b.close()
