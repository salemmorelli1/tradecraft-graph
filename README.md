# Midnight Masquerade · Tradecraft Graph

**[Play in your browser](https://salemmorelli1.github.io/tradecraft-graph/)** · [Game manual](docs/game-manual.md) · [Bot benchmark](docs/balance.csv)

Eight guests sit around a ballroom. Four have a secret role in a jewel heist. Can you identify the **Phantom, Key, Double and Patron** before your rival steals the third jewel?

![A masked guest examines a ruby in the ballroom](src/tradecraft_graph/web/ball.webp)

## First game

1. Choose **Vs bot**, pick a difficulty from **1 to 10** and press **Play against bot**. Try level 1 and case 1 for a gentle introduction.
2. Choose **Hint** for a suggested question, then press the gold button to spend action points. Open **Deductions** to compare the masks.
3. Tap a cell to pin your guess for each role. A checkmark means every remaining cast agrees.
4. Use **End turn** to refill your ten points. The rival moves each time you do this.
5. Press **Make final call** once you have four pins. You get one attempt.

Select **Bot · n/10** at the top during play to change the rival's next move. Choose **Hot seat** to pass one screen between two people or **Timed** for a ten-minute logic puzzle. The menu keeps a single unfinished match in this browser when local storage is available.

The game runs entirely in the browser. For offline play, extract the [repository ZIP](https://github.com/salemmorelli1/tradecraft-graph/archive/refs/heads/main.zip) and open `src/tradecraft_graph/web/index.html`. Keep the artwork, scripts and stylesheet alongside that file.

## Under the hood

The [rules engine](src/tradecraft_graph/web/rules.js) maintains a distribution over 1,680 casts. Run `node scripts/balance.cjs 300` to reproduce the [paired case benchmark](docs/balance.csv).
