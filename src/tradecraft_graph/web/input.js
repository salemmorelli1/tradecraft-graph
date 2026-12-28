// Route pad input through the same controls, deadline checks and confirmations as clicks.
"use strict";
(() => {
  const dialog = document.getElementById("dialog");
  const menu = document.getElementById("menu");
  const find = (selector, root = document) =>
    Array.from(root.querySelectorAll(selector)).find(
      (el) => !el.disabled && el.getClientRects().length,
    );
  const button = (action, root = document) =>
    find('[data-do="' + action + '"]', root);
  const click = (action) => button(action)?.click();
  const primary = () => {
    if (dialog.open) {
      return (
        find('[data-do="live"][aria-pressed="true"]', dialog) ||
        find('#content button:not([data-do="close"])', dialog) ||
        button("close", dialog)
      );
    }
    if (!menu.hidden) return button("resume") || button("start");
    return (
      find(".interlude button,.ending button") ||
      button("hint") ||
      button("end") ||
      button("seat")
    );
  };
  let seat = 0;
  function after(el) {
    const { do: action, n, id, role } = el.dataset;
    if (action === "seat") seat = Number(n);
    if (["start", "replace", "newcase", "retry", "resume"].includes(action))
      seat = 0;
    if (dialog.open) return primary();
    switch (action) {
      case "mode":
        return find('[data-do="mode"][data-id="' + id + '"]');
      case "difficulty":
        return find('[data-do="difficulty"][data-n="' + n + '"]');
      case "hint":
        return button("ask") || primary();
      case "question":
      case "file":
        return find("select[data-field]") || primary();
      case "pin":
        return (
          find('.cell[data-n="' + n + '"][data-role="' + role + '"]') ||
          find('.seat[data-n="' + n + '"]') ||
          primary()
        );
      case "grid":
        return find(".cell");
      case "board":
        return button("seat");
      case "notes":
        return button("notes");
      case "sound":
      case "roll":
        return el;
      case "close":
        return find(".seat.picked") || primary();
      default:
        return primary();
    }
  }
  function shortcut(key) {
    if (dialog.open) {
      if (key === "back" || key === "help") {
        button("close", dialog)?.click();
        return find(".seat.picked") || primary();
      }
      return;
    }
    if (key === "help") {
      click("help");
      return primary();
    }
    if (key === "back") {
      if (find('[data-do="notes"][aria-pressed="true"]')) click("asktab");
      return primary();
    }
    if (key === "prev" || key === "next") {
      const dir = key === "prev" ? -1 : 1;
      if (!menu.hidden) {
        const modes = Array.from(menu.querySelectorAll("[data-do=mode]"));
        const i = modes.indexOf(find('[data-do="mode"][aria-pressed="true"]'));
        modes[(i + dir + modes.length) % modes.length]?.click();
        return find('[data-do="mode"][aria-pressed="true"]');
      }
      const active = document.activeElement;
      if (!button("board")) return;
      if (active?.matches(".seat,.cell")) seat = Number(active.dataset.n);
      seat = (seat + dir + 8) % 8;
      if (find(".cell"))
        return find(
          '.cell[data-n="' +
            seat +
            '"][data-role="' +
            (active.dataset.role || 0) +
            '"]',
        );
      return find('.seat[data-n="' + seat + '"]');
    }
    if (key === "top") {
      if (!menu.hidden)
        return find('#difficulty [aria-pressed="true"]') || primary();
      if (!button("grid")) return;
      click(find(".cell") ? "board" : "grid");
      return (
        find('.cell[data-n="' + seat + '"]') ||
        find('.seat[data-n="' + seat + '"]')
      );
    }
    if (key === "left") {
      if (!menu.hidden) return find("#seed");
      if (!button("notes")) return;
      const reading = !!find(".ledger");
      click(reading ? "asktab" : "notes");
      return reading ? primary() : button("notes");
    }
  }
  window.setupGamepad({
    title: "Midnight Masquerade",
    key: "masque",
    dialog,
    primary,
    after,
    shortcut,
    setupPair: "Mode",
    playPair: "Mask",
    setupLeft: "Case number",
    top: "Deductions",
    left: "Clues",
    previous: "Previous mask",
    next: "Next mask",
    scroll: () => find(".ledger") || window,
    tip: "L / R switch modes or masks. X opens difficulty or deductions. Y selects the case number or toggles clues. Use ← / → to edit fields. Right stick scrolls. The timed clock keeps running.",
  });
})();
