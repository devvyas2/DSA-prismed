import importlib.util
import json
from pathlib import Path

TRACER_PATH = (
    Path(__file__).resolve().parent.parent.parent
    / "frontend"
    / "src"
    / "features"
    / "dsa"
    / "tracer"
    / "tracer.py"
)

spec = importlib.util.spec_from_file_location("dsa_tracer", TRACER_PATH)
tracer_mod = importlib.util.module_from_spec(spec)
spec.loader.exec_module(tracer_mod)
run_trace = tracer_mod.run_trace


def test_binary_search():
    code = """
def binary_search(arr, target):
    lo, hi = 0, len(arr) - 1
    while lo <= hi:
        mid = (lo + hi) // 2
        if arr[mid] == target:
            return mid
        elif arr[mid] < target:
            lo = mid + 1
        else:
            hi = mid - 1
    return -1

result = binary_search([1, 3, 5, 7, 9, 11], 7)
"""
    steps = json.loads(run_trace(code))
    assert len(steps) > 0
    assert not any(s["event"] == "error" for s in steps)

    calls = [s for s in steps if s["event"] == "call" and s["func"] == "binary_search"]
    assert len(calls) == 1
    assert calls[0]["depth"] == 2

    returns = [s for s in steps if s["event"] == "return" and s["func"] == "binary_search"]
    assert len(returns) == 1
    assert returns[0]["depth"] == 2
    assert returns[0]["ret"] == 3

    for s in steps:
        assert {"event", "line", "func", "depth", "vars"}.issubset(s.keys())


def test_recursive_fibonacci_depth():
    code = """
def fib(n):
    if n <= 1:
        return n
    return fib(n - 1) + fib(n - 2)

ans = fib(4)
"""
    steps = json.loads(run_trace(code))
    assert not any(s["event"] == "error" for s in steps)

    depths = [s["depth"] for s in steps if s["func"] == "fib"]
    assert max(depths) >= 3
    assert depths[0] < max(depths)
    assert depths[-1] < max(depths)

    top_return = [s for s in steps if s["event"] == "return" and s["func"] == "fib" and s["depth"] == 2]
    assert top_return[-1]["ret"] == 3


def test_mutating_list_snapshots():
    code = """
def build_squares(n):
    out = []
    for i in range(n):
        out.append(i * i)
    return out

res = build_squares(4)
"""
    steps = json.loads(run_trace(code))
    assert not any(s["event"] == "error" for s in steps)

    out_states = [
        s["vars"]["out"]
        for s in steps
        if s["func"] == "build_squares" and "out" in s["vars"]
    ]
    assert [] in out_states
    assert [0] in out_states
    assert [0, 1] in out_states
    assert [0, 1, 4, 9] in out_states


def test_infinite_loop_stops_at_max_steps():
    code = """
x = 0
while True:
    x += 1
"""
    steps = json.loads(run_trace(code))
    assert len(steps) == tracer_mod.MAX_STEPS + 1
    assert steps[-1]["event"] == "error"
    assert "Too many steps" in steps[-1]["msg"]


def test_syntax_error_returns_error_step():
    code = """
def broken(:
    pass
"""
    steps = json.loads(run_trace(code))
    assert len(steps) == 1
    assert steps[0]["event"] == "error"
    assert steps[0]["etype"] == "SyntaxError"
    assert isinstance(steps[0]["line"], int)
    assert isinstance(steps[0]["vars"], dict)
    assert "msg" in steps[0] and len(steps[0]["msg"]) > 0


def test_index_error_captures_line_vars_and_etype():
    code = """
def buggy_bs(arr, target):
    lo, hi = 0, len(arr)
    while lo <= hi:
        mid = (lo + hi) // 2
        if arr[mid] == target:
            return mid
        elif arr[mid] < target:
            lo = mid + 1
        else:
            hi = mid - 1
    return -1

buggy_bs([1, 3, 5, 7, 9, 11], 100)
"""
    steps = json.loads(run_trace(code))
    err = steps[-1]
    assert err["event"] == "error"
    assert err["etype"] == "IndexError"
    assert err["line"] == 6
    assert err["vars"]["mid"] == 6
    assert "msg" in err and len(err["msg"]) > 0
