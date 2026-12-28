"""Local practice API for notebooks, scripts and reproducible game tests."""

from threading import Lock
from time import monotonic
from typing import Any
from uuid import uuid4

from fastapi import FastAPI, HTTPException, Response
from fastapi.staticfiles import StaticFiles

from .engine import WEB, Game, RuleError
from .models import Command, Settings

MAX_GAMES = 24
IDLE_SECONDS = 3600


def create_app() -> FastAPI:
    app = FastAPI(title="Midnight Masquerade", version="1.0.0")
    sessions: dict[str, tuple[Game, float]] = {}
    lock = Lock()

    def prune() -> None:
        cutoff = monotonic() - IDLE_SECONDS
        for key, (_, last) in list(sessions.items()):
            if last < cutoff:
                del sessions[key]

    def lookup(game_id: str) -> Game:
        with lock:
            prune()
            if game_id not in sessions:
                raise HTTPException(404, "Game missing or expired.")
            game, _ = sessions[game_id]
            sessions[game_id] = (game, monotonic())
            return game

    @app.get("/healthz")
    def health() -> dict[str, str]:
        return {"status": "ok"}

    @app.post("/api/games", status_code=201)
    def start(settings: Settings) -> dict[str, Any]:
        with lock:
            prune()
            if len(sessions) >= MAX_GAMES:
                raise HTTPException(429, "Close a practice game before creating another.")
            key = uuid4().hex
            game = Game(settings)
            sessions[key] = (game, monotonic())
        return {"id": key, "state": game.view()}

    @app.get("/api/games/{game_id}")
    def state(game_id: str) -> dict[str, Any]:
        return lookup(game_id).view()

    @app.post("/api/games/{game_id}/actions")
    def act(game_id: str, command: Command) -> dict[str, Any]:
        try:
            return lookup(game_id).act(command)
        except RuleError as exc:
            raise HTTPException(409, str(exc)) from exc

    @app.post("/api/games/{game_id}/hint")
    def hint(game_id: str) -> dict[str, Any]:
        try:
            return lookup(game_id).hint()
        except RuleError as exc:
            raise HTTPException(409, str(exc)) from exc

    @app.delete("/api/games/{game_id}", status_code=204)
    def close(game_id: str) -> Response:
        with lock:
            sessions.pop(game_id, None)
        return Response(status_code=204)

    app.mount("/", StaticFiles(directory=WEB, html=True), name="game")
    return app
