// Reproducible reference detective using only public clues and the hint policy.
"use strict";
require("../src/tradecraft_graph/web/rules.js");
const seeds = Number(process.argv[2] || 60);
if (!Number.isInteger(seeds) || seeds < 1 || seeds > 999999999)
  throw Error("Choose a positive number of cases.");
console.log(
  "level,seeds,proofs,mean_turns,mean_rival_steps,loss_jewels,loss_turns",
);
for (let level = 1; level <= 10; level++) {
  let turns = 0,
    rival = 0,
    proofs = 0,
    results = {};
  for (let seed = 1; seed <= seeds; seed++) {
    const g = Masque.create({ level, seed });
    let s = g.view();
    for (let i = 0; i < 80 && !s.final; i++) {
      if (s.remaining === 1) {
        const guess = s.matrix.map((row) => row.indexOf(1));
        s = g.act({ type: "submit", guess });
        if (!s.final.won) throw Error("Unique assignment failed");
      } else {
        const q = g.hint();
        s = g.act(q ? { type: "ask", ...q } : { type: "end" });
      }
    }
    if (!s.final) throw Error("Unfinished game");
    const r = s.final.reason;
    results[r] = (results[r] || 0) + 1;
    turns += s.turn;
    rival += s.progress;
    proofs += Number(s.final.won);
  }
  console.log(
    [
      level,
      seeds,
      proofs,
      (turns / seeds).toFixed(2),
      (rival / seeds).toFixed(2),
      results.jewels || 0,
      results.turns || 0,
    ].join(","),
  );
}
