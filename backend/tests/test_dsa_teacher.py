import os
from fastapi.testclient import TestClient
from sqlmodel import Session, select

from app.main import app
from app.core.database import engine
from app.models.dsa import DsaClassModel, DsaEventModel

client = TestClient(app)


def test_create_class_stores_hash_only_and_rejects_bad_key():
    res = client.post("/api/v1/dsa/classes", json={"name": "CS101 Fall"})
    assert res.status_code == 200
    data = res.json()
    code = data["code"]
    key = data["teacherKey"]
    assert code.startswith("DSA-")
    assert len(key) >= 24

    with Session(engine) as s:
        cls = s.exec(select(DsaClassModel).where(DsaClassModel.code == code)).first()
        assert cls is not None
        assert cls.key_hash != key
        assert len(cls.key_hash) == 64

    bad = client.get(f"/api/v1/dsa/classes/{code}/summary?key=wrongkey")
    assert bad.status_code == 403


def test_events_batch_dedup_oversize_and_exact_summary():
    res = client.post("/api/v1/dsa/classes", json={"name": "Exact Math"})
    code = res.json()["code"]
    key = res.json()["teacherKey"]

    events = [
        {
            "eventId": f"{code}-e1",
            "studentId": "stu-1",
            "kind": "attempt",
            "problemId": "binary-search",
            "passed": False,
            "failedTestIndex": 6,
            "errorType": "IndexError",
            "errorLine": 5,
            "lineText": "if arr[mid] == target:",
            "hintsUsed": 2,
            "ts": 1000,
        },
        {
            "eventId": f"{code}-e2",
            "studentId": "stu-2",
            "kind": "attempt",
            "problemId": "binary-search",
            "passed": True,
            "hintsUsed": 0,
            "ts": 2000,
        },
        {
            "eventId": f"{code}-e3",
            "studentId": "stu-3",
            "kind": "attempt",
            "problemId": "binary-search",
            "passed": True,
            "hintsUsed": 1,
            "ts": 3000,
        },
        {
            "eventId": f"{code}-p1",
            "studentId": "stu-1",
            "kind": "prediction",
            "problemId": "binary-search",
            "predictTotal": 5,
            "predictCorrect": 3,
            "predictValueTotal": 3,
            "predictValueCorrect": 2,
            "predictBranchTotal": 2,
            "predictBranchCorrect": 1,
            "ts": 4000,
        },
    ]

    r1 = client.post("/api/v1/dsa/events", json={"classCode": code, "events": events})
    assert r1.status_code == 200
    assert r1.json() == {"accepted": 4, "duplicates": 0}

    # Repeat same batch -> all duplicates
    r2 = client.post("/api/v1/dsa/events", json={"classCode": code, "events": events})
    assert r2.status_code == 200
    assert r2.json() == {"accepted": 0, "duplicates": 4}

    # Summary matches exact math
    sum_res = client.get(f"/api/v1/dsa/classes/{code}/summary?key={key}")
    assert sum_res.status_code == 200
    s = sum_res.json()
    assert s["students"] == 3
    assert s["attempts"] == 3
    assert s["passRate"] == 66.7
    assert s["hintsHistogram"] == {"0": 1, "1": 1, "2": 1, "3": 0}
    assert s["prediction"]["valueAccuracy"] == 66.7
    assert s["prediction"]["branchAccuracy"] == 50.0
    assert s["perProblem"][0]["topErrors"][0]["errorType"] == "IndexError"
    assert s["perProblem"][0]["topLines"][0]["line"] == 5

    # Oversized batch (> 50) -> 422
    too_many = [{**events[0], "eventId": f"big-{i}"} for i in range(51)]
    r_big = client.post("/api/v1/dsa/events", json={"classCode": code, "events": too_many})
    assert r_big.status_code == 422


def test_seed_demo_gated_by_env_var(monkeypatch):
    res = client.post("/api/v1/dsa/classes", json={"name": "Demo Gate"})
    code = res.json()["code"]
    key = res.json()["teacherKey"]

    monkeypatch.delenv("DSA_DEMO_SEED", raising=False)
    r_off = client.post(f"/api/v1/dsa/classes/{code}/seed-demo?key={key}")
    assert r_off.status_code == 404

    monkeypatch.setenv("DSA_DEMO_SEED", "1")
    r_on = client.post(f"/api/v1/dsa/classes/{code}/seed-demo?key={key}")
    assert r_on.status_code == 200
    assert r_on.json()["inserted"] >= 100

    with Session(engine) as s:
        demo_rows = s.exec(
            select(DsaEventModel).where(DsaEventModel.class_code == code, DsaEventModel.is_demo == True)  # noqa: E712
        ).all()
        assert len(demo_rows) >= 100
