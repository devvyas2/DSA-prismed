import json
from pathlib import Path

PROBLEMS_PATH = (
    Path(__file__).resolve().parent.parent.parent
    / "frontend"
    / "src"
    / "features"
    / "dsa"
    / "challenge"
    / "problems.json"
)


def load_problems():
    with open(PROBLEMS_PATH, "r", encoding="utf-8") as f:
        return json.load(f)


def test_problems_schema_and_order():
    problems = load_problems()
    assert len(problems) == 4
    for p in problems:
        assert {"id", "title", "statement", "functionName", "watch", "starterCode", "referenceCode", "tests"}.issubset(p.keys())
        assert 6 <= len(p["tests"]) <= 8


def test_all_reference_solutions_pass_all_tests():
    problems = load_problems()
    for p in problems:
        ns = {}
        exec(compile(p["referenceCode"], f"<{p['id']}>", "exec"), ns)
        fn = ns[p["functionName"]]
        for idx, case in enumerate(p["tests"]):
            actual = fn(*case["args"])
            assert actual == case["expected"], (
                f"{p['id']} test {idx} ({case['args']}) failed: expected {case['expected']}, got {actual}"
            )
