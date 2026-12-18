# 4P3X PreFlight™ · 4P3X AI™ · Kyzel Kreates™ · MIT
from playwright.sync_api import sync_playwright, expect
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import os, zipfile, tempfile, threading, functools, json, urllib.parse, pathlib

with tempfile.TemporaryDirectory() as folder, sync_playwright() as pw:
    zipfile.ZipFile("../4P3X-PreFlight-v4.3.0-PWA.zip").extractall(folder)

    class Handler(SimpleHTTPRequestHandler):
        def log_message(self, *a):
            pass

    http = ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Handler, directory=folder))
    threading.Thread(target=http.serve_forever, daemon=True).start()
    b = pw.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH"))
    for file in (False, True):
        ctx = b.new_context(viewport={"width": 390, "height": 844})
        page = ctx.new_page()
        page.set_default_timeout(6000)
        writes = []
        errors = []
        rev = "demo"
        fail = False
        page.on("pageerror", lambda e: errors.append(str(e)))

        def route(rt):
            req = rt.request
            u = urllib.parse.urlparse(req.url)
            if u.hostname == "127.0.0.1" or u.scheme == "file":
                return rt.continue_()
            if u.hostname not in ("api.netlify.com", "api.github.com"):
                errors.append("host")
                return rt.abort()
            if (
                req.method != "OPTIONS"
                and req.headers.get("authorization") != "Bearer synthetic-test-key"
            ):
                errors.append("key")
                return rt.abort()
            data = {}
            if req.method == "GET":
                if u.path == "/api/v1/sites":
                    data = [dict(id="abc", name=rev)]
                elif u.path == "/api/v1/sites/abc/deploys":
                    data = [
                        dict(id="d1", name="production", state="ready", context="production"),
                        dict(id="d2", name="preview", state="ready", context="deploy-preview"),
                    ]
                elif u.path == "/user/repos":
                    data = [
                        dict(
                            id=2,
                            full_name="demo/public",
                            private=False,
                            permissions={"admin": True},
                        ),
                        dict(id=3, full_name="demo/private", private=True),
                        dict(id=4, full_name="demo/unknown", private=False),
                    ]
                else:
                    errors.append(u.path)
            elif req.method != "OPTIONS":
                writes.append((req.method, u.path))
                if fail:
                    return rt.abort()
                if req.method == "POST" and len(writes) > 1:
                    data = {"id": "test-build", "site_id": "abc"}
            rt.fulfill(
                status=200,
                headers={
                    "Access-Control-Allow-Origin": "*",
                    "Access-Control-Allow-Headers": "authorization,content-type",
                    "Access-Control-Allow-Methods": "DELETE, PATCH, POST, GET, OPTIONS",
                },
                json=data,
            )

        ctx.route("**/*", route)
        page.goto(
            pathlib.Path("../4P3X-PreFlight-v4.3.0-Offline.html").resolve().as_uri()
            if file
            else "http://127.0.0.1:" + str(http.server_port)
        )
        l = lambda k: page.locator("#" + k)
        click = lambda k: l(k).click()
        phrase = "vault mock password"
        click("vbutton")
        for k in ["vpass", "vrepeat"]:
            l(k).fill(phrase)
        click("vopen")

        def add(provider):
            l("vprovider").select_option(provider)
            l("vlabel").fill(provider + " test")
            l("vtoken").fill("synthetic-test-key")
            click("vsave")
            l("vsaved").get_by_text("Manage", exact=True).last.click()
            expect(l("notice")).to_contain_text(provider)

        def plan(i, a):
            page.locator("article input").nth(i).check()
            l("act").select_option(a)
            click("plan")

        def go(password=phrase):
            expect(l("dialog")).to_be_visible()
            l("proof").fill(password)
            l("answer").fill("bad")
            expect(l("execute")).to_be_disabled()
            l("answer").fill(l("challenge").inner_text()[5:].split(" within")[0])
            click("execute")

        add("Netlify")
        l("level").select_option("Operator")
        plan(1, "Delete")
        expect(l("notice")).to_contain_text("Production protected")
        click("none")
        plan(0, "Deploy")
        go("wrong")
        expect(l("notice")).to_contain_text("verification failed")
        plan(0, "Deploy")
        rev = "changed"
        go()
        expect(l("notice")).to_contain_text("Resource changed")
        rev = "demo"
        assert writes == []
        plan(0, "Deploy")
        if not file:
            page.screenshot(path="../4P3X-PreFlight-v4.3.0-Review.png")
        go()
        expect(l("notice")).to_contain_text("Unconfirmed")
        click("refresh")
        plan(0, "Deploy")
        go()
        expect(l("notice")).to_contain_text("Request accepted")
        assert writes == [("POST", "/api/v1/sites/abc/builds")] * 2
        click("refresh")
        plan(2, "Delete")
        go()
        expect(l("notice")).to_contain_text("Request accepted")
        assert writes[-1] == ("DELETE", "/api/v1/deploys/d2")
        click("vbutton")
        add("GitHub")
        plan(1, "Delete")
        expect(l("notice")).to_contain_text("Private")
        click("none")
        plan(2, "Delete")
        expect(l("notice")).to_contain_text("admin permission unconfirmed")
        click("none")
        plan(0, "Delete")
        expect(l("notice")).to_contain_text("source ZIP")
        click("none")
        plan(0, "Archive")
        fail = True
        go()
        expect(l("notice")).to_contain_text("Unconfirmed")
        assert writes[-1] == ("PATCH", "/repos/demo/public") and len(writes) == 4
        assert not errors, errors
        print(
            "PASS direct",
            "HTML" if file else "extracted PWA",
            "mock Netlify build and preview delete, blocked unverified delete and failed GitHub archive without retry, wrong password, stale, private and production denials",
        )
        ctx.close()
    http.shutdown()
    b.close()
