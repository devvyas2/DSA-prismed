import json
from unittest.mock import AsyncMock, patch
from fastapi.testclient import TestClient

from app.main import app
from app.services.dsa_notes import dsa_notes_service

client = TestClient(app)


def _valid_ai_json():
    return json.dumps({
        "pattern": "Two Pointers",
        "intuition": "Halve the sorted search window on each comparison until found or empty.",
        "commonMistakes": [
            "Using len(arr) instead of len(arr) - 1 for hi.",
            "Setting lo = mid and looping forever.",
            "Using lo < hi and missing single-item matches.",
        ],
        "edgeCases": [
            "Empty list returns -1.",
            "Single-element list matches or misses.",
            "Target outside min..max bounds.",
        ],
        "revision": [
            "Input must be sorted.",
            "Init lo = 0, hi = len(arr) - 1.",
            "Loop while lo <= hi.",
            "Move past mid each step.",
            "Measured O(log n).",
        ],
    })


def test_dsa_notes_valid_json_and_cache_hit():
    dsa_notes_service.clear_cache()
    payload = {
        "code": "def f(arr):\n    return len(arr)\n",
        "sampleTitle": "Test Func",
        "measuredComplexity": "O(1)",
        "errorsSeen": [],
    }
    mock_res = {"content": _valid_ai_json(), "model_used": "mock", "provider": "groq"}
    with patch("app.services.dsa_notes.ai_client.complete", new=AsyncMock(return_value=mock_res)) as mock_c:
        r1 = client.post("/api/v1/dsa/notes", json=payload)
        assert r1.status_code == 200
        assert r1.json()["source"] == "ai"
        assert mock_c.call_count == 1

        r2 = client.post("/api/v1/dsa/notes", json=payload)
        assert r2.status_code == 200
        assert r2.json() == r1.json()
        assert mock_c.call_count == 1


def test_dsa_notes_invalid_json_returns_template():
    dsa_notes_service.clear_cache()
    payload = {"code": "def g(x):\n    return x + 1\n", "sampleTitle": "Add One"}
    mock_res = {"content": "not valid json {{{", "model_used": "mock", "provider": "groq"}
    with patch("app.services.dsa_notes.ai_client.complete", new=AsyncMock(return_value=mock_res)):
        r = client.post("/api/v1/dsa/notes", json=payload)
        assert r.status_code == 200
        body = r.json()
        assert body["source"] == "template"
        assert len(body["commonMistakes"]) == 3
        assert len(body["edgeCases"]) == 3
        assert len(body["revision"]) == 5


def test_dsa_notes_oversized_code_returns_422():
    r = client.post("/api/v1/dsa/notes", json={"code": "a = 1\n" * 1500})
    assert r.status_code == 422
