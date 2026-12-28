"""A Python interface to the same rules and posterior used in the browser."""

from pathlib import Path
from time import time_ns
from typing import Any

import quickjs  # type: ignore[import-untyped]

from .models import Command, Settings

WEB = Path(__file__).with_name("web")
_RULES = (WEB / "rules.js").read_text(encoding="utf-8")
_BRIDGE = """
let session;
function dispatch(request) {
    const {op, data, now} = request;
    try {
        if (op === "create") {
            session = Masque.create(data, now);
            return {};
        }
        if (op === "view") return session.view(now);
        if (op === "act") return session.act(data, now);
        if (op === "hint") {
            const q = session.hint(now);
            if (!q) return {action:null};
            return {action:{type:"ask",kind:q.kind,a:q.a,b:q.b}, bits:q.gain};
        }
        throw Error("Unsupported operation");
    } catch (error) {
        return {error: error.message};
    }
}
"""


class RuleError(ValueError):
    """The input is well formed but illegal in this game state."""


class Game:
    """Isolated session. The QuickJS wrapper serializes calls on its worker thread."""

    def __init__(self, settings: Settings, *, now: int | None = None):
        self._dispatch = quickjs.Function("dispatch", _RULES + _BRIDGE)
        self._dispatch.set_memory_limit(32 * 1024 * 1024)
        self._dispatch.set_time_limit(5.0)
        self._call("create", settings.model_dump(), now)

    def _call(self, op: str, data: dict[str, Any] | None, now: int | None) -> dict[str, Any]:
        # A JSON object preserves epoch milliseconds across the JS runtime boundary.
        payload = {"op": op, "data": data, "now": time_ns() // 1_000_000 if now is None else now}
        reply: dict[str, Any] = self._dispatch(payload)
        if "error" in reply:
            raise RuleError(reply["error"])
        return reply

    def view(self, *, now: int | None = None) -> dict[str, Any]:
        return self._call("view", None, now)

    def act(self, command: Command, *, now: int | None = None) -> dict[str, Any]:
        return self._call("act", command.model_dump(exclude_none=True), now)

    def hint(self, *, now: int | None = None) -> dict[str, Any]:
        return self._call("hint", None, now)
