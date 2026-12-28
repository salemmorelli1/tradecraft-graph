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

## Nintendo Switch Pro Controller

Connect via Bluetooth or a USB data cable. Open the game in a desktop browser, focus the tab and press and release a button. The first press connects the controller. Wait for the highlighted selection before pressing **A**.

| Switch Pro | Action |
| --- | --- |
| Left stick / D-pad | Move focus or change the selected field with left and right |
| A / B | Select / close a dialog or return to the primary action |
| L / R | Cycle modes in setup, masks during play |
| X | Focus difficulty in setup, switch between the ballroom and deductions in play |
| Y | Focus the case number in setup, switch between clues and questions in play |
| ZL / ZR | Step through controls in order, including question fields |
| + / − | How to play / controller settings |

On your first turn try **A** on Hint. Review the suggested question and press **A** again to spend points. Use **X** to inspect the grid and **A** to pin a cell. In Hot seat, release the button before passing the controller. The Timed clock continues in menus and after disconnection.

Open the controller icon or press **−** outside a game dialog. If the browser identifies your Switch Pro as a generic gamepad, choose **Nintendo Switch Pro** under **Button layout**. The default Switch layout uses **A** on the right and **B** at the bottom. The standard preset uses the bottom button to select and the right button to go back.

- **Check the sticks.** Release both sticks and choose **Center sticks**. Increase the dead zone if the dots drift. The right stick scrolls vertically.
- **Remap an input.** Choose its row, release the buttons, then press the desired button or move a stick as shown. Reusing an input swaps the two assignments. Press Escape or choose **Cancel** to stop, or **Restore defaults** to start over. Changing layout resets button assignments.
- **Reconnect.** Release the buttons and center the left stick. You can keep playing with a mouse or touch. If the browser blocks the controller in a downloaded copy, use the HTTPS game link above.

Settings stay in browser storage when available. Each game keeps separate profiles for Switch and generic devices, mapping type and input counts. Two controllers with the same profile share settings. No controller IDs are saved. The automated [controller tests](scripts/controller_smoke.py) simulate standard and raw inputs in Chromium. Check the live bindings on your own hardware.

## Windows and Git Bash

[Get the Git Bash launcher](scripts/05-tradecraft-graph.sh) or run the following in Git Bash. An existing checkout stays in place.

```bash
mkdir -p "$HOME/GitHub"
cd "$HOME/GitHub" || exit 1
if [ ! -e tradecraft-graph ]; then
  git clone https://github.com/salemmorelli1/tradecraft-graph.git
fi
cd tradecraft-graph || exit 1
bash scripts/05-tradecraft-graph.sh play
```

If you extracted the ZIP, open Git Bash in the extracted folder and run only the last line. **Play** opens the game in the default browser. The optional **setup** command installs the Python tools in a project-specific virtual environment and runs the tests. Use **test** to repeat the checks or **run** to serve the installed app. The server stays open until you press Ctrl+C.

## Developer quickstart

Use Python 3.11–3.13. In Git Bash, you can use `bash scripts/05-tradecraft-graph.sh setup` then `bash scripts/05-tradecraft-graph.sh run`. For a manual install, run these commands in an activated virtual environment.

```bash
python -m pip install -e ".[dev]"
python -m pytest -q
ruff check .
ruff format --check .
mypy src
tradecraft-graph
```

Alternatively, use `docker compose up --build`. Open [the local game](http://127.0.0.1:8005/) and [practice API docs](http://127.0.0.1:8005/docs). The packaged site plays independently of the optional headless API. No account or API key is needed.

## Under the hood

The [rules engine](src/tradecraft_graph/web/rules.js) maintains a distribution over 1,680 casts. Run `node scripts/balance.cjs 300` to reproduce the [paired case benchmark](docs/balance.csv).

[![Verify](https://github.com/salemmorelli1/tradecraft-graph/actions/workflows/ci.yml/badge.svg)](https://github.com/salemmorelli1/tradecraft-graph/actions/workflows/ci.yml)

| Bot difficulty | Cases solved by the reference detective | Solve rate |
| --- | ---: | ---: |
| 1 · Debutant | 289 / 300 | 96.3% |
| 5 · Strategist | 254 / 300 | 84.7% |
| 10 · Phantom | 155 / 300 | 51.7% |

The reference detective follows the hint policy and only submits when one cast remains. These rates measure that strategy on fixed cases. Human play can differ. See [the model, experiments and API](docs/engineering.md) for the rules behind the numbers.

### Browser tests and publishing

```bash
python -m pip install -e ".[browser]"
python -m playwright install chromium
python scripts/build_pages.py
python scripts/browser_smoke.py
```

The browser test plays the game through its controls, changes levels, reloads a saved match, submits a complete solution, passes the device and advances the timed clock. GitHub Actions also tests the Windows launcher, a non-root Docker container, the installed package and all ten bot levels. The browser job produces a `verified-game` artifact.

GitHub Pages serves the root of `gh-pages`. Publish the **contents** of the verified `dist/site` directory, including `.nojekyll`, to that branch after testing. A push to `main` runs verification and leaves the current release in place. Re-run Verify after publishing to check the matching live game.
