"""Deterministic Gamepad API input through the public controls in Chromium."""

from playwright.sync_api import Page, expect

PAD = """
window.pro = {index:2, id:"Nintendo Switch Pro Controller (057e)", connected:true,
  mapping:"standard", axes:[0,0,0,0], buttons:Array.from({length:18},()=>({pressed:false,value:0}))};
window.pro.buttons[1].pressed=true;
Object.defineProperty(navigator,"getGamepads",{value:()=>[null,null,window.pro]});
"""


def sample(page: Page, expression: str = "") -> None:
    page.evaluate(
        "()=>{"
        + expression
        + ";return new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r(true))))}"
    )


def tap(page: Page, index: int) -> None:
    sample(page, f"pro.buttons[{index}].pressed=true")
    sample(page, f"pro.buttons[{index}].pressed=false")


def navigate(page: Page, selector: str, step: int = 7, limit: int = 65) -> None:
    """Reach a control via sequential pad navigation, including after a re-render."""
    for _ in range(limit):
        if page.locator(selector + ":focus").count():
            return
        tap(page, step)
    raise AssertionError(f"Could not focus {selector} with the controller")


def controller(page: Page, url: str) -> None:
    faults: list[str] = []
    page.on("pageerror", lambda exc: faults.append(str(exc)))
    page.set_default_timeout(4500)
    page.add_init_script(PAD)
    page.goto(url)
    loc = page.locator
    expect(loc("#padOpen")).to_contain_text("Switch Pro")
    sample(page)
    expect(loc("#padPanel")).to_be_hidden()
    sample(page, "pro.buttons[1].pressed=false")
    tap(page, 8)
    expect(loc("#padName")).to_have_text("Switch Pro connected")
    for width in (320, 390, 820, 1366):
        page.set_viewport_size({"width": width, "height": 800})
        assert loc("#padPanel").evaluate("e=>e.scrollWidth<=e.clientWidth"), width
    # Calibrate and remap through the settings UI. Never inject game state.
    sample(page, "pro.axes[0]=0.23")
    loc("#padCenter").click()
    expect(loc("#padLeft")).to_have_attribute("style", "transform: translate(0px, 0px);")
    loc("#padDead").fill("25")
    loc("[data-bind=top]").click()
    tap(page, 2)
    expect(loc("[data-bind=top] small")).to_have_text("#2")
    expect(loc("[data-bind=left] small")).to_have_text("#3")
    loc("[data-bind=horizontal]").click()
    sample(page, "pro.axes[2]=-1")
    sample(page, "pro.axes.fill(0)")
    expect(loc("[data-bind=horizontal] small")).to_contain_text("Axis 2 −")
    page.reload()
    expect(loc("#padOpen")).to_contain_text("Switch Pro")
    sample(page, "pro.buttons[1].pressed=false")
    tap(page, 8)
    expect(loc("#padPercent")).to_have_text("25%")
    expect(loc("[data-bind=top] small")).to_have_text("#2")
    expect(loc("[data-bind=horizontal] small")).to_contain_text("Axis 2 −")
    loc("#padReset").click()
    expect(loc("[data-bind=top] small")).to_have_text("#3")
    loc("[data-bind=ok]").click()
    sample(page, "pro.connected=false")
    expect(loc("#padCapture")).to_be_hidden()
    expect(loc("#padOpen")).to_contain_text("Controller")
    # Reconnect a non-standard controller with a held button in a sparse slot.
    sample(page, 'pro.mapping=""; pro.connected=true; pro.buttons[1].pressed=true')
    expect(loc("#padTip")).to_contain_text("Raw input")
    expect(loc("#padPanel")).to_be_visible()
    sample(page, "pro.buttons[1].pressed=false")
    tap(page, 0)
    expect(loc("#padPanel")).to_be_hidden()
    tap(page, 9)
    expect(loc("dialog[open]")).to_contain_text("How to play")
    tap(page, 0)
    expect(loc("dialog[open]")).to_have_count(0)
    # A small drift must not move focus. Larger stick deflections should.
    sample(page, "pro.axes[1]=-0.08")
    initial = page.evaluate("document.activeElement.outerHTML")
    sample(page, "pro.axes[1]=-0.95")
    assert page.evaluate("document.activeElement.outerHTML") != initial
    sample(page, "pro.axes.fill(0)")
    tap(page, 0)
    match(page)
    assert not faults, faults
    print("Switch Pro passed standard and raw layouts, remapping, reconnect and gameplay")


def match(page: Page) -> None:
    loc = page.locator
    expect(loc("#menu")).to_be_visible()
    # Prepare a reproducible case. From here on only controller events play the game.
    loc("#seed").fill("1")
    tap(page, 3)
    for _ in range(4):
        tap(page, 14)
    tap(page, 1)
    expect(loc(".difficulty")).to_contain_text("1 / 10")
    tap(page, 0)
    tap(page, 1)
    expect(loc(".seat")).to_have_count(8)
    tap(page, 5)
    tap(page, 1)
    expect(loc("#dialogTitle")).to_contain_text("Seat 2")
    tap(page, 0)
    tap(page, 2)
    expect(loc(".ledger")).to_be_visible()
    tap(page, 2)
    tap(page, 3)
    expect(loc(".cell")).to_have_count(32)
    # Use hints and end turns, then navigate to each proven role.
    for _ in range(60):
        if loc(".cell.exact").count() == 4:
            break
        tap(page, 0)
        if loc("[data-do=hint]:enabled").count():
            tap(page, 1)
            expect(loc("[data-do=ask]")).to_be_focused()
            tap(page, 1)
        else:
            expect(loc("[data-do=end]")).to_be_focused()
            tap(page, 1)
            tap(page, 1)
            if not loc(".matrix").count():
                tap(page, 3)
    expect(loc(".cell.exact")).to_have_count(4)
    tap(page, 3)
    tap(page, 3)
    for _ in range(4):
        navigate(page, ".cell.exact:not(.pinned)")
        tap(page, 1)
    expect(loc(".cell.pinned")).to_have_count(4)
    navigate(page, "[data-do=submit]")
    sample(page, "pro.buttons[1].pressed=true")
    sample(page)
    expect(loc("[data-do=confirm]")).to_be_visible()
    sample(page, "pro.buttons[1].pressed=false")
    tap(page, 1)
    expect(loc(".ending")).to_contain_text("Case solved")
    navigate(page, ".ending [data-do=home]")
    tap(page, 1)
    tap(page, 5)
    tap(page, 0)
    tap(page, 1)
    expect(loc("[data-do=end]")).to_contain_text("Pass to rival")
    tap(page, 2)
    tap(page, 7)
    expect(loc("[data-do=end]")).to_be_focused()
    tap(page, 1)
    sample(page, "pro.buttons[1].pressed=true")
    sample(page)
    expect(loc("[data-do=pass]")).to_be_visible()
    sample(page, "pro.buttons[1].pressed=false")
    tap(page, 1)
    expect(loc(".redlist")).to_be_visible()
    tap(page, 1)
    expect(loc("[data-do=pass]")).to_be_visible()
