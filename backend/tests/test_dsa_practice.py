import asyncio
import json
from pathlib import Path

import httpx
import pytest
from fastapi.testclient import TestClient

from app.main import app
from app.services import codeforces as cf_mod
from app.services.codeforces import CodeforcesService


MOCK_PROBLEMSET = {
    "status": "OK",
    "result": {
        "problems": [
            {
                "contestId": 706,
                "index": "B",
                "name": "Interesting drink",
                "rating": 1100,
                "tags": ["binary search", "dp"],
            },
            {
                "contestId": 1,
                "index": "A",
                "name": "Theatre Square",
                "rating": 1000,
                "tags": ["math"],
            },
            {
                "contestId": 1900,
                "index": "D",
                "name": "Hard Binary Search",
                "rating": 2000,
                "tags": ["binary search"],
            },
        ],
        "problemStatistics": [
            {"contestId": 706, "index": "B", "solvedCount": 95000},
            {"contestId": 1, "index": "A", "solvedCount": 250000},
            {"contestId": 1900, "index": "D", "solvedCount": 8000},
        ],
    },
}


class _MockResponse:
    def __init__(self, payload, status_code=200):
        self._payload = payload
        self.status_code = status_code

    def raise_for_status(self):
        if self.status_code >= 400:
            req = httpx.Request("GET", "https://codeforces.com/api/test")
            resp = httpx.Response(self.status_code, request=req)
            raise httpx.HTTPStatusError("HTTP error", request=req, response=resp)

    def json(self):
        return self._payload


def test_problems_filter_and_cache_single_outbound_call(tmp_path, monkeypatch):
    svc = CodeforcesService(cache_path=tmp_path / "cf_cache.json")
    monkeypatch.setattr(cf_mod, "codeforces_service", svc)
    from app.routers import dsa_practice as router_mod

    monkeypatch.setattr(router_mod, "codeforces_service", svc)

    calls = []

    class FakeClient:
        def __init__(self, *args, **kwargs):
            pass

        async def __aenter__(self):
            return self

        async def __aexit__(self, *args):
            return False

        async def get(self, url, params=None):
            calls.append((url, params))
            return _MockResponse(MOCK_PROBLEMSET)

    monkeypatch.setattr(httpx, "AsyncClient", FakeClient)

    client = TestClient(app)
    r1 = client.get(
        "/api/v1/dsa/practice/cf/problems?tag=binary%20search&minRating=900&maxRating=1500&limit=10"
    )
    assert r1.status_code == 200
    d1 = r1.json()
    assert d1["source"] == "live"
    assert len(d1["problems"]) == 1
    assert d1["problems"][0]["contestId"] == 706
    assert d1["problems"][0]["url"] == "https://codeforces.com/problemset/problem/706/B"

    # Second request should hit memory cache without a second outbound HTTP call
    r2 = client.get("/api/v1/dsa/practice/cf/problems?limit=5")
    assert r2.status_code == 200
    d2 = r2.json()
    assert d2["source"] == "cache"
    assert [p["contestId"] for p in d2["problems"]] == [1, 706, 1900]
    assert len(calls) == 1


def test_failure_falls_back_to_disk_cache(tmp_path, monkeypatch):
    cache_file = tmp_path / "cf_cache.json"
    cache_file.write_text(
        json.dumps(
            {
                "fetchedAt": "2026-01-01T00:00:00Z",
                "problems": [
                    {
                        "contestId": 706,
                        "index": "B",
                        "name": "Interesting drink",
                        "rating": 1100,
                        "tags": ["binary search"],
                        "solvedCount": 95000,
                    }
                ],
            }
        ),
        encoding="utf-8",
    )

    svc = CodeforcesService(cache_path=cache_file)
    from app.routers import dsa_practice as router_mod

    monkeypatch.setattr(router_mod, "codeforces_service", svc)

    class FailingClient:
        def __init__(self, *args, **kwargs):
            pass

        async def __aenter__(self):
            return self

        async def __aexit__(self, *args):
            return False

        async def get(self, url, params=None):
            raise httpx.ConnectError("offline")

    monkeypatch.setattr(httpx, "AsyncClient", FailingClient)

    client = TestClient(app)
    r = client.get("/api/v1/dsa/practice/cf/problems?tag=binary%20search")
    assert r.status_code == 200
    data = r.json()
    assert data["source"] == "cache"
    assert len(data["problems"]) == 1
    assert data["problems"][0]["name"] == "Interesting drink"


def test_bad_handle_returns_422_and_unknown_returns_404(tmp_path, monkeypatch):
    svc = CodeforcesService(cache_path=tmp_path / "cf_cache.json")
    from app.routers import dsa_practice as router_mod

    monkeypatch.setattr(router_mod, "codeforces_service", svc)

    client = TestClient(app)
    bad = client.get("/api/v1/dsa/practice/cf/user/x!")
    assert bad.status_code == 422

    class NotFoundClient:
        def __init__(self, *args, **kwargs):
            pass

        async def __aenter__(self):
            return self

        async def __aexit__(self, *args):
            return False

        async def get(self, url, params=None):
            return _MockResponse({"status": "FAILED", "comment": "handles: User not found"}, status_code=400)

    monkeypatch.setattr(httpx, "AsyncClient", NotFoundClient)
    missing = client.get("/api/v1/dsa/practice/cf/user/no_such_user_xyz")
    assert missing.status_code == 404


def test_two_second_outbound_spacing_is_respected(tmp_path, monkeypatch):
    svc = CodeforcesService(cache_path=tmp_path / "cf_cache.json")
    sleeps = []

    async def fake_sleep(sec):
        sleeps.append(sec)

    monkeypatch.setattr(asyncio, "sleep", fake_sleep)

    class OkClient:
        def __init__(self, *args, **kwargs):
            pass

        async def __aenter__(self):
            return self

        async def __aexit__(self, *args):
            return False

        async def get(self, url, params=None):
            if "user.info" in url:
                return _MockResponse(
                    {"status": "OK", "result": [{"handle": "tourist", "rating": 3800, "maxRating": 3979, "rank": "legendary grandmaster"}]}
                )
            return _MockResponse(
                {
                    "status": "OK",
                    "result": [
                        {
                            "verdict": "OK",
                            "problem": {"contestId": 1, "index": "A", "tags": ["math"]},
                        }
                    ],
                }
            )

    monkeypatch.setattr(httpx, "AsyncClient", OkClient)

    user = asyncio.run(svc.get_user("tourist"))
    assert user.handle == "tourist"
    assert user.solved == ["1A"]
    assert len(sleeps) >= 1
    assert 1.5 <= sleeps[0] <= 2.01
