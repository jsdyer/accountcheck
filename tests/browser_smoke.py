"""Exercise all calculators at the production subpath and check client-side privacy."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import os
from pathlib import Path
import shutil
import tempfile
import threading

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]


class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def exercise(browser, base, screenshots, width):
    page = browser.new_page(viewport={"width": width, "height": 880})
    page.set_default_timeout(5000)
    errors, requests = [], []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on("request", lambda request: requests.append(request.url))
    page.route("**/assets/tool-metrics.js", lambda route: route.fulfill(
        content_type="application/javascript", body="/* shared site asset */"))
    page.goto(base)
    get = lambda field: page.locator("#"+field)
    read = lambda field: get(field).inner_text()
    assert "Account Check" in page.locator("h1").inner_text()
    assert get("quick").is_visible() and get("plans").is_hidden()
    assert get("fund").bounding_box()["y"] < 800
    assert "$60.00" in read("quick-result")
    assert "4.50" in read("threshold")
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
    assert not any(r for r in requests if not r.startswith(base) and not r.endswith("/assets/tool-metrics.js"))
    requests.clear()
    page.screenshot(path=str(screenshots / f"waiver-{width}.png"), full_page=True)
    get("miss").click()
    assert get("months").input_value() == "11"
    assert "$45.00" in read("quick-result")
    get("months").fill("8")
    assert "break even" in read("quick-result")
    assert get("waiver-count").input_value() == "8"
    assert get("outcomes").locator("span").count() == 13
    assert get("outcomes").locator(".current").get_attribute("data-direction") == "even"
    get("waiver-count").press("ArrowLeft")
    assert get("months").input_value() == "7" and "Earning interest" in read("quick-result")
    get("waiver-count").press("End")
    assert get("months").input_value() == "12"
    get("fee").fill('<img src=x>')
    assert get("fee").get_attribute("aria-invalid") == "true"
    assert get("quick-summary").is_hidden() and get("miss").is_disabled()
    assert get("quick-detail").is_hidden()
    assert page.locator("img").count() == 0
    get("restore-quick").click()
    assert "$60.00" in read("quick-result")
    get("plans-tab").click()
    assert "$30.00" in read("plan-result") and page.url == base+"#plans"
    assert get("a-net").inner_text() == "$0.00"
    assert get("b-net").inner_text() == "-$30.00"
    assert get("schedules").locator("tbody tr").count() == 24
    get("dipMonth").select_option("4")
    assert "$15.00" in read("plan-result")
    assert "$15.00" in get("schedules").locator("tbody tr").nth(3).inner_text()
    assert read("a-net") == read("a-subtotal") == "-$15.00"
    assert get("inspect-month").input_value() == "4"
    assert get("schedules").locator("tr.marked").count() == 2
    assert "$15.00" in read("month-lines")
    get("prior").click()
    assert "Waived" in read("month-lines") and "*" in read("month-lines")
    get("following").click()
    assert get("inspect-month").input_value() == "4"
    get("debits").fill("12")
    assert "$57.00" in read("plan-result") and "Plan B" in read("plan-result")
    get("dip").fill("4500")
    assert get("plan-summary").is_hidden() and get("breakdown").is_hidden()
    assert get("dip").get_attribute("aria-invalid") == "true"
    get("load").click()
    assert get("dip").is_disabled()
    assert get("breakdown").is_visible()
    get("scenario").select_option(index=2)
    get("load").click()
    assert "$30.00" in read("plan-result") and "Plan B" in read("plan-result")
    get("scenario").select_option(index=1)
    get("load").click()
    assert get("average").input_value() == "500"
    get("scenario").select_option(index=0)
    get("load").click()
    get("b-term").fill("0")
    assert get("b-promo").is_disabled() and "$60.00" in read("plan-result")
    get("b-included").fill("")
    assert get("b-extraFee").is_disabled() and "$12.00" in read("plan-result")
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
    page.screenshot(path=str(screenshots / f"plans-{width}.png"), full_page=True)
    page.emulate_media(media="print")
    assert get("print").is_hidden() and get("schedules").is_visible()
    assert get("quick").is_hidden() and get("month-lines").is_hidden()
    page.emulate_media(media="screen")
    get("quick-tab").click()
    assert "$60.00" in read("quick-result")
    assert not requests, requests
    assert not errors, errors
    assert page.evaluate("localStorage.length + sessionStorage.length") == 0
    page.get_by_role("link", name="Is a savings promo worth switching for?").click()
    page.wait_for_url(base+"savings-promo/")
    assert page.locator('link[rel="canonical"]').get_attribute("href") == "https://coolcode.ca/accountcheck/savings-promo/"
    assert read("net") == "$43.01" and read("stay") == "$98.63"
    assert "3.6694%" in read("threshold")
    assert get("amount").bounding_box()["y"] < 800
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
    page.screenshot(path=str(screenshots / f"offer-{width}.png"), full_page=True)
    requests.clear()
    if width < 761:
        assert "$43.01" in read("jump")
        get("jump").click()
        assert get("receipt").bounding_box()["y"] <= 100
    assert read("day30") == "$26.57 ahead" and read("day90") == "$6.31 behind"
    assert "79 days" in read("catch-up") and "2027" in read("catch-up")
    get("regularRate").fill("3")
    assert read("net") == "$43.01" and read("day90") == "$43.01 ahead"
    assert "steady" in read("catch-up")
    get("regularRate").fill("1")
    get("eligibility").select_option("new")
    get("excluded").fill("3000")
    get("cap").fill("4000")
    assert "$4,000.00" in read("split") and "$6,000.00" in read("split")
    assert "less by moving" in read("outcome")
    assert page.locator("#cases [aria-current]").inner_text() == "-"+read("net")
    page.get_by_role("button",name="153 days").click()
    assert get("end").input_value() == "2027-06-02" and "151 days" in read("timing")
    get("delay").fill("154")
    assert get("breakdown").is_hidden() and get("variants").is_hidden()
    assert get("delay").get_attribute("aria-invalid") == "true" and get("after").is_hidden()
    get("delay").fill("153")
    assert "no earning days" in read("threshold")
    get("amount").fill("100000000")
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
    page.context.grant_permissions(["clipboard-read", "clipboard-write"])
    get("share").click()
    page.wait_for_function("document.querySelector('#copied').innerText.startsWith('Link copied')")
    assert page.evaluate("navigator.clipboard.readText()") == "https://coolcode.ca/accountcheck/savings-promo/"
    get("reset").click()
    assert get("excluded").is_hidden() and read("net") == "$43.01"
    page.emulate_media(media="print")
    assert get("print").is_hidden() and get("receipt").is_visible() and get("variants").is_visible()
    assert get("after").is_visible()
    assert not requests, requests
    assert not errors, errors
    assert page.evaluate("localStorage.length + sessionStorage.length") == 0
    page.emulate_media(media="screen")
    page.get_by_role("link", name="Compare two plans over a year").click()
    page.wait_for_url(base+"#plans")
    assert get("plans").is_visible() and get("quick").is_hidden()
    assert get("plans-tab").get_attribute("aria-pressed") == "true"
    assert "$30.00" in read("plan-result")
    get("quick-tab").click()
    assert page.url == base and get("quick").is_visible()
    assert not errors, errors
    page.close()


def main():
    screenshots = ROOT / "browser-checks"
    screenshots.mkdir(exist_ok=True)
    with tempfile.TemporaryDirectory() as temporary:
        shutil.copytree(ROOT / "dist", Path(temporary) / "accountcheck")
        server = ThreadingHTTPServer(("127.0.0.1", 0), partial(QuietHandler, directory=temporary))
        threading.Thread(target=server.serve_forever, daemon=True).start()
        try:
            with sync_playwright() as p:
                browser = p.chromium.launch(executable_path=os.environ.get("CHROMIUM_PATH"))
                for width in (1280, 360):
                    exercise(browser, f"http://127.0.0.1:{server.server_port}/accountcheck/", screenshots, width)
                browser.close()
            print("Account Check passed at phone and desktop widths.")
        finally:
            server.shutdown()
            server.server_close()


if __name__ == "__main__":
    main()
