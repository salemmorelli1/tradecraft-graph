// Standalone Gamepad API adapter. Game state and actions belong to input.js.
// Keep the adapter portable so the extracted games also work on file://.
"use strict";
window.setupGamepad = function setupGamepad(game) {
  const $ = (id) => document.getElementById(id);
  const opener = $("padOpen");
  const icon =
    '<svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true"><path d="M8 6h8c3 0 4 1 5 5l1 6c.3 3-2.5 3.8-4 2l-3-3H9l-3 3c-1.5 1.8-4.3 1-4-2l1-6c1-4 2-5 5-5Z"/><path d="M6 11h4M8 9v4m7-1h.1m2-2h.1"/></svg>';
  opener.innerHTML = icon + '<span id="padLabel">Controller</span>';
  const panel = document.createElement("dialog");
  panel.id = "padPanel";
  panel.setAttribute("aria-labelledby", "padTitle");
  panel.innerHTML = `
  <div class="padHead"><div><div class="padEyebrow">${game.title}</div><h2 id="padTitle">Controller</h2></div>
  <button id="padDone" type="button" aria-label="Close controller settings">Done</button></div>
  <div class="padBody">
    <div class="padMonitor">
      <div class="padStick" aria-hidden="true"><i id="padLeft"></i></div>
      <div><strong id="padName" role="status"></strong><div id="padReading">Press any button</div></div>
      <div class="padStick" aria-hidden="true"><i id="padRight"></i></div>
    </div>
    <p id="padTip"></p>
    <div class="padOptions">
      <label>Button layout<select id="padLayout"><option value="auto">Automatic</option><option value="switch">Nintendo Switch Pro</option><option value="standard">Standard</option></select></label>
      <label>Dead zone <output id="padPercent"></output><input id="padDead" type="range" min="5" max="45" step="1" value="15"></label>
    </div>
    <div class="padTools"><button id="padCenter">Center sticks</button><button id="padReset">Restore defaults</button></div>
    <h3>Button bindings</h3>
    <p>Choose a control below to reassign it. Move with the left stick or D-pad. Use ZL / ZR to step through each control.</p>
    <div id="padMap"></div>
    <p>${game.tip} Controller preferences stay in this browser.</p>
  </div>
  <div id="padCapture" hidden><span id="padPrompt" role="status"></span><button id="padCancel">Cancel</button></div>`;
  document.body.append(panel);
  const legend = document.createElement("div");
  legend.id = "padKeys";
  legend.setAttribute("aria-label", "Controller shortcuts");
  document.querySelector("header").after(legend);
  const notice = document.createElement("div");
  notice.id = "padNotice";
  notice.setAttribute("role", "status");
  notice.hidden = true;
  document.body.append(notice);
  let noticeTimer;
  function say(msg) {
    clearTimeout(noticeTimer);
    notice.textContent = msg;
    notice.hidden = false;
    noticeTimer = setTimeout(() => (notice.hidden = true), 3500);
  }

  const axes = {
    horizontal: "Left stick →",
    vertical: "Left stick ↓",
    scroll: "Right stick ↓",
  };
  const actions = {
    ok: "Select",
    back: "Back",
    top: game.top,
    left: game.left,
    prev: game.previous,
    next: game.next,
    before: "Previous control",
    after: "Next control",
    settings: "Controller",
    help: "How to play",
    up: "Up",
    down: "Down",
    west: "Left",
    east: "Right",
  };
  const base = {
    ok: 0,
    back: 1,
    top: 3,
    left: 2,
    prev: 4,
    next: 5,
    before: 6,
    after: 7,
    settings: 8,
    help: 9,
    up: 12,
    down: 13,
    west: 14,
    east: 15,
  };
  const keys = Object.keys(base);
  const taps = keys.filter(
    (k) => !["up", "down", "west", "east", "before", "after"].includes(k),
  );
  const axisKeys = Object.keys(axes);
  const defaultAxes = { horizontal: 1, vertical: 2, scroll: 4 }; // Signed, one-based indices
  const cap = (x, l, h) => Math.max(l, Math.min(x, h));
  const pressed = (b) => Boolean(b?.pressed || b?.value > 0.55);
  const options = ["auto", "switch", "standard"];
  let device = null,
    profile = "",
    isNintendo = false,
    config,
    bindings,
    names;
  let prev = [],
    hold = "",
    repeatAt = 0,
    locked = true,
    visibleFocus = null;
  let capturing = null,
    returnTo = null,
    connected = false,
    frameTime = 0;
  const raw = (pad, i) =>
    Number.isFinite(pad.axes[i]) ? cap(pad.axes[i], -1, 1) : 0;
  const standard = () => device?.mapping === "standard";
  const recognized = (pad = device) =>
    /nintendo|switch|pro controller|057e/i.test(pad?.id || "");
  const fresh = () => ({
    layout: "auto",
    dead: 15,
    buttons: {},
    axes: { ...defaultAxes },
    rest: [],
  });
  const storeKey = () => game.key + ".controls.v1." + profile;
  const nintendo = () =>
    config.layout === "switch" || (config.layout === "auto" && recognized());
  function layout() {
    isNintendo = nintendo();
    names = {
      ok: isNintendo ? "A" : "A / ×",
      back: isNintendo ? "B" : "B / ○",
      top: isNintendo ? "X" : "Y / △",
      left: isNintendo ? "Y" : "X / □",
      prev: isNintendo ? "L" : "LB",
      next: isNintendo ? "R" : "RB",
      before: isNintendo ? "ZL" : "LT",
      after: isNintendo ? "ZR" : "RT",
      settings: "−",
      help: "+",
      up: "↑",
      down: "↓",
      west: "←",
      east: "→",
    };
    bindings = {
      ...base,
      ...(isNintendo ? { ok: 1, back: 0 } : {}),
      ...config.buttons,
    };
  }
  function load() {
    profile = [
      recognized() ? "switch" : "other",
      standard() ? "std" : "raw",
      device?.axes.length,
      device?.buttons.length,
    ].join(".");
    config = fresh();
    if (device)
      try {
        const s = JSON.parse(localStorage.getItem(storeKey()));
        if (s && options.includes(s.layout)) {
          config.layout = s.layout;
          if (Number.isInteger(s.dead)) config.dead = cap(s.dead, 5, 45);
          const buttons = keys.map((k) => s.buttons?.[k]);
          if (
            buttons.every((n) => Number.isInteger(n) && n >= 0 && n < 128) &&
            new Set(buttons).size === keys.length
          )
            config.buttons = Object.fromEntries(
              keys.map((k, i) => [k, buttons[i]]),
            );
          const mapped = axisKeys.map((k) => s.axes?.[k]);
          if (
            mapped.every(
              (n) => Number.isInteger(n) && n !== 0 && Math.abs(n) <= 64,
            ) &&
            new Set(mapped.map(Math.abs)).size === axisKeys.length
          )
            config.axes = Object.fromEntries(
              axisKeys.map((k, i) => [k, mapped[i]]),
            );
          if (Array.isArray(s.rest))
            config.rest = s.rest
              .slice(0, device.axes.length)
              .map((v) => (Number.isFinite(v) && Math.abs(v) < 0.4 ? v : 0));
        }
      } catch {}
    layout();
  }
  function save() {
    if (!device) return;
    try {
      localStorage.setItem(
        storeKey(),
        JSON.stringify({ ...config, buttons: bindings }),
      );
    } catch {
      $("padTip").textContent =
        "Settings work in this tab. Browser storage is unavailable.";
    }
  }
  function value(index) {
    const i = Math.abs(index) - 1;
    if (!device || device.axes[i] === undefined) return 0;
    const v = cap(
      (raw(device, i) - (config.rest[i] || 0)) * Math.sign(index),
      -1,
      1,
    );
    const d = config.dead / 100;
    return Math.sign(v) * Math.max(0, (Math.abs(v) - d) / (1 - d));
  }
  function render() {
    const label = isNintendo ? "Switch Pro" : "Gamepad";
    opener.classList.toggle("padOnline", connected);
    $("padLabel").textContent = connected ? label : "Controller";
    opener.title = connected
      ? label + " connected · Controller settings (−)"
      : "Controller settings";
    $("padName").textContent = connected
      ? label + " connected"
      : "No controller connected";
    $("padReading").textContent = connected
      ? "Move a stick or press a button"
      : "Waiting for input";
    $("padTip").textContent = connected
      ? (standard()
          ? "Check the live sticks and buttons."
          : "Raw input detected. Check the bindings below.") +
        " Choose Nintendo Switch Pro if A and B are reversed."
      : "Connect a Switch Pro via Bluetooth or a USB data cable. Press a button with this tab active. If needed, try the HTTPS game in a desktop browser.";
    $("padLayout").value = config.layout;
    $("padDead").value = config.dead;
    $("padPercent").textContent = config.dead + "%";
    for (const id of ["padLayout", "padDead", "padCenter", "padReset"])
      $(id).disabled = !device;
    $("padMap").innerHTML = [...keys, ...axisKeys]
      .map((k) => {
        const a = k in axes,
          n = a ? config.axes[k] : bindings[k];
        return (
          '<button type="button" data-bind="' +
          k +
          '" ' +
          (!device ? "disabled" : "") +
          "><kbd>" +
          (a ? "↔" : names[k]) +
          "</kbd><span>" +
          (a ? axes[k] : actions[k]) +
          "</span><small>" +
          (a ? "Axis " + (Math.abs(n) - 1) + (n < 0 ? " −" : "") : "#" + n) +
          "</small></button>"
        );
      })
      .join("");
    legend.hidden = !connected;
    // Keep a compact reference visible between moves. Game UI determines context.
    const keycap = (k, label, cls = "") =>
      '<span class="' + cls + '"><kbd>' + k + "</kbd>" + label + "</span>";
    const context = (k, setup, play) =>
      keycap(k, setup, "padSetup") + keycap(k, play, "padPlay");
    legend.innerHTML =
      keycap(names.ok, "Select") +
      keycap(names.back, "Back") +
      context(names.prev + " / " + names.next, game.setupPair, game.playPair) +
      context(names.top, "Level", actions.top) +
      context(names.left, game.setupLeft, actions.left) +
      keycap("−", "Controller", "padExtra");
    game.status?.(connected, isNintendo);
    monitor([]);
  }
  function monitor(held) {
    const point = (id, x, y) =>
      ($(id).style.transform = "translate(" + x * 14 + "px," + y * 14 + "px)");
    point(
      "padLeft",
      value(config.axes.horizontal),
      value(config.axes.vertical),
    );
    point("padRight", value(3), value(config.axes.scroll));
    if (!device) return;
    const active = keys.filter((k) => held[bindings[k]]);
    const index = held.findIndex(Boolean);
    const reading =
      active.map((k) => names[k] + " · " + actions[k]).join("  ") ||
      (index >= 0 ? "Button #" + index : "Move a stick or press a button");
    if ($("padReading").textContent !== reading)
      $("padReading").textContent = reading;
    for (const b of $("padMap").children)
      b.classList.toggle("padHeld", active.includes(b.dataset.bind));
  }
  const scope = () =>
    panel.open ? panel : game.dialog.open ? game.dialog : document;
  const visible = (el) =>
    !!el &&
    !el.disabled &&
    el.getClientRects().length > 0 &&
    scope().contains(el);
  function choices() {
    return [
      ...scope().querySelectorAll(
        "button:enabled,select:enabled,input:enabled,summary",
      ),
    ].filter(visible);
  }
  function clear() {
    visibleFocus?.classList.remove("padfocus");
    visibleFocus = null;
  }
  function focus(el) {
    clear();
    if (!visible(el)) return;
    el.classList.add("padfocus");
    visibleFocus = el;
    el.focus({ preventScroll: true });
    el.scrollIntoView({
      block: "nearest",
      inline: "nearest",
      behavior: "instant",
    });
  }
  function first() {
    if (panel.open) return $("padDone");
    return game.primary() || choices()[0];
  }
  function current() {
    const el = document.activeElement;
    return visible(el) && el.matches("button,input,select,summary")
      ? el
      : first();
  }
  function open() {
    if (game.dialog.open || panel.open) return;
    returnTo = current() === opener ? first() : current();
    panel.showModal();
    render();
    focus($("padDone"));
    panel.scrollTop = 0;
  }
  function done() {
    if (capturing) {
      cancel();
      return;
    }
    panel.close();
    if (device) focus(visible(returnTo) ? returnTo : first());
    else clear();
  }
  opener.onclick = open;
  $("padDone").onclick = done;
  panel.oncancel = (e) => {
    e.preventDefault();
    done();
  };
  panel.addEventListener("click", (e) => {
    if (e.target !== panel) return;
    const r = panel.getBoundingClientRect();
    if (
      e.clientX < r.left ||
      e.clientX > r.right ||
      e.clientY < r.top ||
      e.clientY > r.bottom
    )
      done();
  });
  $("padLayout").onchange = () => {
    config.layout = $("padLayout").value;
    config.buttons = {};
    layout();
    render();
    save();
    locked = true;
  };
  $("padDead").oninput = () => {
    config.dead = Number($("padDead").value);
    $("padPercent").textContent = config.dead + "%";
    save();
  };
  $("padCenter").onclick = () => {
    if (!device) return;
    config.rest = Array.from(device.axes, (n) => (Math.abs(n) < 0.4 ? n : 0));
    $("padTip").textContent =
      "Stick centers saved. Release both sticks and check the dots.";
    save();
  };
  $("padReset").onclick = () => {
    config = fresh();
    layout();
    render();
    save();
    locked = true;
    $("padTip").textContent = "Default bindings and stick settings restored.";
  };
  function cancel() {
    if (!capturing) return;
    const key = capturing.key;
    capturing = null;
    $("padCapture").hidden = true;
    panel.querySelector(".padBody").inert = false;
    locked = true;
    focus(panel.querySelector('[data-bind="' + key + '"]'));
  }
  $("padCancel").onclick = cancel;
  $("padMap").onclick = (e) => {
    const key = e.target.closest("[data-bind]")?.dataset.bind;
    if (!device || !key || capturing) return;
    capturing = {
      key,
      baseline: Array.from(device.axes),
      end: performance.now() + 12000,
      ready: !device.buttons.some(pressed),
    };
    $("padPrompt").textContent =
      key in axes
        ? "Release buttons, then move " + axes[key] + "."
        : "Press the button for " + actions[key] + ".";
    $("padCapture").hidden = false;
    panel.querySelector(".padBody").inert = true;
    focus($("padCancel"));
  };
  function capture(held, t) {
    const { key, baseline, end, ready } = capturing;
    if (t > end) {
      cancel();
      return;
    }
    if (!ready) {
      capturing.ready = !held.some(Boolean);
      return;
    }
    const axis = key in axes;
    const index = axis
      ? device.axes.findIndex((v, i) => Math.abs(v - baseline[i]) > 0.65)
      : held.findIndex(Boolean);
    if (index < 0) return;
    const map = axis ? config.axes : bindings;
    const next = axis
      ? (index + 1) * Math.sign(device.axes[index] - baseline[index])
      : index;
    const other = Object.keys(map).find(
      (k) => Math.abs(map[k]) === Math.abs(next),
    );
    if (other && other !== key) map[other] = map[key];
    map[key] = next;
    config.buttons = { ...bindings };
    render();
    save();
    cancel();
    $("padTip").textContent =
      (axes[key] || actions[key]) +
      " reassigned." +
      (other && other !== key
        ? " Swapped with " + (axes[other] || actions[other]) + "."
        : "");
  }
  // Never use held buttons as clicks. Only navigation and scrolling repeat.
  function adjust(el, d) {
    if (el.matches("select")) {
      const list = Array.from(el.options).filter((o) => !o.disabled);
      if (!list.length) return;
      el.value =
        list[
          (list.indexOf(el.selectedOptions[0]) + d + list.length) % list.length
        ].value;
      el.dispatchEvent(new Event("change", { bubbles: true }));
      focus(el.isConnected ? el : current());
    } else {
      el.value = cap(
        (Number(el.value) || 0) + d,
        Number(el.min || 0),
        Number(el.max || 999999999),
      );
      el.dispatchEvent(new Event("input", { bubbles: true }));
    }
  }
  function step(k) {
    const from = current(),
      items = choices();
    if (!from || !items.length) return;
    const dir = ["up", "west", "before"].includes(k) ? -1 : 1;
    const linear = () =>
      focus(items[(items.indexOf(from) + dir + items.length) % items.length]);
    if (k === "before" || k === "after") return linear();
    const horizontal = k === "west" || k === "east";
    if (horizontal && from.matches("select,input")) return adjust(from, dir);
    // Prefer neighbors in the same row or column, with a linear escape route.
    const midpoint = (el) => {
      const r = el.getBoundingClientRect(),
        x = r.left + r.width / 2,
        y = r.top + r.height / 2;
      return horizontal ? [x, y] : [y, x];
    };
    const [x, y] = midpoint(from);
    let best = null,
      score = Infinity;
    for (const el of items) {
      const [a, b] = midpoint(el);
      const along = (a - x) * dir;
      const cost = along + Math.abs(b - y) * 2.6;
      if (along > 3 && cost < score) {
        best = el;
        score = cost;
      }
    }
    if (best) focus(best);
    else linear();
  }
  function action(k) {
    if (panel.open) {
      if (["back", "settings", "help"].includes(k)) done();
      else if (k === "ok") {
        const el = current();
        if (el?.matches("select")) adjust(el, 1);
        else if (el?.matches("button")) el.click();
      }
      return;
    }
    if (k === "settings" && !game.dialog.open) return open();
    if (k === "ok") {
      const el = current();
      if (!el) return;
      if (el.matches("select")) return adjust(el, 1);
      if (el.matches("input")) return step("after");
      if (el === opener) return open();
      el.click();
      focus(game.after(el) || first());
    } else {
      const el = game.shortcut(k);
      if (el) focus(el);
      else if (!visible(visibleFocus)) focus(first());
    }
  }
  const direction = (h, x, y) => {
    if (h[bindings.up]) return "up";
    if (h[bindings.down]) return "down";
    if (h[bindings.west]) return "west";
    if (h[bindings.east]) return "east";
    if (h[bindings.before]) return "before";
    if (h[bindings.after]) return "after";
    if (Math.max(Math.abs(x), Math.abs(y)) < 0.42) return "";
    if (Math.abs(x) > Math.abs(y)) return x > 0 ? "east" : "west";
    return y > 0 ? "down" : "up";
  };
  function poll(t) {
    requestAnimationFrame(poll);
    const dt = cap(t - frameTime, 0, 50);
    frameTime = t;
    if (document.hidden) return;
    let pads = [];
    try {
      pads = Array.from(navigator.getGamepads?.() || []).filter(
        (p) => p?.connected && p.buttons.length >= 2,
      );
    } catch {}
    const pad =
      pads.find(recognized) ||
      pads.find((p) => p.mapping === "standard") ||
      pads[0] ||
      null;
    const changed =
      pad?.index !== device?.index ||
      pad?.id !== device?.id ||
      pad?.mapping !== device?.mapping ||
      pad?.buttons.length !== device?.buttons.length ||
      pad?.axes.length !== device?.axes.length;
    device = pad;
    if (changed) {
      connected = !!device;
      cancel();
      clear();
      hold = "";
      prev = [];
      locked = true;
      load();
      render();
      if (device) focus(first());
      if (!panel.open && !game.dialog.open)
        say(
          device
            ? (isNintendo ? "Switch Pro" : "Gamepad") +
                " connected · − Controls"
            : "Controller disconnected · Use touch or keyboard",
        );
    }
    if (!device) return;
    const held = device.buttons.map(pressed);
    if (panel.open) monitor(held);
    if (capturing) {
      capture(held, t);
      return;
    }
    const x = value(config.axes.horizontal),
      y = value(config.axes.vertical),
      z = value(config.axes.scroll);
    const d = direction(held, x, y);
    if (locked) {
      prev = held;
      hold = "";
      if (!held.some(Boolean) && !d) locked = false;
      return;
    }
    const tap = taps.find((k) => held[bindings[k]] && !prev[bindings[k]]);
    prev = held;
    // Some dialogs appear asynchronously, e.g. when the last film frame ends.
    if (
      game.dialog.open &&
      !visibleFocus?.isConnected &&
      !panel.open &&
      game.dialog.contains(document.activeElement) &&
      game.autoFocus?.(document.activeElement)
    ) {
      focus(document.activeElement);
    }
    if (tap) {
      action(tap);
      hold = "";
      return;
    }
    if (d && (d !== hold || t >= repeatAt)) {
      step(d);
      repeatAt = t + (d === hold ? 140 : 365);
    }
    hold = d;
    if (z) {
      const scroller = scope() === document ? game.scroll() : scope();
      scroller?.scrollBy({ top: z * dt * 0.8, behavior: "instant" });
    }
  }
  document.addEventListener("pointerdown", clear, true);
  document.addEventListener("keydown", clear, true);
  document.addEventListener("visibilitychange", () => {
    locked = true;
    hold = "";
    if (capturing) cancel();
  });
  load();
  render();
  requestAnimationFrame(poll);
};
