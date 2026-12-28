"""Independent checks of the evidence model, bot and turn economy."""

from itertools import permutations

import pytest
from pydantic import TypeAdapter, ValidationError

from tradecraft_graph.engine import Game, RuleError
from tradecraft_graph.models import Command, Settings

adapter = TypeAdapter(Command)


def play(game, action, **args):
    return game.act(adapter.validate_python(dict(type=action, **args)))


def pass_to_rival(game):
    hidden = play(game, "end")
    assert set(hidden) == {"mode", "turn", "phase"}
    assert hidden["phase"] == "pass-red"
    return play(game, "pass")


def rival_turn(game, move, **kwargs):
    pass_to_rival(game)
    result = play(game, "rival", id=move, **kwargs)
    if result["phase"] == "over":
        return result
    assert result["phase"] == "pass-blue"
    return play(game, "pass")


@pytest.mark.parametrize("level", [0, 11, True, 2.5, "4"])
def test_invalid_levels(level):
    with pytest.raises(ValidationError):
        Settings(level=level)


def test_fair_start_and_whisper_posterior():
    g = Game(Settings())
    s = g.view()
    assert s["remaining"] == 1680
    assert "seed" not in s and s["final"] is None and "answer" not in s
    for row in s["matrix"]:
        assert row == pytest.approx([1 / 8] * 8)
    assert g.hint()["bits"] > 0
    assert g.view() == s
    new = play(g, "ask", kind=0, a=0, b=6)
    assert new["remaining"] == 1680
    assert new["ap"] == 9 and new["heat"] == 1
    assert all(0 < p < 1 for row in new["matrix"] for p in row)
    assert sum(new["matrix"][0][i] for i in [6, 7, 0, 1]) == pytest.approx(
        0.75 if new["clues"][0]["value"] else 0.25
    )
    with pytest.raises(RuleError):
        play(g, "ask", kind=0, a=1, b=0)
    assert g.view() == new


def test_no_peeking_or_double_spend():
    g = Game(Settings())
    with pytest.raises(RuleError):
        play(g, "rival", id="dash")
    with pytest.raises(RuleError):
        play(g, "submit", guess=[0, 0, 2, 3])
    play(g, "ask", kind=4, a=0, b=0)
    s = play(g, "ask", kind=3, a=1, b=2)
    assert s["ap"] == 1 and s["disabled"][1] == "Too costly"
    with pytest.raises(RuleError):
        play(g, "ask", kind=1, a=0, b=1)
    assert s == g.view()


def test_level_preserves_evidence_and_cast():
    g = Game(Settings(seed=0, level=1))
    s = play(g, "ask", kind=2, a=0, b=1)
    s["level"] = 10
    assert play(g, "level", level=10) == s
    assert play(g, "end")["history"][0]["level"] == 10
    assert (
        play(g, "submit", guess=[0, 1, 2, 3])["final"]["breakdown"]
        == play(Game(Settings(seed=0)), "submit", guess=[0, 1, 2, 3])["final"]["breakdown"]
    )
    with pytest.raises(RuleError):
        play(g, "end")


def test_veil_recovery_alert_and_curtain():
    g = Game(Settings(mode="duel"))
    play(g, "ask", kind=4, a=0)
    play(g, "ask", kind=3, a=1, b=2)
    s = rival_turn(g, "heat")
    assert s["heat"] == 5 and s["lock"] and s["smoke"] == 1
    assert s["disabled"][3:] == ["Curtain", "Curtain"]
    s = rival_turn(g, "veil", k=2)
    assert not s["lock"] and s["disabled"][2] == "Veiled"
    assert s["veils"] == 1
    s = rival_turn(g, "veil", k=0)
    assert s["veils"] == 0 and not s["disabled"][2]
    s = pass_to_rival(g)
    assert not any(m["id"] == "veil" for m in s["moves"])
    with pytest.raises(RuleError):
        play(g, "rival", id="veil", k=2)
    play(g, "rival", id="rest")
    assert play(g, "pass")["veils"] == 1


def test_turn_limit_and_jewel_limit():
    g = Game(Settings(mode="duel"))
    for _ in range(10):
        s = rival_turn(g, "rest")
    assert s["turn"] == 10 and s["final"]["reason"] == "turns"
    g = Game(Settings(mode="duel"))
    for _ in range(3):
        s = rival_turn(g, "dash")
    assert s["progress"] == 12 and s["final"]["reason"] == "jewels"
    assert len(s["clues"]) == 2
    assert all(c["source"] == "rival" for c in s["clues"])


def consistent(cast, clue):
    """Evaluate an exact clue without relying on the JS posterior."""
    a, b, value = clue["a"], clue["b"], clue["value"]
    match clue["kind"]:
        case 1:
            return (cast[a] == b) == value
        case 2:
            gap = abs(cast[a] - cast[b])
            return (gap in {1, 2, 6, 7}) == value
        case 3:
            return (cast[a] in [(b + i) % 8 for i in range(4)]) == value
        case 4:
            return (0 if a in cast[:2] else 1 if a in cast[2:] else 2) == value
        case _:
            raise AssertionError("Unexpected noisy clue in a timed envelope")


@pytest.mark.parametrize(
    "seed", [0, 1, 2, 3, 4, 5, 7, 12, 13, 14, 19, 42, 84, 113, 999, 2026, 999_999_999]
)
def test_timed_deal_has_one_solution(seed):
    g = Game(Settings(seed=seed, mode="clock"), now=100)
    s = g.view(now=101)
    assert "matrix" not in s and "remaining" not in s
    assert s["deadline"] == 600100
    assert {c["turn"] for c in s["clues"]} == set(range(1, 8))
    assert len(s["clues"]) >= 14
    fits = [
        cast for cast in permutations(range(8), 4) if all(consistent(cast, c) for c in s["clues"])
    ]
    assert len(fits) == 1
    guess = adapter.validate_python({"type": "submit", "guess": list(fits[0])})
    assert g.act(guess, now=600099)["final"]["won"]


def test_time_expiry_is_terminal():
    start = 1_700_000_000_000
    g = Game(Settings(mode="clock"), now=start)
    with pytest.raises(RuleError):
        g.hint(now=start + 100)
    assert g.view(now=start + 599_999)["final"] is None
    s = g.view(now=start + 600_000)
    assert s["final"]["reason"] == "time"
    assert g.view(now=start) == s


@pytest.mark.parametrize("level", range(1, 11))
def test_full_campaign(level):
    settings = Settings(level=level, seed=1)
    g = Game(settings)
    s = g.view()
    commands = []
    while not s["final"]:
        if s["remaining"] == 1:
            cmd = {"type": "submit", "guess": [row.index(1) for row in s["matrix"]]}
        else:
            cmd = g.hint()["action"] or {"type": "end"}
        commands.append(adapter.validate_python(cmd))
        s = g.act(commands[-1])
        assert 0 <= s["ap"] <= 10 and 1 <= s["turn"] <= 10
        assert len(commands) <= 60
    assert s["final"]["reason"] in {"verdict", "jewels", "turns"}
    if level == 1 or s["final"]["reason"] == "verdict":
        assert s["final"]["score"] == 100
    replay = Game(settings)
    for command in commands:
        replay.act(command)
    assert replay.view() == s
