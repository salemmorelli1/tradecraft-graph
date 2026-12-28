"""Check that the practice API and offline browser use the same packaged assets."""

import httpx
import pytest

from tradecraft_graph import api
from tradecraft_graph.engine import WEB

pytestmark = pytest.mark.anyio


@pytest.fixture
def anyio_backend():
    return "asyncio"


def make_client():
    return httpx.AsyncClient(
        transport=httpx.ASGITransport(app=api.create_app()), base_url="http://test"
    )


async def test_site_and_health():
    async with make_client() as client:
        assert (await client.get("/healthz")).json() == {"status": "ok"}
        assert (await client.get("/")).content == (WEB / "index.html").read_bytes()
        for file in WEB.iterdir():
            assert (await client.get("/" + file.name)).content == file.read_bytes()


async def test_sessions_are_independent_and_validate_moves():
    async with make_client() as client:
        assert (await client.post("/api/games", json={"level": 11})).status_code == 422
        first = (await client.post("/api/games", json={"seed": 3})).json()
        second = (await client.post("/api/games", json={"seed": 3})).json()
        path = "/api/games/" + first["id"]
        assert first["state"] == second["state"] and first["id"] != second["id"]
        command = (await client.post(path + "/hint")).json()["action"]
        assert (await client.post(path + "/actions", json=command)).json()["ap"] < 10
        assert (await client.post(path + "/actions", json=command)).status_code == 409
        assert (
            await client.post(path + "/actions", json={"type": "level", "level": 1.1})
        ).status_code == 422
        assert (await client.get("/api/games/" + second["id"])).json()["ap"] == 10
        assert (await client.delete(path)).status_code == 204
        assert (await client.get(path)).status_code == 404


async def test_expiry_and_capacity(monkeypatch):
    monkeypatch.setattr(api, "MAX_GAMES", 1)
    monkeypatch.setattr(api, "monotonic", lambda: 10)
    async with make_client() as client:
        key = (await client.post("/api/games", json={})).json()["id"]
        assert (await client.post("/api/games", json={})).status_code == 429
        monkeypatch.setattr(api, "monotonic", lambda: 10 + api.IDLE_SECONDS + 1)
        assert (await client.get("/api/games/" + key)).status_code == 404
        assert (await client.post("/api/games", json={})).status_code == 201
