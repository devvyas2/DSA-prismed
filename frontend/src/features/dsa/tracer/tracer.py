import json
import sys
from collections import deque

MAX_STEPS = 2000
NODE_BUDGET = 80


def _is_dunder(name):
    return len(name) > 4 and name.startswith("__") and name.endswith("__")


def run_trace(code_str):
    steps = []
    depth = 0
    last_exec_step = None
    obj_ids = {}
    next_obj_id = 1

    def get_obj_id(obj):
        nonlocal next_obj_id
        oid = id(obj)
        if oid not in obj_ids:
            obj_ids[oid] = next_obj_id
            next_obj_id += 1
        return obj_ids[oid]

    def snap(v, seen=None, budget=None, seq_depth=0):
        if seen is None:
            seen = set()
        if budget is None:
            budget = [NODE_BUDGET]
        if seq_depth > 30:
            return "..."
        if isinstance(v, (int, float, str, bool, type(None))):
            return v
        if isinstance(v, (set, frozenset)):
            try:
                items = sorted(v)
            except TypeError:
                items = list(v)
            return [snap(x, seen, budget, seq_depth + 1) for x in items[:50]]
        if isinstance(v, (list, tuple, deque)):
            return [snap(x, seen, budget, seq_depth + 1) for x in list(v)[:50]]
        if isinstance(v, dict):
            return {
                str(k): snap(x, seen, budget, seq_depth + 1)
                for k, x in list(v.items())[:50]
            }
        if hasattr(v, "__dict__"):
            oid = get_obj_id(v)
            if oid in seen:
                return {"__ref": oid}
            if budget[0] <= 0:
                return {"__more": True}
            seen.add(oid)
            budget[0] -= 1
            out = {"__type__": type(v).__name__, "__id": oid}
            for k, x in v.__dict__.items():
                out[k] = snap(x, seen, budget, seq_depth + 1)
            return out
        return repr(v)[:40]

    def tracer(frame, event, arg):
        nonlocal depth, last_exec_step
        if frame.f_code.co_filename != "<user>":
            return None
        fname = frame.f_code.co_name
        if _is_dunder(fname):
            return None
        if event in ("call", "line", "return"):
            if len(steps) >= MAX_STEPS:
                raise RuntimeError("Too many steps - possible infinite loop")
            if event == "call":
                depth += 1
            vars_ = {
                k: snap(v)
                for k, v in frame.f_locals.items()
                if not k.startswith("__") and not callable(v)
            }
            step = {
                "event": event,
                "line": frame.f_lineno,
                "func": fname,
                "depth": depth,
                "vars": vars_,
            }
            if event == "return":
                step["ret"] = snap(arg)
                depth -= 1
            elif frame.f_lineno > 0:
                last_exec_step = step
            steps.append(step)
        return tracer

    g = {"__name__": "__main__"}
    sys.settrace(tracer)
    try:
        exec(compile(code_str, "<user>", "exec"), g)
    except Exception as e:
        last_line = (
            last_exec_step["line"]
            if last_exec_step
            else (getattr(e, "lineno", None) or 0)
        )
        last_vars = dict(last_exec_step["vars"]) if last_exec_step else {}
        steps.append(
            {
                "event": "error",
                "line": last_line,
                "vars": last_vars,
                "etype": type(e).__name__,
                "msg": str(e),
            }
        )
    finally:
        sys.settrace(None)
    return json.dumps(steps)
