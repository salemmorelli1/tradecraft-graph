# The game engine and reproducibility

## A finite inference problem

The cast is a length-four ordered tuple of distinct seat numbers. An exhaustive deal produces 8 × 7 × 6 × 5 = 1,680 equally weighted possibilities. The board itself is an eight-cycle. The shortest path between two seats counts the smaller of their clockwise and counterclockwise distances.

For a certain clue, discard each tuple that predicts another answer. For a Whisper, multiply the weight of each consistent tuple by three and each inconsistent tuple by one. This is proportional to the likelihoods 0.75 and 0.25. Normalize after each question. The matrix displays the sum of the normalized weights for each role and mask. Only a row with one nonzero possibility earns a checkmark.

The clue model assumes conditionally independent Whisper errors. A seeded draw is reused for the one legal Whisper in a given turn, so replaying the same actions on the same case reproduces its results. The cast, Whisper errors, timed questions and bot choices use different draw streams. The posterior uses the nominal game probabilities. It does not try to infer a case number from the pseudorandom generator.

## Decisions

The **hint** ranks available questions by expected information gain in bits divided by the point cost plus 0.045 times the alert cost. For an exact clue the gain equals the entropy of the possible responses. For a Whisper with probability p of a true underlying statement, the response probability is 0.25 + 0.5p. Subtract the binary entropy of a 25% error from the response entropy. The hint uses public evidence and never reads the hidden cast.

The **rival** ranks legal moves using the public board. Its fixed heuristic rewards making progress, entering finishing range, denying high-information clues, and crossing the curtain threshold. It discounts a dash that would leave a strong free clue. A seeded draw selects among the ranked moves. Raising the level concentrates that draw toward the front of the list. Level 10 takes the highest-ranked legal move. This is a heuristic opponent with no guarantee of optimal play.

The **timed dealer** repeatedly chooses a distinguishing certain question until exactly one tuple remains, then adds unused exact questions to reach at least fourteen clues. The seven envelopes show the clues without the matrix. Python tests independently enumerate every tuple and check for a single solution on representative seeds.

## Benchmark protocol

From the repository root, run `node scripts/balance.cjs 300` with Node 24. Each level uses the same 300 case numbers from 1 through 300. The reference detective asks the recommended question until there is no useful question available, then ends the turn. It makes a final call only when all four roles are logically established. The script asserts that every such call wins.

The [full table](balance.csv) reports proofs, average turns, average final rival progress and losses split by cause. Adjacent levels can produce the same move and a single case may be easier at a higher setting. These 300 seeds served as a development benchmark during tuning. They are unsuitable as an independent test of human difficulty.

## Interfaces

`src/tradecraft_graph/web/rules.js` is the canonical state machine. The browser renders it with `play.js`. A local save retains the original settings, start time, actions and tentative pins. The program restores the match by replaying the actions and checking the original deadline. A single browser profile holds one unfinished game. Use one active tab at a time. Private browsing, clearing site data or disabled storage can prevent resumption. The deterministic case number and browser source make this a casual puzzle, unsuitable for competitive play requiring secrecy.

The optional Python interface loads the same bundled engine into QuickJS. Pydantic validates commands. Each session uses an isolated game context and QuickJS serializes its work on a dedicated worker. Only typed data crosses the bridge. The API never evaluates player-supplied code. The local service keeps up to 24 games in memory and expires idle sessions after an hour. Restarting clears API sessions. Use one local process on loopback. Browser matches are separate and need no service.

### A local API session

With `tradecraft-graph` running, try the following from Python with the development dependencies installed.

```python
import httpx

with httpx.Client(base_url="http://127.0.0.1:8005") as client:
    game = client.post("/api/games", json={"seed": 1, "level": 5}).raise_for_status().json()
    path = "/api/games/" + game["id"]
    tip = client.post(path + "/hint").raise_for_status().json()
    move = client.post(path + "/actions", json=tip["action"]).raise_for_status().json()
    print(move["clues"][-1]["text"], move["ap"])
    client.post(path + "/actions", json={"type": "level", "level": 10}).raise_for_status()
    client.delete(path).raise_for_status()
```

`GET /api/games/{id}` returns a public view. Both players get a blank handoff between hot-seat turns. The answer and false Whisper indices appear only in the final result. Invalid payloads receive HTTP 422 and moves disallowed by the current state receive 409. Timed play uses the server clock in this interface.

All API indices start at zero. Roles are Phantom, Key, Double, Patron. Masks follow clockwise order from Fox. The board labels seats 1–8 for players.

| Command type | Fields |
| --- | --- |
| `ask` | `kind` 0 Whisper or 3 Lantern, `a` role and `b` first seat of four |
| `ask` | `kind` 1 Calling card, `a` role and `b` mask |
| `ask` | `kind` 2 Duet, `a` and `b` distinct role indices in increasing order |
| `ask` | `kind` 4 Guest book, `a` mask and `b` zero |
| `level` | `level` from 1 through 10 in solo mode |
| `end` | Finish the detective turn |
| `pass` | Acknowledge a hot-seat handoff |
| `rival` | `id` from `moves` in a hot-seat rival view, plus `k` for a veil |
| `submit` | `guess` with four distinct mask indices in role order |
