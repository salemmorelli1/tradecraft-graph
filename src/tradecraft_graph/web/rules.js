/* Midnight Masquerade | One deterministic rules engine for browsers, Node and Python. */
"use strict";
globalThis.Masque = (() => {
  const masks = [
    "Fox",
    "Owl",
    "Hare",
    "Raven",
    "Lion",
    "Stag",
    "Butterfly",
    "Wolf",
  ];
  const roles = ["Phantom", "Key", "Double", "Patron"];
  const points = [35, 30, 20, 15];
  const actions = [
    {
      name: "Whisper",
      cost: 1,
      heat: 1,
      description:
        "Ask about a role and four seats. A whisper is right 75% of the time.",
    },
    {
      name: "Calling card",
      cost: 2,
      heat: 4,
      description:
        "Test whether one mask plays a specific role. The answer is certain.",
    },
    {
      name: "Duet",
      cost: 3,
      heat: 9,
      description:
        "Are two roles near (1–2 seats apart) or far (3–4)? Count the shorter way around.",
    },
    {
      name: "Lantern",
      cost: 4,
      heat: 16,
      description:
        "Choose the first of four clockwise seats. Learn if a role is in that group.",
    },
    {
      name: "Guest book",
      cost: 5,
      heat: 29,
      description:
        "Learn a mask’s group. Phantom or Key, Double or Patron, or an ordinary guest.",
    },
  ];
  const moves = [
    {
      id: "dash",
      name: "Grand entrance",
      steps: 4,
      note: "Leave a free guest book clue if one is available.",
    },
    {
      id: "quiet",
      name: "Silent waltz",
      steps: 2,
      note: "Take two steps without leaving a clue.",
    },
    {
      id: "veil",
      name: "Draw the veil",
      steps: 3,
      note: "Block one question type next turn. Costs one veil.",
    },
    {
      id: "heat",
      name: "Raise suspicion",
      steps: 2,
      note: "Add 35 alert. Two uses per match.",
    },
    {
      id: "rest",
      name: "Intermission",
      steps: 1,
      note: "Recover one veil, up to two.",
    },
  ];
  const grades = [
    "Debutant",
    "Apprentice",
    "Lookout",
    "Trickster",
    "Strategist",
    "Rival",
    "Virtuoso",
    "Mastermind",
    "Grandmaster",
    "Phantom",
  ];
  const limit = 12;
  const range = (n) => Array.from({ length: n }, (_, i) => i);
  const seats = range(8),
    parts = range(4);
  const arc = (seat) => parts.map((i) => (seat + i) % 8);
  const dist = (a, b) => Math.min(Math.abs(a - b), 8 - Math.abs(a - b));
  const worlds = [];
  function deal(prefix) {
    if (prefix.length === 4) {
      worlds.push(prefix);
      return;
    }
    for (const m of seats) if (!prefix.includes(m)) deal([...prefix, m]);
  }
  deal([]);
  function check(test, message) {
    if (!test) throw new Error(message);
  }
  const valid = (n, end) => Number.isInteger(n) && n >= 0 && n < end;
  function random(seed, tick, salt) {
    let a =
      (seed + Math.imul(tick + 1, 0x9e3779b9) + Math.imul(salt, 0x85ebca6b)) >>>
      0;
    a = Math.imul(a ^ (a >>> 16), 0x7feb352d);
    a = Math.imul(a ^ (a >>> 15), 0x846ca68b);
    return ((a ^ (a >>> 16)) >>> 0) / 4294967296;
  }
  function key(q) {
    return [q.kind, q.a, q.b].join(".");
  }
  function result(w, q) {
    const { kind, a, b } = q;
    if (kind === 0 || kind === 3) return Number((w[a] - b + 8) % 8 < 4);
    if (kind === 1) return Number(w[a] === b);
    if (kind === 2) return Number(dist(w[a], w[b]) <= 2);
    const r = w.indexOf(a);
    return r < 0 ? 2 : Math.floor(r / 2);
  }
  function sentence(q, v) {
    const { kind, a, b } = q;
    if (kind === 0 || kind === 3)
      return `The ${roles[a]} is ${v ? "in" : "outside"} seats ${arc(b)
        .map((x) => x + 1)
        .join(", ")}.`;
    if (kind === 1)
      return `${masks[b]} ${v ? "is" : "is not"} the ${roles[a]}.`;
    if (kind === 2)
      return `The ${roles[a]} and ${roles[b]} sit ${v ? "near each other (1–2 steps)" : "far apart (3–4 steps)"}.`;
    return (
      masks[a] +
      [
        " is either the Phantom or the Key.",
        " is either the Double or the Patron.",
        " is an ordinary guest.",
      ][v]
    );
  }
  function describe(q) {
    if (q.kind === 4) return masks[q.a];
    if (q.kind === 2) return roles[q.a] + " & " + roles[q.b];
    if (q.kind === 1) return roles[q.a] + " · " + masks[q.b];
    return (
      roles[q.a] +
      " · seats " +
      arc(q.b)
        .map((x) => x + 1)
        .join(", ")
    );
  }
  function queries(kind) {
    if (kind === 4) return seats.map((a) => ({ kind, a, b: 0 }));
    if (kind === 2)
      return parts.flatMap((a) =>
        parts.filter((b) => b > a).map((b) => ({ kind, a, b })),
      );
    return parts.flatMap((a) => seats.map((b) => ({ kind, a, b })));
  }
  const menu = actions.map((_, k) => queries(k));
  function prior() {
    return worlds.map((w) => ({ w, p: 1 / worlds.length }));
  }
  function update(belief, c) {
    const next = [];
    let total = 0;
    for (const row of belief) {
      const match = result(row.w, c) === c.value;
      if (!match && c.kind !== 0) continue;
      const p = row.p * (c.kind === 0 && match ? 3 : 1);
      next.push({ w: row.w, p });
      total += p;
    }
    check(total > 0, "Contradictory record");
    for (const row of next) row.p /= total;
    return next;
  }
  function marginals(belief) {
    const out = parts.map(() => seats.map(() => 0));
    for (const { w, p } of belief) for (const r of parts) out[r][w[r]] += p;
    // Checkmarks require logical proof, even if an estimate rounds to 100%.
    return out.map((row) => {
      const unique = row.filter((v) => v > 0).length === 1;
      return row.map((p) =>
        p > 0 && unique ? 1 : Math.min(1 - Number.EPSILON, p),
      );
    });
  }
  const h = (p) => (p > 0 ? -p * Math.log2(p) : 0);
  function gain(belief, q) {
    const ps = [0, 0, 0];
    for (const { w, p } of belief) ps[result(w, q)] += p;
    if (q.kind === 0) {
      const y = 0.25 + 0.5 * ps[1];
      return Math.max(0, h(y) + h(1 - y) - h(0.25) - h(0.75));
    }
    return Math.max(
      0,
      ps.reduce((s, p) => s + h(p), 0),
    );
  }
  function best(belief, kind) {
    let score = 1e-10,
      candidate = null;
    for (const q of menu[kind]) {
      const value = gain(belief, q);
      if (value > score + 1e-12) {
        score = value;
        candidate = q;
      }
    }
    return candidate ? { ...candidate, gain: score } : null;
  }
  function blocked(s, k) {
    if (s.jam === k) return "Veiled";
    if (s.lock && k >= 3) return "Curtain";
    if (s.used.includes(k)) return "Used";
    if (s.ap < actions[k].cost) return "Too costly";
    return "";
  }
  function recommend(s, belief) {
    const opts = actions
      .map((_, k) => (blocked(s, k) ? null : best(belief, k)))
      .filter(Boolean);
    const rate = (q) =>
      q.gain / (actions[q.kind].cost + actions[q.kind].heat * 0.045);
    opts.sort((a, b) => rate(b) - rate(a));
    return opts[0] || null;
  }
  function options(s) {
    const list = [];
    for (const m of moves) {
      if (m.id === "heat" && !s.smoke) continue;
      if (m.id === "veil") {
        if (s.veils)
          actions.forEach((_, k) => {
            if (!(s.heat >= 75 && k >= 3)) list.push({ id: m.id, k });
          });
      } else list.push({ id: m.id });
    }
    return list;
  }
  const spec = (id) => moves.find((m) => m.id === id);
  function moveInfo(s, choice) {
    const m = spec(choice.id);
    const progress = Math.min(limit, s.progress + m.steps);
    const jams = choice.id === "veil" ? " · " + actions[choice.k].name : "";
    return {
      name: m.name + jams,
      steps: progress - s.progress,
      finish: progress === limit,
    };
  }
  /* Read only public board state and the visible-clue posterior. */
  function choose(s, belief, roll) {
    const skill = (s.level - 1) / 9;
    const info = actions.map((_, k) => best(belief, k)?.gain || 0);
    const recent = s.used;
    const scores = options(s).map((o) => {
      const m = spec(o.id);
      let score = m.steps;
      if (o.id === "veil") {
        score +=
          info[o.k] * 1.45 +
          (recent.includes(o.k) ? 0.65 : 0) +
          (o.k === 2 ? (s.heat > 45 ? 0.95 : 0.53) : 0);
        if (s.heat >= 75 && o.k === 2) score += 1.1;
      }
      if (o.id === "heat")
        score += s.heat < 75 && s.heat + 35 >= 75 ? 5.3 : 0.36;
      if (o.id === "dash") score -= Math.min(1.55, info[4]) * 2.8 + 0.35;
      if (o.id === "rest") score += s.progress < 8 ? 0.72 : 0;
      if (s.progress + m.steps >= limit) score += 12;
      else if (s.progress + m.steps >= limit - 4) score += 6;
      return { o, score };
    });
    scores.sort((a, b) => b.score - a.score);
    const percentile = roll ** (1 + skill * 0.4);
    const rank = Math.min(
      scores.length - 1,
      Math.floor(percentile * (1 - skill) * scores.length * 1.34),
    );
    return scores[rank].o;
  }
  function create(
    { seed = 2026, level = 5, mode = "solo" } = {},
    now = Date.now(),
  ) {
    check(valid(seed, 1000000000), "Enter a seed between 0 and 999999999.");
    check(
      valid(level - 1, 10) && Number.isInteger(level),
      "Choose a bot level from 1 to 10.",
    );
    check(["solo", "duel", "clock"].includes(mode), "Choose a game mode.");
    const answer = worlds[Math.floor(random(seed, 0, 3) * worlds.length)];
    const s = {
      mode,
      level,
      turn: 1,
      phase: "blue",
      ap: 10,
      heat: 0,
      lock: false,
      progress: 0,
      jam: -1,
      veils: 2,
      smoke: 2,
      used: [],
      clues: [],
      history: [],
      deadline: mode === "clock" ? now + 600000 : null,
    };
    let belief = prior(),
      final = null;
    function add(q, turn, source) {
      const { kind, a, b } = q;
      const v = result(answer, q);
      const value = kind === 0 && random(seed, turn, 11) >= 0.75 ? 1 - v : v;
      const clue = {
        kind,
        a,
        b,
        value,
        turn,
        source,
        text: sentence(q, value),
      };
      belief = update(belief, clue);
      s.clues.push(clue);
    }
    // Seven envelopes with a unique solution. Each initial clue splits the remaining casts.
    if (mode === "clock") {
      s.ap = 0;
      let pool = menu.slice(1).flat();
      let i = 0;
      while (belief.length > 1) {
        const usable = pool.filter((q) => gain(belief, q) > 1e-10);
        check(usable.length, "No distinguishing clue");
        const q = usable[Math.floor(random(seed, i++, 43) * usable.length)];
        add(q, 1, "envelope");
        pool = usable.filter((x) => x !== q);
      }
      while (s.clues.length < 14) {
        const more = menu
          .slice(1)
          .flat()
          .filter((q) => !s.clues.some((c) => key(c) === key(q)));
        add(
          more[Math.floor(random(seed, i++, 51) * more.length)],
          1,
          "envelope",
        );
      }
      s.clues.forEach((c, j) => {
        c.turn = 1 + Math.floor((j * 7) / s.clues.length);
      });
    }
    function finish(reason, guess = null) {
      const breakdown = answer.map((m, i) => ({
        role: roles[i],
        mask: m,
        pick: guess ? guess[i] : null,
        max: points[i],
        earned: guess && guess[i] === m ? points[i] : 0,
      }));
      const score = breakdown.reduce((a, b) => a + b.earned, 0);
      final = {
        seed,
        reason,
        breakdown,
        score,
        won: score === 100,
        falseWhispers: s.clues.flatMap((c, i) =>
          c.kind === 0 && result(answer, c) !== c.value ? [i] : [],
        ),
      };
      s.phase = "over";
    }
    function expired(t) {
      if (s.deadline !== null && t >= s.deadline && !final) finish("time");
    }
    function view(t = Date.now()) {
      expired(t);
      const blue = s.phase === "blue";
      const red = s.phase === "red";
      const hidden = s.phase === "pass-red" || s.phase === "pass-blue";
      if (hidden) return { phase: s.phase, mode, turn: s.turn };
      const visible = {
        ...s,
        clues: s.clues.map((x) => ({ ...x })),
        used: s.used.slice(),
        history: s.history.map((x) => ({ ...x })),
        final: final ? JSON.parse(JSON.stringify(final)) : null,
      };
      if (mode !== "clock" || final) {
        visible.matrix = marginals(belief);
        visible.remaining = belief.length;
      }
      if (blue && mode !== "clock") {
        visible.suggestions = actions.map((_, k) =>
          blocked(s, k) ? null : best(belief, k),
        );
        visible.disabled = actions.map(
          (_, k) => blocked(s, k) || (visible.suggestions[k] ? "" : "Known"),
        );
      }
      if (red)
        visible.moves = options(s).map((o) => ({ ...o, ...moveInfo(s, o) }));
      return visible;
    }
    function respond(choice) {
      const legal = options(s).find(
        (o) => o.id === choice.id && o.k === choice.k,
      );
      check(legal, "That move is unavailable.");
      const effect = moveInfo(s, legal);
      s.progress += effect.steps;
      s.jam = -1;
      if (legal.id === "veil") {
        s.veils--;
        s.jam = legal.k;
      }
      if (legal.id === "rest") s.veils = Math.min(2, s.veils + 1);
      if (legal.id === "heat") {
        s.smoke--;
        s.heat = Math.min(100, s.heat + 35);
      }
      if (legal.id === "dash" && !effect.finish && s.turn < 10) {
        const q = best(belief, 4);
        if (q) add(q, s.turn, "rival");
      }
      s.history.push({
        ...effect,
        id: legal.id,
        turn: s.turn,
        progress: s.progress,
        level: mode === "solo" ? s.level : null,
      });
      if (effect.finish) {
        finish("jewels");
        return;
      }
      if (s.turn === 10) {
        finish("turns");
        return;
      }
      s.turn++;
      s.ap = 10;
      s.used = [];
      s.lock = s.heat >= 75;
      if (s.lock) s.heat -= 75;
      s.phase = mode === "duel" ? "pass-blue" : "blue";
    }
    function act(cmd, t = Date.now()) {
      check(!final, "The game has ended.");
      expired(t);
      if (final) return view(t);
      if (cmd.type === "pass") {
        check(
          ["pass-red", "pass-blue"].includes(s.phase),
          "No handoff is due.",
        );
        s.phase = s.phase.slice(5);
      } else if (cmd.type === "rival") {
        check(s.phase === "red" && mode === "duel", "Wait for the rival turn.");
        respond(cmd);
      } else {
        check(s.phase === "blue", "Pass the screen to the correct player.");
        if (cmd.type === "submit") {
          const g = cmd.guess;
          check(
            Array.isArray(g) &&
              g.length === 4 &&
              g.every((m) => valid(m, 8)) &&
              new Set(g).size === 4,
            "Choose four different masks.",
          );
          finish("verdict", g);
        } else if (cmd.type === "level") {
          check(
            mode === "solo" &&
              Number.isInteger(cmd.level) &&
              valid(cmd.level - 1, 10),
            "Invalid bot level.",
          );
          s.level = cmd.level;
        } else if (cmd.type === "ask") {
          check(mode !== "clock", "The envelopes are already open.");
          check(valid(cmd.kind, actions.length), "Choose a valid question.");
          const q = menu[cmd.kind].find(
            (o) => o.kind === cmd.kind && o.a === cmd.a && o.b === cmd.b,
          );
          check(q, "Choose a valid question.");
          check(!blocked(s, q.kind), "That action is unavailable.");
          check(
            gain(belief, q) > 1e-10,
            "Your clues already settle this. Choose another question.",
          );
          add(q, s.turn, "player");
          const action = actions[q.kind];
          s.used.push(q.kind);
          s.ap -= action.cost;
          s.heat = Math.min(100, s.heat + action.heat);
        } else if (cmd.type === "end") {
          check(mode !== "clock", "The clock is running.");
          if (mode === "solo")
            respond(choose(s, belief, random(seed, s.turn, 17)));
          else s.phase = "pass-red";
        } else throw new Error("Unknown command.");
      }
      return view(t);
    }
    function hint(t = Date.now()) {
      expired(t);
      check(s.phase === "blue" && mode !== "clock", "Hints are unavailable.");
      return recommend(s, belief);
    }
    return { act, view, hint };
  }
  return {
    masks,
    roles,
    points,
    grades,
    actions,
    moves,
    arc,
    describe,
    create,
    limit,
  };
})();
