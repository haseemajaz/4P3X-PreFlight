# 4P3X PreFlight™ · 4P3X AI™ · Kyzel Kreates™ · MIT
import threading, functools, http.server, os, pathlib, tempfile, zipfile, json, hashlib, base64
from playwright.sync_api import sync_playwright, expect

with tempfile.TemporaryDirectory() as tmp, sync_playwright() as p:
    b = p.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH"))
    z = tmp + "/web.zip"
    with zipfile.ZipFile(z, "w", zipfile.ZIP_DEFLATED) as f:
        f.writestr("index.html", "<h1>Hello</h1>")
    ctx = b.new_context(viewport={"width": 360, "height": 800})
    page = ctx.new_page()
    page.set_default_timeout(5000)
    errors = []
    writes = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    blob = b"test"
    sha = hashlib.sha1(b"blob 4\0" + blob).hexdigest()

    def route(rt):
        req = rt.request
        if req.url.startswith(("file:", "http://127.0.0.1:")):
            return rt.continue_()
        url = req.url.split("?")[0]
        data = {}
        if req.method in ["POST", "PATCH", "DELETE"]:
            writes.append((url, req.method))
            if req.method == "POST":
                assert req.post_data_buffer[:2] == b"PK"
                data = {"id": "new", "site_id": "abc"}
        elif req.method == "GET":
            if url.endswith("/sites"):
                data = [{"name": "sandbox", "id": "abc"}]
            elif url.endswith("/deploys"):
                data = []
            elif url.endswith("/user/repos"):
                data = [
                    dict(
                        id=i,
                        full_name="lab/r" + str(i),
                        private=False,
                        permissions={"admin": True},
                        default_branch="main",
                        updated_at="2026-10-10",
                    )
                    for i in [1, 2]
                ]
            elif "/commits/" in url:
                data = {"sha": "first", "commit": {"tree": {"sha": "tree"}}}
            elif "/trees/" in url:
                data = {
                    "truncated": False,
                    "tree": [dict(type="blob", mode="100644", sha=sha, size=4, path="index.html")],
                }
            elif "/blobs/" in url:
                data = {"content": base64.b64encode(blob).decode()}
            else:
                errors.append(url)
                return rt.abort()
        rt.fulfill(
            status=200,
            headers={
                "Access-Control-Allow-Origin": "*",
                "Access-Control-Allow-Headers": "authorization,content-type",
                "Access-Control-Allow-Methods": "DELETE,POST,PATCH,HEAD,GET,OPTIONS",
            },
            json=data,
        )

    ctx.route("**/*", route)
    if os.getenv("STUDIO_WEB"):
        zipfile.ZipFile("../4P3X-PreFlight-v4.3.0-PWA.zip").extractall(tmp + "/site")

        class Handler(http.server.SimpleHTTPRequestHandler):
            def log_message(self, *args):
                pass

        httpd = http.server.ThreadingHTTPServer(
            ("127.0.0.1", 0), functools.partial(Handler, directory=tmp + "/site")
        )
        threading.Thread(target=httpd.serve_forever, daemon=True).start()
        page.goto("http://127.0.0.1:" + str(httpd.server_port))
    else:
        page.goto(pathlib.Path("../4P3X-PreFlight-v4.3.0-Offline.html").resolve().as_uri())
    l = lambda k: page.locator("#" + k)
    click = lambda k: l(k).click()
    fill = lambda k, v: l(k).fill(v)

    def section(k):
        d = l(k).locator("xpath=ancestor::details[1]")
        if d.get_attribute("open") is None:
            d.locator("summary").click()

    def get(k):
        with page.expect_download() as ev:
            click(k)
        return ev.value.path()

    phrase = "mock secure passphrase"

    def execute():
        fill("proof", phrase)
        fill("answer", l("challenge").inner_text().split(" within")[0][5:])
        click("execute")
        expect(l("notice")).to_contain_text("accepted")

    click("ask3")
    fill("query3", "show failed deployments")
    click("run3")
    expect(page.locator("article")).to_have_count(2)
    l("level").select_option("Assistant")
    fill("query3", "prepare cleanup")
    click("run3")
    expect(l("decisions")).to_contain_text("failure")
    click("ask3")
    page.evaluate("window.scrollTo(0,0)")
    page.screenshot(path="../4P3X-PreFlight-v4.3.0-Projects.png")
    assert page.evaluate("document.documentElement.scrollWidth<=innerWidth")
    section("diagnose3")
    fill("log3", "Cannot find module. password = mockvalue12345")
    click("diagnose3")
    expect(l("diagnosis")).to_contain_text("Possible secret")
    expect(l("diagnosis")).to_contain_text("imports")
    section("cost3")
    fill("service3", "test")
    fill("units3", "40")
    fill("quota3", "20")
    fill("rate3", "0.5")
    click("cost3")
    expect(l("costResult")).to_contain_text("£10.00")
    section("track3")
    fill("url3", "https://127.0.0.1")
    click("track3")
    expect(l("result3")).to_contain_text("public HTTPS")
    fill("url3", "https://example.org")
    click("health3")
    expect(l("sites3")).to_contain_text("HTTP 200")
    section("report3")
    assert "studio/" not in get("report3").read_text()
    snap = get("snapshot3")
    l("verify3").set_input_files(snap)
    expect(l("backupResult")).to_contain_text("matches")
    section("zip3")
    if os.getenv("GITHUB_SAMPLE"):
        l("zip3").set_input_files(os.environ["GITHUB_SAMPLE"])
        click("inspect3")
        expect(l("archiveResult")).to_contain_text("1 files")
        expect(l("archiveResult")).to_contain_text("Upload disabled")
        print("PASS GitHub ZIP inspection and non-static upload refusal")
    l("zip3").set_input_files([z, z])
    click("inspect3")
    expect(l("archiveResult")).to_contain_text("Identical")
    click("vbutton")
    fill("vpass", phrase)
    fill("vrepeat", phrase)
    click("vopen")
    for provider in ["GitHub", "Netlify"]:
        l("vprovider").select_option(provider)
        fill("vlabel", provider)
        fill("vtoken", "dummy-provider-key")
        click("vsave")
        expect(l("vsaved")).to_contain_text(provider)
    encrypted = get("vaultOut")
    assert "dummy-provider-key" not in encrypted.read_text()
    click("scanVault")
    expect(l("mode")).to_have_text("Scan")
    expect(page.locator("article")).to_have_count(3)
    click("vbutton")
    l("vsaved").get_by_text("Manage", exact=True).last.click()
    expect(l("notice")).to_contain_text("Netlify")
    page.locator("article button").first.click()
    expect(page.locator("article button").first).to_contain_text("Protected")
    click("refresh")
    expect(page.locator("article button").first).to_contain_text("Protected")
    page.once("dialog", lambda d: d.accept())
    page.locator("article button").first.click()
    expect(page.locator("article button").first).to_contain_text("☆")
    page.locator("article input").first.check()
    click("open3")
    l("zip3").set_input_files(z)
    click("inspect3")
    expect(l("archiveResult")).to_contain_text("ready")
    click("ship3")
    expect(l("result3")).to_contain_text("Operator")
    l("level").select_option("Operator")
    click("back")
    page.locator("article input").first.check()
    click("open3")
    click("ship3")
    execute()
    assert len(writes) == 1 and writes[0][0].endswith("/sites/abc/deploys")
    click("vbutton")
    l("vsaved").get_by_text("Manage", exact=True).first.click()
    expect(l("notice")).to_contain_text("GitHub")
    page.locator("article input").first.check()
    click("open3")
    source = get("source3")
    l("zip3").set_input_files(source)
    click("inspect3")
    expect(l("archiveResult")).to_contain_text("Source backup verified")
    click("back")
    l("act").select_option("Delete")
    click("plan")
    execute()
    assert writes[-1][1] == "DELETE"
    click("refresh")
    expect(page.locator("article input")).to_have_count(2)
    for x in page.locator("article input").all():
        x.check()
    l("act").select_option("Archive")
    click("plan")
    execute()
    assert [m for _, m in writes] == ["POST", "DELETE", "PATCH", "PATCH"]
    click("panic")
    expect(l("mode")).to_have_text("Empty")
    expect(l("level")).to_have_value("Restricted")
    page.evaluate("localStorage.clear()")
    click("vbutton")
    fill("vpass", phrase)
    l("vaultIn").set_input_files(encrypted)
    expect(l("vsaved")).to_contain_text("GitHub")
    assert not errors, errors
    print(
        "PASS studio · commands, plans, reports, website, private URL block, estimates, ZIP comparison, vault export and restore, combined scan, Observer denial, mock Netlify ZIP upload, source verification, mock GitHub delete and bulk archive, panic lock"
    )
    b.close()
