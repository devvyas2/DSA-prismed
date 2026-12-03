import importlib.util
import json
from pathlib import Path

COUNT_PATH = (
    Path(__file__).resolve().parent.parent.parent
    / "frontend"
    / "src"
    / "features"
    / "dsa"
    / "tracer"
    / "tracer_count.py"
)

spec = importlib.util.spec_from_file_location("dsa_tracer_count", COUNT_PATH)
mod = importlib.util.module_from_spec(spec)
spec.loader.exec_module(mod)
count_steps = mod.count_steps


def test_linear_search_proportional_to_n():
    code = """
def linear_search(arr, target):
    for i in range(len(arr)):
        if arr[i] == target:
            return i
    return -1
"""
    setup = "arr = list(range(n)); target = -1"
    call = "linear_search(arr, target)"

    res100 = json.loads(count_steps(code, setup, call, 100))
    res200 = json.loads(count_steps(code, setup, call, 200))

    assert res100["error"] is None
    assert res100["truncated"] is False
    assert res200["error"] is None
    assert res200["truncated"] is False

    ratio = res200["lines"] / res100["lines"]
    assert 1.8 <= ratio <= 2.2, f"expected ratio in [1.8, 2.2], got {ratio}"


def test_infinite_loop_truncates_quickly():
    code = """
def spin(n):
    while True:
        n += 1
"""
    res = json.loads(count_steps(code, "", "spin(n)", 10, max_lines=5000))
    assert res["truncated"] is True
    assert res["lines"] >= 5000
    assert res["error"] is None


def test_syntax_error_returns_error_not_crash():
    code = "def broken(:\n    pass\n"
    res = json.loads(count_steps(code, "", "broken()", 10))
    assert res["error"] is not None
    assert "SyntaxError" in res["error"]
    assert res["truncated"] is False
