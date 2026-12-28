"use strict";
(() => {
  const $ = (id) => document.getElementById(id);
  const G = globalThis.Masque,
    { masks, roles, actions, grades } = G;
  const paths = {
    arrow: "M3 12h17m-6-6 6 6-6 6",
    close: "m6 6 12 12M6 18 18 6",
    solo: "M5 7h14l2 12H3L5 7ZM12 7V3M10 3h4M8 12v2m8-2v2",
    duel: "M4 20v-2a5 5 0 0 1 10 0v2M9 11a4 4 0 1 1 0-8 4 4 0 1 1 0 8M16 4a4 4 0 0 1 0 7m1 3q4 .5 4 6",
    clock:
      "M9 2h6m-3 0v3m7 1 2-2m-9 5v5l3 1m-3 7a8.5 8.5 0 1 1 0-17 8.5 8.5 0 0 1 0 17",
    mute: "M4 9h4l5-5v16l-5-5H4Zm13 1 5 5m0-5-5 5",
    audio: "M3 9h4l5-5v16l-5-5H3Zm13-1a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14",
    dice: "M4 3h16l1 1v16l-1 1H4l-1-1V4Zm3 4h.1m9.9 10h.1M12 12h.1M8 16h.1M16 8h.1",
    jewel:
      "M2 9l5-6h10l5 6-10 12L2 9Zm0 0h20M7 3l1 6 4 12 4-12 1-6M8 9l4-6 4 6",
    ring: "M12 21a9 9 0 1 1 0-18 9 9 0 1 1 0 18Zm0-6a3 3 0 1 1 0-6 3 3 0 1 1 0 6",
    grid: "M3 3h18v18H3Zm0 6h18M3 15h18M9 3v18m6-18v18",
    book: "M4 5h16v16H4Zm4-3v6m8-6v6M8 12h8m-8 4h5",
    eye: "M2 12q10-14 20 0-10 14-20 0Zm10 3a3 3 0 1 1 0-6 3 3 0 1 1 0 6",
    clue: "M4 15q-2-3-1-5a9 8 0 0 1 18 0q0 8-9 8l-8 3 2-5ZM8 10h.1m4 0h.1m4 0h.1",
    test: "M3 5h18v14H3ZM3 5l9 8 9-8",
    link: "M10 7l2-2a5 5 0 0 1 7 7l-2 2M7 10l-2 2a5 5 0 0 0 7 7l2-2m-5-2 6-6",
    light:
      "M6 7h12l2 12H4Zm3 0V5a3 3 0 0 1 6 0v2M5 22h14M12 10l2 4-2 2-2-2 2-4Z",
    hint: "M9 18q0-2-1-3a7 7 0 1 1 8 0q-1 1-1 3h-6Zm1 4h4",
    plus: "M12 4v16M4 12h16",
  };
  const icon = (k, size = 18) =>
    `<svg width="${size}" height="${size}" viewBox="0 0 24 24" aria-hidden="true"><path d="${paths[k]}"/></svg>`;
  const token = (m) =>
    `<span aria-hidden="true" class="token" style="--x:${((m % 4) * 100) / 3}%;--y:${m < 4 ? 0 : 100}%"></span>`;
  const modes = { solo: "Vs bot", duel: "Hot seat", clock: "Timed" };
  const modeNames = {
    solo: "Play against bot",
    duel: "Start two-player game",
    clock: "Start 10-minute clock",
  };
  const roleLabels = [
    "Planner of the heist",
    "Carries the vault key",
    "Poses as the Phantom",
    "Funds the plot",
  ];
  const storage = "masque.v1.";
  function get(k, fallback) {
    try {
      return JSON.parse(localStorage.getItem(storage + k)) ?? fallback;
    } catch {
      return fallback;
    }
  }
  function put(k, value) {
    try {
      localStorage.setItem(storage + k, JSON.stringify(value));
      return true;
    } catch {
      return false;
    }
  }
  const clampLevel = (l) => (Number.isInteger(l) && l >= 1 && l <= 10 ? l : 5);
  let mode = "solo",
    level = clampLevel(get("level", 5)),
    sound = get("sound", false),
    audio = null;
  let match = null,
    s = null,
    record = null,
    saved = get("save", null),
    pins = [],
    grid = false,
    tab = "ask",
    q,
    alertTimer,
    chosen = -1;
  if (!saved?.options) saved = null;
  const dialog = $("dialog");
  const keys = ["clue", "test", "link", "light", "book"];
  function chime(power = 1) {
    if (!sound) return;
    try {
      audio ??= new AudioContext();
      if (audio.state === "suspended") audio.resume();
      const t = audio.currentTime,
        osc = audio.createOscillator(),
        amp = audio.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(660 * power, t);
      osc.frequency.exponentialRampToValueAtTime(350 * power, t + 0.085);
      amp.gain.setValueAtTime(0.055, t);
      amp.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
      osc.connect(amp);
      amp.connect(audio.destination);
      osc.start(t);
      osc.stop(t + 0.17);
    } catch {}
  }
  function soundUI() {
    $("sound").innerHTML = icon(sound ? "audio" : "mute", 19);
    $("sound").setAttribute(
      "aria-label",
      sound ? "Mute sound" : "Enable sound",
    );
  }
  function toast(text, warn = false) {
    clearTimeout(alertTimer);
    const el = $("banner");
    el.textContent = text;
    el.hidden = false;
    el.className = warn ? "warn" : "";
    alertTimer = setTimeout(() => (el.hidden = true), 3400);
  }
  function pop(title, body, label = "Midnight Masquerade") {
    $("content").innerHTML =
      `<div class="row"><span class="eyebrow">${label}</span><button class="tool iconbutton" data-do="close" aria-label="Close">${icon("close")}</button></div><h2 id="dialogTitle">${title}</h2>${body}`;
    if (!dialog.open) dialog.showModal();
    dialog.scrollTop = 0;
  }
  function difficulty(n, live = false) {
    return `<div class="row difficulty"><strong>Bot difficulty</strong><span>${n} / 10 · ${grades[n - 1]}</span></div>
 <div class="levels" role="group" aria-label="Bot difficulty">${grades.map((g, i) => `<button type="button" data-do="${live ? "live" : "difficulty"}" data-n="${i + 1}" title="${g}" aria-pressed="${i + 1 === n}" aria-label="Level ${i + 1}">${i + 1}</button>`).join("")}</div>
 <div class="scale"><span>Gentle</span><span>Expert</span></div>`;
  }
  function menu() {
    document.body.className = "home";
    $("game").hidden = true;
    $("game").innerHTML = "";
    $("menu").hidden = false;
    $("liveLevel").hidden = true;
    $("modes").innerHTML = Object.entries(modes)
      .map(
        ([id, name]) =>
          `<button data-do="mode" data-id="${id}" aria-pressed="${mode === id}">${icon(id)}${name}</button>`,
      )
      .join("");
    $("difficulty").innerHTML = difficulty(level);
    $("difficulty").hidden = mode !== "solo";
    $("modeInfo").hidden = mode === "solo";
    $("modeInfo").textContent =
      mode === "duel"
        ? "Two players, one screen. The detective asks questions first. Pass the device to the rival to choose a move behind the curtain."
        : "Seven envelopes of exact clues. Identify all four roles in ten minutes without the automatic probability grid. The clock keeps running in menus.";
    $("start").innerHTML = modeNames[mode] + " " + icon("arrow", 22);
    $("resume").hidden = !saved;
    if (saved)
      $("resume").textContent =
        "Resume " +
        (modes[saved.options.mode] || "game") +
        " · Case " +
        saved.options.seed;
    $("roll").innerHTML = icon("dice");
  }
  function randomCase() {
    return 1000 + Math.floor(Math.random() * 999000);
  }
  function persist() {
    record.pins = pins.slice();
    saved = s.final ? null : record;
    if (!put("save", saved) && record.log.length === 0)
      toast("Saves are available in this tab only.");
  }
  function begin(rec) {
    if (
      !Number.isFinite(rec.started) ||
      !Array.isArray(rec.pins) ||
      rec.pins.length !== 4 ||
      !rec.pins.every((i) => Number.isInteger(i) && i >= -1 && i < 8) ||
      !Array.isArray(rec.log)
    )
      throw Error("Unreadable save");
    const g = G.create(rec.options, rec.started);
    for (const step of rec.log) g.act(step, rec.started);
    match = g;
    record = rec;
    s = g.view();
    pins = rec.pins.slice();
    grid = false;
    tab = s.mode === "clock" ? "notes" : "ask";
    chosen = -1;
    if (s.mode === "solo") level = s.level;
    $("seed").value = String(rec.options.seed);
    mode = s.mode;
    $("menu").hidden = true;
    $("game").hidden = false;
    document.body.className = "playing";
    $("banner").hidden = true;
    q = null;
    persist();
    render();
    window.scrollTo(0, 0);
    $("game").focus({ preventScroll: true });
  }
  function fresh(seed, playMode = mode, l = level) {
    begin({
      options: { seed, mode: playMode, level: l },
      started: Date.now(),
      log: [],
      pins: roles.map(() => -1),
    });
  }
  function act(cmd) {
    const old = s;
    try {
      s = match.act(cmd);
    } catch (e) {
      toast(e.message, true);
      return false;
    }
    record.log.push(cmd);
    if (s.phase === "blue" && s.mode !== "clock" && cmd.type !== "level") {
      q = null;
      tab = s.disabled.every(Boolean) ? "notes" : "ask";
      chosen = -1;
    }
    if (s.phase !== "blue" || s.turn !== old.turn) {
      grid = false;
      chosen = -1;
    }
    persist();
    render();
    if (s.final || s.phase !== old.phase || s.turn !== old.turn)
      window.scrollTo(0, 0);
    if (s.final) {
      chime(s.final.won ? 1.5 : 0.52);
    } else if (cmd.type === "ask") {
      const c = s.clues.at(-1);
      chime(1.12);
      if (old.heat < 75 && s.heat >= 75)
        toast(
          "Curtain warning · Lantern and Guest book close next turn.",
          true,
        );
      else if (innerWidth < 900)
        toast((c.kind === 0 ? "Whisper · " : "Confirmed · ") + c.text);
    }
    return true;
  }
  function clock() {
    const t = Math.max(0, Math.ceil((s.deadline - Date.now()) / 1000));
    return (
      String(Math.floor(t / 60)).padStart(2, "0") +
      ":" +
      String(t % 60).padStart(2, "0")
    );
  }
  function hud() {
    if (s.mode === "clock")
      return `<div class="hud timed"><div><small>Time left</small><strong id="timer">${clock()}</strong></div><div><small>Envelopes</small><strong>7 / 7</strong></div><div><small>Exact clues</small><strong>${s.clues.length}</strong></div><div><small>Objective</small>Pin all four roles</div></div>`;
    return `<div class="hud">
 <div><small>Turn</small><strong>${String(s.turn).padStart(2, "0")} <i>/ 10</i></strong></div>
 <div><div class="row"><small>Action points</small><b>${s.ap} / 10</b></div>
 <div class="segments">${Array.from({ length: 10 }, (_, i) => `<i class="${s.ap > i ? "on" : ""}"></i>`).join("")}</div></div>
 <div class="${s.heat >= 75 ? "danger" : ""}"><div class="row"><small>Alert</small><b>${s.heat}%</b></div><div class="meter"><i style="width:${s.heat}%"></i><u></u></div></div>
 <div><div class="row"><small>Rival jewels</small><b>${Math.floor(s.progress / 4)} / 3</b></div>
 <div class="stones" aria-label="${s.progress} of 12 steps">${[0, 1, 2].map((i) => `<span class="${s.progress >= 4 * i + 4 ? "taken" : ""}">${icon("jewel", 20)}<span class="segments">${[1, 2, 3, 4].map((p) => `<i class="${s.progress >= 4 * i + p ? "on" : ""}"></i>`).join("")}</span></span>`).join("")}</div></div>
 </div>`;
  }
  const percent = (n) =>
    n === 0
      ? "×"
      : n === 1
        ? "✓"
        : n < 0.01
          ? "<1%"
          : n > 0.99
            ? ">99%"
            : (n * 100).toFixed(1).replace(/\.0$/, "") + "%";
  function matrix() {
    return `<div class="matrix"><div class="line"><small>Mask</small>${roles.map((r, i) => `<b class="r${i}">${r}</b>`).join("")}</div>
 ${masks
   .map(
     (name, m) =>
       `<div class="line"><span>${token(m)}${name}</span>${roles
         .map((role, r) => {
           const p = s.matrix[r][m];
           return `<button data-do="pin" data-n="${m}" data-role="${r}" class="cell ${p === 0 ? "zero" : p === 1 ? "exact" : ""} ${pins[r] === m ? "pinned" : ""}" style="--p:${p * 0.5}" title="${role} · ${name}" aria-label="Pin ${name} as ${role}, ${percent(p)}" aria-pressed="${pins[r] === m}">${percent(p)}</button>`;
         })
         .join("")}</div>`,
   )
   .join("")}
 <p class="sub">Tap a cell to pin a guess. × ruled out · ✓ certain. Whispers shift the odds but never rule out a mask.</p></div>`;
  }
  function seatPoint(i) {
    const theta = (Math.PI * i) / 4;
    return [50 + 38 * Math.sin(theta), 50 - 38 * Math.cos(theta)];
  }
  function ballroom() {
    const active = tab === "ask" ? q : null;
    const highlight = active
      ? [0, 3].includes(active.kind)
        ? G.arc(active.b)
        : active.kind === 4
          ? [active.a]
          : active.kind === 1
            ? [active.b]
            : []
      : [];
    const preview =
      chosen >= 0 ? chosen : highlight.length === 1 ? highlight[0] : -1;
    const paths = [];
    function edge(x, y, cls) {
      const [x1, y1] = seatPoint(x),
        [x2, y2] = seatPoint(y);
      paths.push(
        `<line class="${cls}" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"/>`,
      );
    }
    masks.forEach((_, i) => edge(i, (i + 1) % 8, "rim"));
    if (highlight.length === 4)
      highlight
        .slice(1)
        .forEach((seat, i) => edge(highlight[i], seat, "bright"));
    if (preview >= 0)
      for (const offset of [1, 2, 6, 7])
        edge(preview, (preview + offset) % 8, "near");
    for (const c of s.clues)
      if (c.kind === 2 && pins[c.a] >= 0 && pins[c.b] >= 0) {
        const distance = Math.abs(pins[c.a] - pins[c.b]);
        edge(
          pins[c.a],
          pins[c.b],
          Math.min(distance, 8 - distance) <= 2 === !!c.value
            ? "correct"
            : "wrong",
        );
      }
    return `<div class="ring"><svg viewBox="0 0 100 100" class="links" aria-hidden="true"><circle cx="50" cy="50" r="38" /><circle cx="50" cy="50" r="26" stroke-dasharray="0.3 1.4"/>${paths.join("")}</svg>
 <div class="hub">${preview >= 0 ? `<strong>${masks[preview]}</strong><small>Seat ${preview + 1}</small>` : s.mode === "clock" ? `<strong>${pins.filter((i) => i >= 0).length}/4</strong><small>Roles pinned</small>` : `<strong>${s.remaining.toLocaleString("en-US")}</strong><small>Possible ${s.remaining === 1 ? "cast" : "casts"}</small>`}</div>
 ${masks
   .map((name, m) => {
     const [x, y] = seatPoint(m),
       r = pins.indexOf(m);
     return `<button data-do="seat" data-n="${m}" class="seat ${highlight.includes(m) ? "lit" : ""} ${preview === m ? "picked" : ""}" style="left:${x}%;top:${y}%" aria-label="Seat ${m + 1}, ${name}">${token(m)}<span class="name"><b>${m + 1}</b> ${name}</span>${r < 0 ? "" : `<span class="pin r${r}">${roles[r]}</span>`}</button>`;
   })
   .join("")}</div>`;
  }
  function pinPanel() {
    return `<div class="pins"><div class="row"><h3>Your cast</h3><button class="textbtn" data-do="reset">Clear pins</button></div><div class="cast">${roles.map((name, r) => `<button class="r${r}" data-do="role" data-n="${r}"><small>${name}</small><span>${pins[r] >= 0 ? masks[pins[r]] : icon("plus", 15) + " Pin"}</span></button>`).join("")}</div>
 <button class="gold wide" data-do="submit">${icon("jewel")} Make final call</button></div>`;
  }
  function board() {
    return `<section class="panel board"><div class="tabs"><button data-do="board" aria-pressed="${!grid}">${icon("ring")} Ballroom</button>${s.mode === "clock" ? "" : `<button data-do="grid" aria-pressed="${grid}">${icon("grid")} Deductions</button>`}</div>
 ${grid ? matrix() : `<div class="tabletop">${ballroom()}<p class="sub">Select a mask to pin its role or show nearby seats.</p></div>`}
 ${pinPanel()}</section>`;
  }
  function entry(c) {
    const label = c.source === "rival" ? "Rival’s slip" : actions[c.kind].name;
    return `<div class="entry ${c.kind === 0 ? "rumor" : ""}"><small>${s.mode === "clock" ? "Envelope" : "Turn"} ${c.turn} · ${label} · ${c.kind === 0 ? "75% reliable" : "Certain"}</small><p>${c.text}</p></div>`;
  }
  function ledger() {
    return `<div class="ledger">${s.clues.length ? (s.mode === "clock" ? s.clues : s.clues.slice().reverse()).map(entry).join("") : '<p class="sub">Spend action points to collect your first clue.</p>'}</div>`;
  }
  function picker(label, field, items, val, skip = -1) {
    return `<label>${label}<select data-field="${field}">${items.map((name, i) => `<option value="${i}" ${i === val ? "selected" : ""} ${i === skip ? "disabled" : ""}>${name}</option>`).join("")}</select></label>`;
  }
  function setupQuestion() {
    if (!q)
      return '<div class="tip">Choose a question above. Each type can be used once per turn. Open <b>Deductions</b> to compare the evidence.</div>';
    const k = q.kind,
      seatNames = masks.map((v, i) => i + 1 + " · " + v);
    const field1 =
      k === 4
        ? picker("Mask", "a", seatNames, q.a)
        : picker("Role", "a", roles, q.a, k === 2 ? q.b : -1);
    const field2 =
      k === 4
        ? ""
        : k === 2
          ? picker("Second role", "b", roles, q.b, q.a)
          : picker(k === 1 ? "Mask" : "First seat", "b", seatNames, q.b);
    return `<div class="askbox"><p>${actions[k].description}</p><div class="pickers">${field1}${field2}</div>
 ${
   [0, 3].includes(k)
     ? `<p class="arc">${G.arc(q.b)
         .map((i) => masks[i])
         .join(" · ")}</p>`
     : ""
 }
 <button data-do="ask" class="gold wide">${actions[k].name} · Spend ${actions[k].cost} AP ${icon("arrow")}</button>
 <p id="askError" role="status"></p></div>`;
  }
  function investigation() {
    if (s.mode === "clock")
      return `<section class="panel investigation"><div class="row sectiontitle"><h2>Seven envelopes</h2><span class="eyebrow">All certain</span></div><div class="pad smallinfo">Read the clues, pin your four guesses and make one final call. Near means 1–2 steps around the ring. Far means 3–4.</div>${ledger()}</section>`;
    const none = s.disabled.every(Boolean);
    return `<section class="panel investigation"><div class="tabs"><button data-do="asktab" aria-pressed="${tab === "ask"}">${icon("eye")} Investigate</button><button data-do="notes" aria-pressed="${tab === "notes"}">${icon("book")} Clues (${s.clues.length})</button></div>
 ${
   tab === "notes"
     ? ledger()
     : `<div class="pad">
 <div class="row listtitle"><small>Once per turn</small><button data-do="hint" class="textbtn" ${none ? "disabled" : ""}>${icon("hint", 15)} Hint</button></div>
 <div class="actionlist">${actions.map((act, k) => `<button data-do="question" data-n="${k}" aria-pressed="${q?.kind === k}" ${s.disabled[k] ? "disabled" : ""}>${icon(keys[k], 18)}<strong>${act.name}</strong><span>${s.disabled[k] || "+" + act.heat + " alert"}</span><b>${act.cost} AP</b></button>`).join("")}</div>
 ${setupQuestion()}
 ${s.clues.length ? `<div class="recent">${entry(s.clues.at(-1))}</div>` : ""}</div>`
 }
 <div class="next">
 ${s.remaining === 1 ? '<p class="success">One cast fits. Open Deductions to see the four checkmarks, then pin and submit.</p>' : none ? '<p class="sub">No useful questions left this turn.</p>' : ""}
 ${s.heat >= 75 ? '<p class="alarm">Curtain next turn · Lantern and Guest book will close.</p>' : ""}
 <button class="outline wide" data-do="end">${s.mode === "solo" ? "End turn" : "Pass to rival"} ${icon("arrow")}</button></div></section>`;
  }
  function summary() {
    const last = s.history.at(-1);
    if (s.mode === "clock")
      return "Solve the seven envelopes before the clock runs out. The clock keeps running in menus.";
    const lead = last
      ? `<strong>${s.mode === "solo" ? "Bot" : "Rival"} played ${last.name}</strong> · +${last.steps} steps. ${s.clues.some((c) => c.source === "rival" && c.turn === last.turn) ? "Look for a free clue." : last.id === "heat" ? "+35 alert." : ""}`
      : "<strong>Find the four roles.</strong> Spend action points on clues, then pin a different mask for each role.";
    return (
      lead +
      (s.lock
        ? ' <b class="alarm">Curtain · Lantern and Guest book closed.</b>'
        : "") +
      (s.progress >= 8
        ? ' <strong class="alarm">The rival can win on the next move.</strong>'
        : "")
    );
  }
  function handoff() {
    const red = s.phase === "pass-red";
    return `<section class="panel interlude"><div class="medallion">${icon("duel", 38)}</div><small>Hot seat · Turn ${s.turn}</small><h2>Pass to the ${red ? "rival" : "detective"}</h2><p>Let the other player take the screen before continuing.</p><button class="gold wide" data-do="pass">I’m the ${red ? "rival" : "detective"} ${icon("arrow")}</button></section>`;
  }
  function red() {
    return `${hud()}<section class="panel interlude rival"><small>Rival · ${s.veils} veils · ${s.smoke} distractions</small><h2>Take the jewels</h2><p>Pick one move. You need ${G.limit - s.progress} more steps. Win by taking all three jewels or holding out for ten turns.</p>
 <div class="redlist">${s.moves.map((x, i) => `<button data-do="rival" data-n="${i}"><span><b>${x.name}</b><small>${G.moves.find((m) => m.id === x.id).note}</small></span><em>+${x.steps}${x.finish ? " · Win" : ""}</em></button>`).join("")}</div></section>`;
  }
  function scorecard() {
    const f = s.final;
    const headline = f.won
      ? "Case solved"
      : s.mode === "clock"
        ? "Case unsolved"
        : "The rival wins";
    const detail = f.won
      ? "All four roles match the secret cast."
      : {
          time: "The ten-minute clock ran out.",
          turns: "The last dance ended before your final call.",
          jewels: "The third jewel disappeared.",
          verdict: "The final cast had at least one mismatch.",
        }[f.reason];
    return `<section class="panel ending"><div class="row"><span class="eyebrow">Case ${f.seed} · ${modes[s.mode]} ${s.mode === "solo" ? " / Level " + s.level : ""}</span><span class="eyebrow">${s.mode === "clock" ? "Timed" : `Turn ${s.turn} / 10`}</span></div>
 <div class="row result"><div><h2>${headline}</h2><p>${detail}</p></div><strong>${f.score}<i>/100</i></strong></div>
 <div class="answers">${f.breakdown.map((b) => `<div>${token(b.mask)}<small>${b.role}</small><h3>${masks[b.mask]}</h3><p>${b.pick === null ? "No call" : "You chose " + masks[b.pick]}</p><b class="${b.earned ? "success" : "alarm"}">${b.earned} / ${b.max} pts</b></div>`).join("")}</div>
 <div class="finalbuttons"><button class="gold" data-do="newcase">New case ${icon("arrow")}</button><button class="outline" data-do="retry">Replay case</button><button class="plain" data-do="home">Main menu</button></div>
 <details><summary>Reveal clues and rival moves</summary>
 ${s.clues.map((c, i) => `<p><b>${s.mode === "clock" ? "Envelope" : "Turn"} ${c.turn} · ${f.falseWhispers.includes(i) ? "False whisper" : actions[c.kind].name}</b> ${c.text}</p>`).join("")}
 ${s.history.map((m) => `<p>Turn ${m.turn} ${m.level ? "· Level " + m.level : ""} · ${m.name} · ${m.progress} / 12 steps</p>`).join("")}</details></section>`;
  }
  function render() {
    const live = s.mode === "solo" && s.phase === "blue";
    $("liveLevel").hidden = !live;
    if (live) $("liveLevel").innerHTML = icon("solo") + `Bot · ${s.level}/10`;
    $("game").innerHTML = s.final
      ? scorecard()
      : s.phase.startsWith("pass")
        ? handoff()
        : s.phase === "red"
          ? red()
          : `${hud()}<div class="summary">${summary()}</div><div class="layout">${board()}${investigation()}</div>`;
  }
  function help() {
    pop(
      "How to play",
      `<div class="guide">
 <h3>Win the masquerade</h3><p>Four of eight masks have a role. Find the Phantom, Key, Double and Patron. Pin a different mask for each. You get <b>one final call</b> and need all four correct to win.</p>
 <h3>Your first turn</h3>
 <ol><li>Try <b>Duet</b> for two roles. This cuts the number of possible casts. The individual odds may stay equal until you ask about a particular mask.</li>
 <li>Use <b>Guest book</b> on a mask, then spend your last two points on a <b>Calling card</b>. A hint suggests a useful question.</li>
 <li>Open <b>Deductions</b>. Tap a mask or grid cell to pin a role. Pins are your notes. They never change the evidence.</li></ol>
 <h3>Read the board</h3><p>Seats 8 and 1 are neighbors. A duet is near at 1–2 steps and far at 3–4 using the shorter path. Tap a mask to show nearby seats. For pinned duets, a teal line agrees with the clue and a red line conflicts.</p>
 <p>Only whispers can lie. Each one has a 75% chance of being true. The grid updates the odds after each clue. A cross rules a mask out. A checkmark is proof. The cast count ignores guesses and whisper reliability.</p>
 <h3>Beat the rival</h3><p>You have 10 points each turn. Each action type works once per turn. Unspent points expire. At 75 alert a curtain shuts the Lantern and Guest book for the next turn, then removes 75 alert. The rival can block one question type with a veil, raise alert or leave a free clue by rushing.</p>
 <p>Every four steps cost you a jewel. Make your call before the rival takes the third jewel or you end turn ten. From eight steps the rival can finish in one move. You can change bot level from the top bar between moves.</p>
 <h3>Switch Pro controls</h3>
 <p>Press a button to connect, then use the controller icon or − to check your layout. The left stick or D-pad moves focus. A selects, B goes back and + opens this guide. ZL and ZR step through controls in order.</p>
 <p>L and R cycle modes or masks. X focuses difficulty on the menu and toggles Deductions in play. Y selects the case number or switches between Clues and Investigate. Use left and right to edit a field and the right stick to scroll.</p>
 <h3>Other modes</h3><p><b>Hot seat</b> starts with the detective. Pass the device behind the curtain. Neither player sees the hidden cast. <b>Timed</b> opens seven envelopes with exact clues and a ten-minute clock. No bot, hints or automatic grid. Menus do not pause the clock.</p>
 <p>The same case number recreates the same cast. Replay to try a different strategy or roll the dice for a new puzzle.</p></div><button class="gold wide" data-do="close">Got it</button>`,
    );
  }
  function chooseMask(r) {
    pop(
      "Who is the " + roles[r] + "?",
      `<p>${roleLabels[r]}. Choosing an assigned mask moves it here.</p><div class="masklist">${masks.map((m, i) => `<button data-do="pin" data-n="${i}" data-role="${r}">${token(i)}${m}<small>${pins.includes(i) ? roles[pins.indexOf(i)] : s.matrix ? percent(s.matrix[r][i]) : "Seat " + (i + 1)}</small></button>`).join("")}</div>${pins[r] >= 0 ? `<button class="outline wide" data-do="pin" data-n="${pins[r]}" data-role="${r}">Remove pin</button>` : ""}`,
    );
  }
  function selectSeat(m) {
    chosen = m;
    render();
    const near = [-2, -1, 1, 2].map((k) => masks[(m + k + 8) % 8]);
    pop(
      masks[m] + " · Seat " + (m + 1),
      `<div class="spot">${token(m)}<p>Near ${near.join(", ")}.</p></div>
 <p>Pin this mask to one role. Tap a chosen role again to clear it.</p><div class="assign">${roles.map((r, i) => `<button class="outline r${i}" data-do="pin" data-n="${m}" data-role="${i}">${pins[i] === m ? "Remove " : ""}${r} ${s.matrix ? percent(s.matrix[i][m]) : ""}</button>`).join("")}</div>
 ${s.mode !== "clock" && !s.disabled[4] ? `<button class="plain wide" data-do="file" data-n="${m}">Prepare Guest book for ${masks[m]} · 5 AP</button>` : ""}`,
    );
  }
  function submit() {
    if (pins.includes(-1)) {
      chooseMask(pins.indexOf(-1));
      return;
    }
    const conflict = s.matrix && pins.some((m, i) => s.matrix[i][m] === 0);
    pop(
      "Make your final call?",
      `<p>One attempt ends the game. You need all four roles correct.</p>
 <div class="confirm">${roles.map((r, i) => `<div class="row"><strong>${r}</strong><span>${masks[pins[i]]} ${token(pins[i])}</span></div>`).join("")}</div>
 ${conflict ? '<p class="alarm">One or more pins contradict a confirmed clue.</p>' : ""}
 <button class="gold wide" data-do="confirm">Lock cast and reveal</button><button class="plain wide" data-do="close">Keep playing</button>`,
    );
  }
  function onEnd() {
    const risky = s.progress >= 8 || s.turn === 10;
    pop(
      risky ? "Risk the last dance?" : "End turn " + s.turn + "?",
      `<p>${s.ap ? "You will lose " + s.ap + " unspent action points. " : ""}${s.mode === "duel" ? "Hand the screen to the other player." : "The rival moves next."}</p>
 ${risky ? `<p class="alarm">${s.turn === 10 ? "Ending turn ten forfeits your final call." : "The rival can take the third jewel on this move."}</p>` : ""}
 ${s.remaining === 1 ? '<p class="alarm">Only one cast remains. You can make a final call.</p>' : ""}
 <button class="gold wide" data-do="advance">${s.mode === "duel" ? "Show handoff screen" : "Let the bot move"} ${icon("arrow")}</button>
 <button class="plain wide" data-do="close">Keep playing</button>`,
    );
  }
  function configure(kind, a, b) {
    tab = "ask";
    q = { kind, a, b };
    chosen = -1;
    render();
  }
  function launch() {
    if (!/^\d{1,9}$/.test($("seed").value.trim())) {
      toast("Enter a case number of up to nine digits.", true);
      return;
    }
    fresh(Number($("seed").value.trim()));
  }
  function tick() {
    if (!s || s.final || s.mode !== "clock" || $("game").hidden) return;
    if (Date.now() >= s.deadline) {
      s = match.view();
      persist();
      dialog.close();
      render();
      window.scrollTo(0, 0);
    } else if ($("timer")) $("timer").textContent = clock();
  }
  document.addEventListener("click", (e) => {
    const btn = e.target.closest("button[data-do]");
    if (!btn || btn.disabled) return;
    const { do: action, id } = btn.dataset,
      n = Number(btn.dataset.n);
    const r = Number(btn.dataset.role);
    if (
      !$("game").hidden &&
      s?.deadline &&
      !s.final &&
      s.deadline <= Date.now()
    ) {
      tick();
      return;
    }
    if (action !== "sound") chime(0.83);
    try {
      switch (action) {
        case "mode":
          mode = id;
          menu();
          break;
        case "difficulty":
          level = n;
          put("level", level);
          menu();
          break;
        case "level":
          pop(
            "Bot difficulty",
            difficulty(s.level, true) +
              "<p>Choose a level to apply it to the next move. Your clues and the secret cast stay the same.</p>",
          );
          break;
        case "live":
          dialog.close();
          if (act({ type: "level", level: n })) {
            level = n;
            put("level", n);
            toast("Bot set to level " + n + " · " + grades[n - 1]);
          }
          break;
        case "sound":
          sound = !sound;
          put("sound", sound);
          soundUI();
          chime();
          break;
        case "roll":
          $("seed").value = String(randomCase());
          break;
        case "help":
          help();
          break;
        case "close":
          dialog.close();
          break;
        case "home":
          dialog.close();
          $("banner").hidden = true;
          menu();
          window.scrollTo(0, 0);
          break;
        case "start":
          if (saved)
            pop(
              "Start a new game?",
              `<p>This replaces your saved match. You can return to the menu to resume it instead.</p><button class="gold wide" data-do="replace">Start new game</button><button class="plain wide" data-do="close">Cancel</button>`,
            );
          else launch();
          break;
        case "replace":
          dialog.close();
          launch();
          break;
        case "resume":
          try {
            begin(saved);
          } catch {
            saved = null;
            put("save", null);
            menu();
            toast("Old save could not be read. Start a fresh case.", true);
          }
          break;
        case "retry":
          fresh(record.options.seed, s.mode, level);
          break;
        case "newcase":
          fresh(randomCase(), s.mode, level);
          break;
        case "asktab":
          tab = "ask";
          render();
          break;
        case "notes":
          tab = "notes";
          render();
          break;
        case "board":
          grid = false;
          chosen = -1;
          render();
          break;
        case "grid":
          grid = true;
          render();
          break;
        case "seat":
          selectSeat(n);
          break;
        case "role":
          chooseMask(n);
          break;
        case "file":
          dialog.close();
          configure(4, n, 0);
          if (innerWidth < 900)
            document
              .querySelector(".askbox")
              .scrollIntoView({ block: "center" });
          break;
        case "pin": {
          dialog.close();
          const remove = pins[r] === n;
          pins = pins.map((m, i) =>
            i === r ? (remove ? -1 : n) : m === n ? -1 : m,
          );
          chosen = -1;
          persist();
          render();
          break;
        }
        case "reset":
          pins.fill(-1);
          chosen = -1;
          persist();
          render();
          break;
        case "question": {
          const suggestion = s.suggestions[n];
          configure(n, suggestion.a, suggestion.b);
          break;
        }
        case "hint": {
          const hint = match.hint();
          if (hint) {
            configure(hint.kind, hint.a, hint.b);
            toast(
              "Suggested · " +
                actions[hint.kind].name +
                " · " +
                G.describe(hint),
            );
          } else toast("Review your pins or end the turn.");
          break;
        }
        case "ask": {
          const question = { ...q };
          if (question.kind === 2 && question.a > question.b)
            [question.a, question.b] = [question.b, question.a];
          if (!act({ type: "ask", ...question }) && $("askError"))
            $("askError").textContent =
              "Choose a different pair or ask for a hint.";
          break;
        }
        case "submit":
          submit();
          break;
        case "confirm":
          dialog.close();
          act({ type: "submit", guess: pins.slice() });
          break;
        case "end":
          onEnd();
          break;
        case "advance":
          dialog.close();
          act({ type: "end" });
          break;
        case "pass":
          act({ type: "pass" });
          break;
        case "rival": {
          const { id, k } = s.moves[n];
          act({ type: "rival", id, ...(k === undefined ? {} : { k }) });
          break;
        }
      }
    } catch (err) {
      toast(err.message, true);
    }
  });
  document.addEventListener("change", (e) => {
    const field = e.target.dataset.field;
    if (!field || !q) return;
    q[field] = Number(e.target.value);
    chosen = -1;
    render();
    document
      .querySelector('select[data-field="' + field + '"]')
      ?.focus({ preventScroll: true });
  });
  dialog.addEventListener("click", (e) => {
    if (e.target === dialog) dialog.close();
  });
  document.addEventListener("visibilitychange", tick);
  setInterval(tick, 250);
  menu();
  soundUI();
})();
