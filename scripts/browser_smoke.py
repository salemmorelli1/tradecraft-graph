"""Exercise a full match, save/resume, timed expiration and screen handoff via the UI."""

import os
import sys
from pathlib import Path

from controller_smoke import controller
from playwright.sync_api import Page, sync_playwright


def check(page: Page, url: str) -> None:
    errors: list[str] = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.on(
        "response",
        lambda r: errors.append(f"{r.status} {r.url}") if r.status >= 400 else None,
    )
    page.set_default_timeout(5000)
    page.clock.install()
    page.goto(url)
    loc = page.locator

    def click(action: str, extra: str = "") -> None:
        loc(f'[data-do="{action}"]{extra}').first.click()

    def layout() -> None:
        for w in (320, 390, 740, 768, 900, 920, 1024, 1366):
            page.set_viewport_size({"width": w, "height": 800})
            assert page.evaluate("document.documentElement.scrollWidth<=innerWidth"), w

    layout()
    assert loc("#difficulty button").count() == 10
    for i in range(1, 11):
        click("difficulty", f'[data-n="{i}"]')
        assert f"{i} / 10" in loc(".difficulty").inner_text()
    click("help")
    page.keyboard.press("Escape")
    loc("#seed").fill("1")
    click("start")
    assert loc(".seat").count() == 8 and "10/10" in loc("#liveLevel").inner_text()
    click("question", '[data-n="2"]')
    layout()
    click("ask")
    assert loc(".hub strong").inner_text() in ("720", "960")
    initial = loc(".recent").inner_text()
    click("seat", '[data-n="1"]')
    click("pin", '[data-role="0"]')
    click("level")
    click("live", '[data-n="1"]')
    assert "1/10" in loc("#liveLevel").inner_text()
    assert initial == loc(".recent").inner_text()
    page.reload()
    click("resume")
    assert "Owl" in loc(".cast").inner_text()
    assert "1/10" in loc("#liveLevel").inner_text()
    assert initial == loc(".recent").inner_text()
    click("reset")
    click("grid")
    layout()
    assert loc(".cell").count() == 32
    for _ in range(60):
        if loc(".ending").count():
            raise AssertionError("Unexpected loss in reference case")
        if not loc(".matrix").count():
            click("grid")
        if loc(".cell.exact").count() == 4:
            break
        if loc("[data-do=hint]:enabled").count():
            click("hint")
            click("ask")
        else:
            click("end")
            click("advance")
    assert loc(".cell.exact").count() == 4
    for r in range(4):
        loc(f'.cell.exact[data-role="{r}"]').click()
    assert loc(".cell.pinned").count() == 4
    click("submit")
    click("confirm")
    assert "Case solved" in loc(".ending").inner_text()
    assert "100/100" in loc(".result").inner_text()
    layout()
    print("Solo case solved with 100/100 after a mid-game level change and resume")
    click("retry")
    assert "1,680" in loc(".hub").inner_text()
    click("home")
    page.set_viewport_size({"width": 390, "height": 844})
    click("mode", '[data-id="duel"]')
    click("start")
    click("replace")
    click("end")
    click("advance")
    assert loc(".seat").count() == 0 and loc(".cast").count() == 0
    click("pass")
    assert loc(".redlist").is_visible()
    click("rival")
    assert "detective" in loc(".interlude").inner_text()
    click("pass")
    assert "Grand entrance" in loc(".summary").inner_text()
    assert "RIVAL" in loc(".recent").inner_text().upper()
    click("home")
    click("mode", '[data-id="clock"]')
    click("start")
    click("replace")
    assert loc(".entry").count() >= 14 and loc("[data-do=grid]").count() == 0
    click("home")
    page.clock.fast_forward(601000)
    click("resume")
    assert "clock ran out" in loc(".ending").inner_text()
    click("retry")
    click("help")
    page.clock.fast_forward(601000)
    assert "clock ran out" in loc(".ending").inner_text()
    assert not loc("#dialog").is_visible()
    assert not errors, errors
    print("Passed screen handoffs, timed expiry, replay and eight viewport widths")


if __name__ == "__main__":
    default = Path(__file__).resolve().parents[1] / "dist/site/index.html"
    target = sys.argv[1] if len(sys.argv) > 1 else default.as_uri()
    with sync_playwright() as p:
        browser = p.chromium.launch(
            executable_path=os.environ.get("GAME_CHROMIUM") or None,
            args=["--disable-gpu"],
        )
        try:
            check(browser.new_page(), target)
            controller(browser.new_page(), target)
        finally:
            browser.close()
