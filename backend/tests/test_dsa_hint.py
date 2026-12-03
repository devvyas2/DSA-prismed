from unittest.mock import AsyncMock, patch
from fastapi.testclient import TestClient

from app.main import app
from app.services.dsa_hint import dsa_hint_service

client = TestClient(app)


def _sample_payload(**overrides):
    base = {
        "level": 1,
        "problemTitle": "Binary Search",
        "statement": "Return index of target or -1.",
        "code": "def binary_search(arr, target):\n    lo, hi = 0, len(arr)\n",
        "evidence": {
            "kind": "error",
            "line": 5,
            "lineText": "if arr[mid] == target:",
            "errorType": "IndexError",
            "stepIndex": 19,
            "vars": {"lo": 6, "hi": 6, "mid": 6, "arr_len": 6},
            "facts": ["At step 20, hi = 6 but arr has 6 items (valid indexes 0-5)."],
        },
        "previousHints": [],
        "templateHint": "Check step 20 on line 5: what are valid indexes for arr?",
    }
    base.update(overrides)
    return base


def test_dsa_hint_valid_and_cached():
    dsa_hint_service.clear_cache()
    mock_res = {"content": "At step 20, what is the largest valid index in arr?", "model_used": "mock", "provider": "groq"}
    with patch("app.services.dsa_hint.ai_client.complete", new=AsyncMock(return_value=mock_res)) as mock_complete:
        res1 = client.post("/api/v1/dsa/hint", json=_sample_payload())
        assert res1.status_code == 200
        body1 = res1.json()
        assert body1["source"] == "ai"
        assert body1["level"] == 1
        assert "step 20" in body1["hint"]
        assert mock_complete.call_count == 1

        # Second identical request -> cache hit (AI called only once)
        res2 = client.post("/api/v1/dsa/hint", json=_sample_payload())
        assert res2.status_code == 200
        assert res2.json() == body1
        assert mock_complete.call_count == 1


def test_dsa_hint_oversized_code_returns_422():
    dsa_hint_service.clear_cache()
    res = client.post("/api/v1/dsa/hint", json=_sample_payload(code="x = 1\n" * 1500))
    assert res.status_code == 422


def test_dsa_hint_ai_failure_returns_template_with_200():
    dsa_hint_service.clear_cache()
    with patch("app.services.dsa_hint.ai_client.complete", new=AsyncMock(side_effect=RuntimeError("Groq down"))):
        res = client.post("/api/v1/dsa/hint", json=_sample_payload(level=2))
        assert res.status_code == 200
        body = res.json()
        assert body["source"] == "template"
        assert body["level"] == 2
        assert "step 20" in body["hint"]
